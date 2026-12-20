import { useReadContracts, useAccount } from "wagmi";
import contractAddresses_1 from "@/addresses/1.json";
import contractAddresses_11155111 from "@/addresses/11155111.json";
import { useTokenIdsAlchemy } from "@/hooks/useTokenIdsAlchemy";
import { TroveManager } from "@/abi/TroveManager";
import { Trove, TroveTuple } from "@/types/borrow";

interface UseTroveStateReturn {
  troves: (Trove | null)[];
  tokenIds: string[];
  isLoading: boolean;
  error: Error | null;
}

export default function useTroveState(): UseTroveStateReturn {
  const { chainId } = useAccount();
  const currentNetworkContract = chainId === 1 || chainId === 31337 ? contractAddresses_1 : contractAddresses_11155111;
  const { tokenIds, openedAtByTokenId, isLoading: isTokenIdsLoading, error } = useTokenIdsAlchemy();

  const { data: troveInfo, isLoading: isTrovesLoading } = useReadContracts({
    contracts: tokenIds.flatMap(id =>
      currentNetworkContract.branches.map(branch => ({
        address: branch.troveManager as `0x${string}`,
        abi: TroveManager,
        functionName: "Troves",
        args: [BigInt(id)],
      }))
    ),
    query: {
      enabled: tokenIds.length > 0,
    },
  });

  const troves = tokenIds.map((tokenId, index) => {
    const start = index * currentNetworkContract.branches.length;
    const end = start + currentNetworkContract.branches.length;
    const results = troveInfo?.slice(start, end) || [];
    for (let i = 0; i < results.length; i++) {
      const result = results[i];
      if (result.result && Array.isArray(result.result)) {
        const [
          debt,
          coll,
          stake,
          status,
          arrayIndex,
          lastDebtUpdateTime,
          lastInterestRateAdjTime,
          annualInterestRate,
          interestBatchManager,
          batchDebtShares,
        ] = (result.result as unknown) as TroveTuple;
        // Trove status enum: 0 = doesn't exist on this branch,
        // - 0 = doesn't exist on this branch
        // - 1 = active
        // - 2 = closed by owner
        // - 3 = liquidated
        // - 4 = zombie (closed but not fully cleaned)
        // Skip non-existent (0) or already-closed (2, 3) branches so LST troves match their own branch.
        if (status !== 1 && status !== 4) continue;
        const branch = currentNetworkContract.branches[i];
        return {
          debt,
          coll,
          stake,
          status,
          arrayIndex,
          lastDebtUpdateTime,
          lastInterestRateAdjTime,
          annualInterestRate,
          interestBatchManager,
          batchDebtShares,
          collateralSymbol: branch.collSymbol,
          openedAt: openedAtByTokenId[tokenId] ?? null,
        };
      }
    }
    return null;
  });

  return {
    troves,
    tokenIds,
    isLoading: isTokenIdsLoading || (tokenIds.length > 0 && isTrovesLoading),
    error,
  };
}
