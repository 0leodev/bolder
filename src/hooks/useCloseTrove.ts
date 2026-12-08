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

/**
 * Closes any trove (WETH, wstETH, rETH) via its branch BorrowerOperations contract.
 */
export default function useCloseTrove() {
  const { address, chainId } = useAccount();
  const queryClient = useQueryClient();
  const [closingTokenId, setClosingTokenId] = useState<string | null>(null);
  const [closedTokenIds, setClosedTokenIds] = useState<Set<string>>(() => new Set());

  const currentNetworkContract = chainId === 1 || chainId === 31337 ? contractAddresses_1 : contractAddresses_11155111;

  const closeTrove = async (tokenId: string, collateralSymbol: string) => {
    if (!address || closingTokenId) return;

    const branch = currentNetworkContract.branches.find((b) => b.collSymbol === collateralSymbol);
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
        }),
        readContract(wagmiConfig, {
          address: currentNetworkContract.boldToken as `0x${string}`,
          abi: erc20Abi,
          functionName: "balanceOf",
          args: [address],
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
      });

      closeSubmitted();
      const receipt = await waitForTransactionReceipt(wagmiConfig, { hash: txHash });

      if (receipt.status === "success") {
        txProcessed();
        setClosedTokenIds((prev) => new Set(prev).add(tokenId));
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

  return { closeTrove, closingTokenId, closedTokenIds };
}
