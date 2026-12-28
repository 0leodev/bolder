import { useCallback, useState } from "react";
import { useAccount } from "wagmi";
import { readContract, writeContract, waitForTransactionReceipt } from "wagmi/actions";
import { useQueryClient } from "@tanstack/react-query";
import { erc20Abi, formatUnits, parseEther } from "viem";
import contractAddresses_1 from "@/addresses/1.json";
import contractAddresses_11155111 from "@/addresses/11155111.json";
import { config as wagmiConfig } from "@/config/wagmiConfig";
import { BorrowerOperations } from "@/abi/BorrowerOperations";
import { HintHelpers } from "@/abi/HintHelpers";
import { TroveManager } from "@/abi/TroveManager";
import { MIN_BORROW_AMOUNT } from "@/lib/constants";
import { adjustSubmitted, failedSubmitted, notifyToast, txProcessed } from "@/lib/sonner-notifications";
import { isCollateralAction, type TroveAdjustAction } from "@/lib/trove-adjust";

type SupportedChainId = 1 | 11155111 | 31337;

function getSupportedChainId(chainId: number | undefined): SupportedChainId | undefined {
  if (chainId === 1 || chainId === 11155111 || chainId === 31337) {
    return chainId;
  }
  return undefined;
}

function getNetworkContract(chainId: SupportedChainId) {
  return chainId === 1 || chainId === 31337 ? contractAddresses_1 : contractAddresses_11155111;
}

async function waitForConfirmedReceipt(
  hash: `0x${string}`,
  chainId: SupportedChainId,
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

export interface LiveAdjustContext {
  entireDebt: bigint;
  entireColl: bigint;
  walletBalance: bigint;
  status: number;
}

export default function useAdjustTrove() {
  const { address, chainId } = useAccount();
  const queryClient = useQueryClient();
  const [adjustingTokenId, setAdjustingTokenId] = useState<string | null>(null);

  const fetchAdjustContext = useCallback(
    async (
      tokenId: string,
      collateralSymbol: string,
      action: TroveAdjustAction
    ): Promise<LiveAdjustContext | null> => {
      const targetAddress = address;
      const targetChainId = getSupportedChainId(chainId);
      if (!targetAddress || !targetChainId) return null;

      const networkContract = getNetworkContract(targetChainId);
      const branch = networkContract.branches.find((b) => b.collSymbol === collateralSymbol);
      if (!branch) return null;

      const troveId = BigInt(tokenId);
      const balanceToken = (
        isCollateralAction(action) ? branch.collToken : networkContract.boldToken
      ) as `0x${string}`;

      const [rawTrove, latestData, walletBalance] = await Promise.all([
        readContract(wagmiConfig, {
          address: branch.troveManager as `0x${string}`,
          abi: TroveManager,
          functionName: "Troves",
          args: [troveId],
          chainId: targetChainId,
        }),
        readContract(wagmiConfig, {
          address: branch.troveManager as `0x${string}`,
          abi: TroveManager,
          functionName: "getLatestTroveData",
          args: [troveId],
          chainId: targetChainId,
        }),
        readContract(wagmiConfig, {
          address: balanceToken,
          abi: erc20Abi,
          functionName: "balanceOf",
          args: [targetAddress],
          chainId: targetChainId,
        }),
      ]);

      return {
        entireDebt: latestData.entireDebt,
        entireColl: latestData.entireColl,
        walletBalance,
        status: rawTrove[3],
      };
    },
    [address, chainId]
  );

  const adjustTrove = async (
    tokenId: string,
    collateralSymbol: string,
    action: TroveAdjustAction,
    amountStr: string
  ): Promise<boolean> => {
    if (!address || adjustingTokenId) return false;

    const targetAddress = address;
    const targetChainId = getSupportedChainId(chainId);
    if (!targetChainId) {
      notifyToast("UNSUPPORTED NETWORK", "Switch to Mainnet, Sepolia, or Hardhat to adjust this trove.");
      return false;
    }

    const networkContract = getNetworkContract(targetChainId);
    const branchIndex = networkContract.branches.findIndex((b) => b.collSymbol === collateralSymbol);
    const branch = branchIndex >= 0 ? networkContract.branches[branchIndex] : undefined;
    if (!branch) {
      notifyToast("UNSUPPORTED COLLATERAL", `Unknown collateral branch: ${collateralSymbol}`);
      return false;
    }

    let amountWei: bigint;
    try {
      amountWei = parseEther(amountStr);
    } catch {
      notifyToast("INVALID AMOUNT", "Enter a valid decimal amount.");
      return false;
    }
    if (amountWei <= 0n) {
      notifyToast("INVALID AMOUNT", "Amount must be greater than zero.");
      return false;
    }

    setAdjustingTokenId(tokenId);
    try {
      const troveId = BigInt(tokenId);
      const borrowerOperations = branch.borrowerOperations as `0x${string}`;

      const [rawTrove, latestData] = await Promise.all([
        readContract(wagmiConfig, {
          address: branch.troveManager as `0x${string}`,
          abi: TroveManager,
          functionName: "Troves",
          args: [troveId],
          chainId: targetChainId,
        }),
        readContract(wagmiConfig, {
          address: branch.troveManager as `0x${string}`,
          abi: TroveManager,
          functionName: "getLatestTroveData",
          args: [troveId],
          chainId: targetChainId,
        }),
      ]);

      if (rawTrove[3] !== 1) {
        notifyToast("TROVE NOT ACTIVE", "Only active troves can be adjusted directly.");
        return false;
      }

      let txHash: `0x${string}`;

      if (action === "addColl") {
        const collToken = branch.collToken as `0x${string}`;
        const [collBalance, allowance] = await Promise.all([
          readContract(wagmiConfig, {
            address: collToken,
            abi: erc20Abi,
            functionName: "balanceOf",
            args: [targetAddress],
            chainId: targetChainId,
          }),
          readContract(wagmiConfig, {
            address: collToken,
            abi: erc20Abi,
            functionName: "allowance",
            args: [targetAddress, borrowerOperations],
            chainId: targetChainId,
          }),
        ]);

        if (collBalance < amountWei) {
          const available = parseFloat(formatUnits(collBalance, 18)).toFixed(4);
          notifyToast(`INSUFFICIENT ${collateralSymbol}`, `You have ${available} ${collateralSymbol} available.`);
          return false;
        }

        if (allowance < amountWei) {
          const approveHash = await writeContract(wagmiConfig, {
            address: collToken,
            abi: erc20Abi,
            functionName: "approve",
            args: [borrowerOperations, amountWei],
            account: targetAddress,
            chainId: targetChainId,
          });
          const approveOutcome = await waitForConfirmedReceipt(
            approveHash,
            targetChainId,
            "APPROVAL CANCELLED",
            "Approval transaction was cancelled or replaced."
          );
          if (approveOutcome !== "success") {
            if (approveOutcome === "failed") failedSubmitted();
            return false;
          }
        }

        txHash = await writeContract(wagmiConfig, {
          address: borrowerOperations,
          abi: BorrowerOperations,
          functionName: "addColl",
          args: [troveId, amountWei],
          account: targetAddress,
          chainId: targetChainId,
        });
      } else if (action === "withdrawColl") {
        if (latestData.entireColl <= amountWei) {
          notifyToast("INVALID AMOUNT", "You must leave some collateral in the trove.");
          return false;
        }

        txHash = await writeContract(wagmiConfig, {
          address: borrowerOperations,
          abi: BorrowerOperations,
          functionName: "withdrawColl",
          args: [troveId, amountWei],
          account: targetAddress,
          chainId: targetChainId,
        });
      } else if (action === "withdrawBold") {
        const predictedFee = await readContract(wagmiConfig, {
          address: networkContract.hintHelpers as `0x${string}`,
          abi: HintHelpers,
          functionName: "predictAdjustTroveUpfrontFee",
          args: [BigInt(branchIndex), troveId, amountWei],
          chainId: targetChainId,
        });
        const maxUpfrontFee = predictedFee > 0n ? (predictedFee * 110n) / 100n : 0n;

        txHash = await writeContract(wagmiConfig, {
          address: borrowerOperations,
          abi: BorrowerOperations,
          functionName: "withdrawBold",
          args: [troveId, amountWei, maxUpfrontFee],
          account: targetAddress,
          chainId: targetChainId,
        });
      } else {
        const boldBalance = await readContract(wagmiConfig, {
          address: networkContract.boldToken as `0x${string}`,
          abi: erc20Abi,
          functionName: "balanceOf",
          args: [targetAddress],
          chainId: targetChainId,
        });

        if (boldBalance < amountWei) {
          const available = parseFloat(formatUnits(boldBalance, 18)).toFixed(2);
          notifyToast("INSUFFICIENT BOLD", `You have ${available} BOLD available.`);
          return false;
        }

        const minDebtWei = parseEther(String(MIN_BORROW_AMOUNT));
        if (latestData.entireDebt < amountWei || latestData.entireDebt - amountWei < minDebtWei) {
          notifyToast(
            "BELOW MIN DEBT",
            `Minimum remaining debt is ${MIN_BORROW_AMOUNT} BOLD. Close the trove instead.`
          );
          return false;
        }

        txHash = await writeContract(wagmiConfig, {
          address: borrowerOperations,
          abi: BorrowerOperations,
          functionName: "repayBold",
          args: [troveId, amountWei],
          account: targetAddress,
          chainId: targetChainId,
        });
      }

      adjustSubmitted();

      const outcome = await waitForConfirmedReceipt(
        txHash,
        targetChainId,
        "ADJUST CANCELLED",
        "Transaction was cancelled or replaced before adjusting."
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
      console.error("Failed to adjust trove:", error);
      failedSubmitted();
      return false;
    } finally {
      setAdjustingTokenId(null);
    }
  };

  return { adjustTrove, fetchAdjustContext, adjustingTokenId };
}
