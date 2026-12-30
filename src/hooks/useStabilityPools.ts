"use client";

import { useMemo } from "react";
import { erc20Abi } from "viem";
import { useAccount, useReadContracts } from "wagmi";
import { ActivePool } from "@/abi/ActivePool";
import { StabilityPool } from "@/abi/StabilityPool";
import {
  STABILITY_POOL_SYMBOLS,
  calculatePoolApr,
  calculatePoolShare,
  calculateTotalCollGain,
  getEarnNetworkAddresses,
  getEarnSupportedChainId,
  type StabilityPoolData,
} from "@/lib/earn";

function toBigIntResult(value: unknown): bigint | undefined {
  return typeof value === "bigint" ? value : undefined;
}

export function useStabilityPools() {
  const { address, chainId, isConnected } = useAccount();
  const supportedChainId = getEarnSupportedChainId(chainId);
  const readChainId = supportedChainId ?? 1;
  const isUnsupportedNetwork = isConnected && !supportedChainId;

  const network = getEarnNetworkAddresses(readChainId);

  const branches = useMemo(
    () =>
      STABILITY_POOL_SYMBOLS.map((symbol) => {
        const branch = network.branches.find((item) => item.collSymbol === symbol);
        if (!branch) {
          throw new Error(`Missing branch config for ${symbol}`);
        }
        return {
          symbol,
          stabilityPoolAddress: branch.stabilityPool as `0x${string}`,
          activePoolAddress: branch.activePool as `0x${string}`,
          collTokenAddress: branch.collToken as `0x${string}`,
        };
      }),
    [network]
  );

  const publicContracts = useMemo(
    () =>
      branches.flatMap((branch) => [
        {
          address: branch.stabilityPoolAddress,
          abi: StabilityPool,
          functionName: "getTotalBoldDeposits" as const,
          chainId: readChainId,
        },
        {
          address: branch.activePoolAddress,
          abi: ActivePool,
          functionName: "aggWeightedDebtSum" as const,
          chainId: readChainId,
        },
      ]),
    [branches, readChainId]
  );

  const canReadUserData = Boolean(address && supportedChainId);

  const userContracts = useMemo(() => {
    if (!address || !supportedChainId) return [];
    return [
      ...branches.flatMap((branch) => [
        {
          address: branch.stabilityPoolAddress,
          abi: StabilityPool,
          functionName: "getCompoundedBoldDeposit" as const,
          args: [address] as const,
          chainId: supportedChainId,
        },
        {
          address: branch.stabilityPoolAddress,
          abi: StabilityPool,
          functionName: "getDepositorYieldGainWithPending" as const,
          args: [address] as const,
          chainId: supportedChainId,
        },
        {
          address: branch.stabilityPoolAddress,
          abi: StabilityPool,
          functionName: "getDepositorCollGain" as const,
          args: [address] as const,
          chainId: supportedChainId,
        },
        {
          address: branch.stabilityPoolAddress,
          abi: StabilityPool,
          functionName: "stashedColl" as const,
          args: [address] as const,
          chainId: supportedChainId,
        },
      ]),
      {
        address: network.boldToken as `0x${string}`,
        abi: erc20Abi,
        functionName: "balanceOf" as const,
        args: [address] as const,
        chainId: supportedChainId,
      },
    ];
  }, [address, branches, network.boldToken, supportedChainId]);

  const publicQuery = useReadContracts({
    contracts: publicContracts,
    query: {
      refetchInterval: 30_000,
    },
  });

  const userQuery = useReadContracts({
    contracts: userContracts,
    query: {
      enabled: canReadUserData,
      refetchInterval: 20_000,
    },
  });

  const pools: StabilityPoolData[] = useMemo(
    () =>
      branches.map((branch, index) => {
        const publicBase = index * 2;
        const userBase = index * 4;

        const totalBoldDeposits = toBigIntResult(publicQuery.data?.[publicBase]?.result);
        const aggWeightedDebtSum = toBigIntResult(publicQuery.data?.[publicBase + 1]?.result);

        const userDeposit = canReadUserData
          ? (toBigIntResult(userQuery.data?.[userBase]?.result) ?? 0n)
          : 0n;
        const userYieldGain = canReadUserData
          ? (toBigIntResult(userQuery.data?.[userBase + 1]?.result) ?? 0n)
          : 0n;
        const userCollGain = canReadUserData
          ? (toBigIntResult(userQuery.data?.[userBase + 2]?.result) ?? 0n)
          : 0n;
        const userStashedColl = canReadUserData
          ? (toBigIntResult(userQuery.data?.[userBase + 3]?.result) ?? 0n)
          : 0n;

        const totalCollGain = calculateTotalCollGain(userCollGain, userStashedColl);

        return {
          ...branch,
          totalBoldDeposits: totalBoldDeposits ?? 0n,
          aggWeightedDebtSum: aggWeightedDebtSum ?? 0n,
          userDeposit,
          userYieldGain,
          userCollGain,
          userStashedColl,
          totalCollGain,
          apr: calculatePoolApr(aggWeightedDebtSum, totalBoldDeposits),
          share: calculatePoolShare(userDeposit, totalBoldDeposits),
        };
      }),
    [branches, canReadUserData, publicQuery.data, userQuery.data]
  );

  const walletBoldWei = canReadUserData
    ? (toBigIntResult(userQuery.data?.[branches.length * 4]?.result) ?? 0n)
    : 0n;

  const isLoading = publicQuery.isLoading || (canReadUserData && userQuery.isLoading);
  const isError = publicQuery.isError || (canReadUserData && userQuery.isError);

  const refetch = async () => {
    await Promise.all([publicQuery.refetch(), canReadUserData ? userQuery.refetch() : Promise.resolve()]);
  };

  return {
    pools,
    walletBoldWei,
    isLoading,
    isError,
    isConnected,
    isUnsupportedNetwork,
    chainId: readChainId,
    refetch,
  };
}
