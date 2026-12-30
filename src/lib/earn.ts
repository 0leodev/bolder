import { formatUnits, parseEther } from "viem";
import contractAddresses_1 from "@/addresses/1.json";
import contractAddresses_11155111 from "@/addresses/11155111.json";
import type { PriceFeeds } from "@/hooks/usePriceFeeds";

export const STABILITY_POOL_SYMBOLS = ["WETH", "wstETH", "rETH"] as const;
export type StabilityPoolSymbol = (typeof STABILITY_POOL_SYMBOLS)[number];
export type EarnAction = "deposit" | "withdraw" | "claim";
export type EarnClaimMethod = "withdrawZero" | "claimAllCollGains";
export type EarnSupportedChainId = 1 | 11155111 | 31337;

/** Liquity V2 allocates 75% of borrower interest to each branch Stability Pool. */
const SP_YIELD_SPLIT_BPS = 7500n;
const WAD = 10n ** 18n;
const SHARE_PRECISION_BPS = 10000n;

export interface StabilityPoolData {
  symbol: StabilityPoolSymbol;
  stabilityPoolAddress: `0x${string}`;
  activePoolAddress: `0x${string}`;
  collTokenAddress: `0x${string}`;
  totalBoldDeposits: bigint;
  aggWeightedDebtSum: bigint;
  userDeposit: bigint;
  userYieldGain: bigint;
  userCollGain: bigint;
  userStashedColl: bigint;
  totalCollGain: bigint;
  apr: number | null;
  share: number;
}

export interface EarnSummary {
  totalDepositedBold: number;
  totalYieldBold: number;
  totalCollGainUsd: number;
  totalClaimableUsd: number;
}

export function isStabilityPoolSymbol(value: string | null | undefined): value is StabilityPoolSymbol {
  return STABILITY_POOL_SYMBOLS.includes(value as StabilityPoolSymbol);
}

export function getEarnSupportedChainId(chainId: number | undefined): EarnSupportedChainId | undefined {
  if (chainId === 1 || chainId === 11155111 || chainId === 31337) {
    return chainId;
  }
  return undefined;
}

export function getEarnNetworkAddresses(chainId: EarnSupportedChainId) {
  return chainId === 1 || chainId === 31337 ? contractAddresses_1 : contractAddresses_11155111;
}

export function calculatePoolApr(
  aggWeightedDebtSum: bigint | undefined,
  totalBoldDeposits: bigint | undefined
): number | null {
  if (aggWeightedDebtSum === undefined || totalBoldDeposits === undefined) return null;
  if (totalBoldDeposits <= 0n) return null;
  if (aggWeightedDebtSum <= 0n) return 0;

  const aprBps = (aggWeightedDebtSum * SP_YIELD_SPLIT_BPS) / (totalBoldDeposits * WAD);
  return Number(aprBps) / 100;
}

export function calculatePoolShare(
  userDeposit: bigint | undefined,
  totalBoldDeposits: bigint | undefined
): number {
  if (!userDeposit || userDeposit <= 0n || !totalBoldDeposits || totalBoldDeposits <= 0n) {
    return 0;
  }
  const shareBps = (userDeposit * SHARE_PRECISION_BPS * 100n) / totalBoldDeposits;
  return Number(shareBps) / 10000;
}

export function calculateTotalCollGain(
  collGain: bigint | undefined,
  stashedColl: bigint | undefined
): bigint {
  return (collGain ?? 0n) + (stashedColl ?? 0n);
}

export function toEtherNumber(value: bigint): number {
  const num = Number(formatUnits(value, 18));
  return Number.isFinite(num) ? num : 0;
}

export function calculateEarnSummary(pools: StabilityPoolData[], prices: PriceFeeds): EarnSummary {
  let totalDepositedBold = 0;
  let totalYieldBold = 0;
  let totalCollGainUsd = 0;

  for (const pool of pools) {
    totalDepositedBold += toEtherNumber(pool.userDeposit);
    totalYieldBold += toEtherNumber(pool.userYieldGain);
    totalCollGainUsd += toEtherNumber(pool.totalCollGain) * (prices[pool.symbol] || 0);
  }

  const totalClaimableUsd = totalYieldBold * (prices.BOLD || 1) + totalCollGainUsd;

  return {
    totalDepositedBold,
    totalYieldBold,
    totalCollGainUsd,
    totalClaimableUsd,
  };
}

export function validateEarnAmount(
  action: "deposit" | "withdraw",
  amountStr: string,
  availableBalanceWei: bigint
): { error: string | null; amountWei: bigint } {
  const trimmed = amountStr.trim();
  if (!trimmed) {
    return { error: "Enter an amount", amountWei: 0n };
  }

  let amountWei: bigint;
  try {
    amountWei = parseEther(trimmed);
  } catch {
    return { error: "Enter a valid decimal amount", amountWei: 0n };
  }

  if (amountWei <= 0n) {
    return { error: "Amount must be greater than zero", amountWei: 0n };
  }

  if (amountWei > availableBalanceWei) {
    return {
      error: action === "deposit" ? "Insufficient BOLD balance" : "Exceeds deposited BOLD",
      amountWei,
    };
  }

  return { error: null, amountWei };
}

export function getClaimMethod(
  compoundedDeposit: bigint,
  yieldGain: bigint,
  totalCollGain: bigint
): EarnClaimMethod | null {
  if (yieldGain <= 0n && totalCollGain <= 0n) {
    return null;
  }
  if (yieldGain > 0n || compoundedDeposit > 0n) {
    return "withdrawZero";
  }
  return "claimAllCollGains";
}

export function formatPoolAmount(value: bigint, maxDecimals = 2): string {
  const num = toEtherNumber(value);
  if (num === 0) return "0";
  if (num > 0 && num < 10 ** -maxDecimals) {
    return `<${(10 ** -maxDecimals).toFixed(maxDecimals)}`;
  }
  return num.toLocaleString("en-US", {
    minimumFractionDigits: num >= 1 ? 2 : 0,
    maximumFractionDigits: maxDecimals,
  });
}

export function formatApr(apr: number | null): string {
  if (apr === null) return "—";
  return `${apr.toFixed(2)}%`;
}

export function estimateAnnualRewards(amountWei: bigint, aprPercent: number | null): number | null {
  if (aprPercent === null || !Number.isFinite(aprPercent)) return null;
  return toEtherNumber(amountWei) * (aprPercent / 100);
}
