import { useState } from "react";
import { useAccount } from "wagmi";
import { readContract, writeContract, waitForTransactionReceipt } from "wagmi/actions";
import { useQueryClient } from "@tanstack/react-query";
import { erc20Abi, formatUnits } from "viem";
import contractAddresses_1 from "@/addresses/1.json";
import contractAddresses_11155111 from "@/addresses/11155111.json";
import { config as wagmiConfig } from "@/config/wagmiConfig";
import { BorrowerOperations } from "@/abi/BorrowerOperations";
import { TroveManager } from "@/abi/TroveManager";
import { closeSubmitted, txProcessed, failedSubmitted, notifyToast } from "@/lib/sonner-notifications";

type SupportedChainId = 1 | 11155111 | 31337;

function getSupportedChainId(chainId: number | undefined): SupportedChainId | undefined {
  if (chainId === 1 || chainId === 11155111 || chainId === 31337) {
    return chainId;
  }
  return undefined;
}

function getScopedTokenKey(chainId: SupportedChainId, address: `0x${string}`, tokenId: string): string {
  return `${chainId}:${address.toLowerCase()}:${tokenId}`;
}

export default function useCloseTrove() {
  const { address, chainId } = useAccount();
  const queryClient = useQueryClient();
  const [closingTokenId, setClosingTokenId] = useState<string | null>(null);
  const [closedTokenKeys, setClosedTokenKeys] = useState<Set<string>>(() => new Set());

  const supportedChainId = getSupportedChainId(chainId);

  const isTroveClosed = (tokenId: string): boolean => {
    if (!address || !supportedChainId) return false;
    return closedTokenKeys.has(getScopedTokenKey(supportedChainId, address, tokenId));
  };

  const closeTrove = async (tokenId: string, collateralSymbol: string) => {
    if (!address || closingTokenId) return;

    const targetAddress = address;
    const targetChainId = getSupportedChainId(chainId);
    if (!targetChainId) {
      notifyToast("UNSUPPORTED NETWORK", "Switch to Mainnet, Sepolia, or Hardhat to close this trove.");
      return;
    }

    const networkContract = targetChainId === 1 || targetChainId === 31337 ? contractAddresses_1 : contractAddresses_11155111;
    const branch = networkContract.branches.find((b) => b.collSymbol === collateralSymbol);
    if (!branch) {
      notifyToast("UNSUPPORTED COLLATERAL", `Unknown collateral branch: ${collateralSymbol}`);
      return;
    }

    setClosingTokenId(tokenId);
    try {
      const troveId = BigInt(tokenId);

      // Read live debt (includes accrued interest and batch fees) before submitting
      const [latestData, boldBalance] = await Promise.all([
        readContract(wagmiConfig, {
          address: branch.troveManager as `0x${string}`,
          abi: TroveManager,
          functionName: "getLatestTroveData",
          args: [troveId],
          chainId: targetChainId,
        }),
        readContract(wagmiConfig, {
          address: networkContract.boldToken as `0x${string}`,
          abi: erc20Abi,
          functionName: "balanceOf",
          args: [targetAddress],
          chainId: targetChainId,
        }),
      ]);

      if (boldBalance < latestData.entireDebt) {
        const needed = parseFloat(formatUnits(latestData.entireDebt, 18)).toFixed(2);
        notifyToast("INSUFFICIENT BOLD", `You need ${needed} BOLD to close this trove.`);
        return;
      }

      const txHash = await writeContract(wagmiConfig, {
        address: branch.borrowerOperations as `0x${string}`,
        abi: BorrowerOperations,
        functionName: "closeTrove",
        args: [troveId],
        account: targetAddress,
        chainId: targetChainId,
      });

      closeSubmitted();

      let replacementReason: "cancelled" | "replaced" | "repriced" | null = null;
      const receipt = await waitForTransactionReceipt(wagmiConfig, {
        hash: txHash,
        chainId: targetChainId,
        onReplaced: (replacement) => {
          replacementReason = replacement.reason;
        },
      });

      const wasCancelledOrReplaced =
        replacementReason === "cancelled" ||
        replacementReason === "replaced" ||
        (replacementReason === null && receipt.transactionHash.toLowerCase() !== txHash.toLowerCase());

      if (wasCancelledOrReplaced) {
        notifyToast("CLOSE CANCELLED", "Transaction was cancelled or replaced before closing.");
        return;
      }

      if (receipt.status === "success") {
        txProcessed();
        setClosedTokenKeys((prev) => new Set(prev).add(getScopedTokenKey(targetChainId, targetAddress, tokenId)));
        await queryClient.invalidateQueries();
      } else {
        failedSubmitted();
      }
    } catch (error) {
      console.error("Failed to close trove:", error);
      failedSubmitted();
    } finally {
      setClosingTokenId(null);
    }
  };

  return { closeTrove, closingTokenId, isTroveClosed };
}
