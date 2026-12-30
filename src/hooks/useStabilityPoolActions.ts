"use client";

import { useState } from "react";
import { useAccount } from "wagmi";
import { waitForTransactionReceipt, writeContract } from "wagmi/actions";
import { useQueryClient } from "@tanstack/react-query";
import { StabilityPool } from "@/abi/StabilityPool";
import { config as wagmiConfig } from "@/config/wagmiConfig";
import {
  getEarnNetworkAddresses,
  getEarnSupportedChainId,
  type EarnAction,
  type EarnClaimMethod,
  type EarnSupportedChainId,
  type StabilityPoolSymbol,
} from "@/lib/earn";
import {
  claimSubmitted,
  depositSubmitted,
  failedSubmitted,
  notifyToast,
  txProcessed,
  withdrawSubmitted,
} from "@/lib/sonner-notifications";

async function waitForConfirmedReceipt(
  hash: `0x${string}`,
  chainId: EarnSupportedChainId,
  replacedTitle: string,
  replacedMessage: string
): Promise<"success" | "replaced" | "failed"> {
  let replacementReason: "cancelled" | "replaced" | "repriced" | null = null;
  const receipt = await waitForTransactionReceipt(wagmiConfig, {
    hash,
    chainId,
    onReplaced: (replacement) => {
      replacementReason = replacement.reason;
    },
  });

  const wasCancelledOrReplaced =
    replacementReason === "cancelled" ||
    replacementReason === "replaced" ||
    (replacementReason === null && receipt.transactionHash.toLowerCase() !== hash.toLowerCase());

  if (wasCancelledOrReplaced) {
    notifyToast(replacedTitle, replacedMessage);
    return "replaced";
  }

  return receipt.status === "success" ? "success" : "failed";
}

export function useStabilityPoolActions() {
  const { address, chainId } = useAccount();
  const queryClient = useQueryClient();
  const [pendingPool, setPendingPool] = useState<StabilityPoolSymbol | null>(null);
  const [pendingAction, setPendingAction] = useState<EarnAction | null>(null);

  const isBusy = pendingPool !== null;

  const execute = async (
    symbol: StabilityPoolSymbol,
    action: EarnAction,
    sendTx: (
      poolAddress: `0x${string}`,
      targetAddress: `0x${string}`,
      targetChainId: EarnSupportedChainId
    ) => Promise<`0x${string}`>
  ): Promise<boolean> => {
    if (!address || isBusy) return false;

    const targetChainId = getEarnSupportedChainId(chainId);
    if (!targetChainId) {
      notifyToast("UNSUPPORTED NETWORK", "Switch to Mainnet, Sepolia, or Hardhat to use Stability Pools.");
      return false;
    }

    const network = getEarnNetworkAddresses(targetChainId);
    const branch = network.branches.find((item) => item.collSymbol === symbol);
    if (!branch) {
      notifyToast("UNSUPPORTED POOL", `Unknown Stability Pool: ${symbol}`);
      return false;
    }

    setPendingPool(symbol);
    setPendingAction(action);
    try {
      const txHash = await sendTx(branch.stabilityPool as `0x${string}`, address, targetChainId);

      if (action === "deposit") depositSubmitted();
      else if (action === "withdraw") withdrawSubmitted();
      else claimSubmitted();

      const outcome = await waitForConfirmedReceipt(
        txHash,
        targetChainId,
        "TRANSACTION CANCELLED",
        "Transaction was cancelled or replaced."
      );

      if (outcome === "success") {
        txProcessed();
        await queryClient.invalidateQueries();
        return true;
      }

      if (outcome === "failed") {
        failedSubmitted();
      }
      return false;
    } catch (error) {
      console.error(`StabilityPool ${action} failed:`, error);
      failedSubmitted();
      return false;
    } finally {
      setPendingPool(null);
      setPendingAction(null);
    }
  };

  const deposit = (symbol: StabilityPoolSymbol, amountWei: bigint, doClaim: boolean) =>
    execute(symbol, "deposit", (poolAddress, targetAddress, targetChainId) =>
      writeContract(wagmiConfig, {
        address: poolAddress,
        abi: StabilityPool,
        functionName: "provideToSP",
        args: [amountWei, doClaim],
        account: targetAddress,
        chainId: targetChainId,
      })
    );

  const withdraw = (symbol: StabilityPoolSymbol, amountWei: bigint, doClaim: boolean) =>
    execute(symbol, "withdraw", (poolAddress, targetAddress, targetChainId) =>
      writeContract(wagmiConfig, {
        address: poolAddress,
        abi: StabilityPool,
        functionName: "withdrawFromSP",
        args: [amountWei, doClaim],
        account: targetAddress,
        chainId: targetChainId,
      })
    );

  const claim = (symbol: StabilityPoolSymbol, method: EarnClaimMethod) =>
    execute(symbol, "claim", (poolAddress, targetAddress, targetChainId) =>
      method === "withdrawZero"
        ? writeContract(wagmiConfig, {
            address: poolAddress,
            abi: StabilityPool,
            functionName: "withdrawFromSP",
            args: [0n, true],
            account: targetAddress,
            chainId: targetChainId,
          })
        : writeContract(wagmiConfig, {
            address: poolAddress,
            abi: StabilityPool,
            functionName: "claimAllCollGains",
            account: targetAddress,
            chainId: targetChainId,
          })
    );

  return {
    deposit,
    withdraw,
    claim,
    isBusy,
    pendingPool,
    pendingAction,
  };
}
