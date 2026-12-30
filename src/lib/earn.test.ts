import { describe, expect, it } from "vitest";
import { parseEther } from "viem";
import {
  calculateEarnSummary,
  calculatePoolApr,
  calculatePoolShare,
  calculateTotalCollGain,
  estimateAnnualRewards,
  getClaimMethod,
  isStabilityPoolSymbol,
  validateEarnAmount,
} from "@/lib/earn";
import type { StabilityPoolData } from "@/lib/earn";
import type { PriceFeeds } from "@/hooks/usePriceFeeds";

const prices: PriceFeeds = {
  ETH: 3000,
  WETH: 3000,
  wstETH: 3500,
  rETH: 3300,
  BOLD: 1,
  sBOLD: 1.05,
};

function makePool(overrides: Partial<StabilityPoolData>): StabilityPoolData {
  return {
    symbol: "WETH",
    stabilityPoolAddress: "0x0000000000000000000000000000000000000001",
    activePoolAddress: "0x0000000000000000000000000000000000000002",
    collTokenAddress: "0x0000000000000000000000000000000000000003",
    totalBoldDeposits: 0n,
    aggWeightedDebtSum: 0n,
    userDeposit: 0n,
    userYieldGain: 0n,
    userCollGain: 0n,
    userStashedColl: 0n,
    totalCollGain: 0n,
    apr: null,
    share: 0,
    ...overrides,
  };
}

describe("isStabilityPoolSymbol", () => {
  it("accepts only WETH, wstETH, and rETH", () => {
    expect(isStabilityPoolSymbol("WETH")).toBe(true);
    expect(isStabilityPoolSymbol("wstETH")).toBe(true);
    expect(isStabilityPoolSymbol("rETH")).toBe(true);
    expect(isStabilityPoolSymbol("ETH")).toBe(false);
    expect(isStabilityPoolSymbol("BOLD")).toBe(false);
    expect(isStabilityPoolSymbol(null)).toBe(false);
  });
});

describe("calculatePoolApr", () => {
  it("computes 75% SP yield split annualized APR from weighted debt sum and TVL", () => {
    // 1000 BOLD debt at 5% interest => aggWeightedDebtSum = 50 * 1e36
    const aggWeightedDebtSum = parseEther("1000") * parseEther("0.05");
    // 500 BOLD in SP => annual yield = 37.5 BOLD => 7.5% APR
    const totalBoldDeposits = parseEther("500");
    expect(calculatePoolApr(aggWeightedDebtSum, totalBoldDeposits)).toBeCloseTo(7.5, 2);
  });

  it("returns null when TVL is zero or inputs are missing", () => {
    expect(calculatePoolApr(100n, 0n)).toBeNull();
    expect(calculatePoolApr(undefined, parseEther("100"))).toBeNull();
    expect(calculatePoolApr(parseEther("100"), undefined)).toBeNull();
  });

  it("returns 0 when TVL is positive and weighted debt sum is zero", () => {
    expect(calculatePoolApr(0n, parseEther("1000"))).toBe(0);
  });
});

describe("calculatePoolShare", () => {
  it("returns percentage share and handles zero TVL", () => {
    expect(calculatePoolShare(parseEther("250"), parseEther("1000"))).toBeCloseTo(25, 4);
    expect(calculatePoolShare(parseEther("100"), 0n)).toBe(0);
    expect(calculatePoolShare(0n, parseEther("1000"))).toBe(0);
  });
});

describe("calculateTotalCollGain", () => {
  it("sums snapshot collateral gain and stashed collateral", () => {
    expect(calculateTotalCollGain(parseEther("0.2"), parseEther("0.05"))).toBe(parseEther("0.25"));
    expect(calculateTotalCollGain(undefined, parseEther("0.05"))).toBe(parseEther("0.05"));
    expect(calculateTotalCollGain(parseEther("0.2"), undefined)).toBe(parseEther("0.2"));
  });
});

describe("calculateEarnSummary", () => {
  it("aggregates deposits, BOLD yield, collateral gains, and USD totals across pools", () => {
    const pools: StabilityPoolData[] = [
      makePool({
        symbol: "WETH",
        userDeposit: parseEther("1000"),
        userYieldGain: parseEther("25"),
        totalCollGain: parseEther("0.1"), // $300
      }),
      makePool({
        symbol: "wstETH",
        userDeposit: parseEther("500"),
        userYieldGain: parseEther("10"),
        totalCollGain: parseEther("0.2"), // $700
      }),
      makePool({
        symbol: "rETH",
        userDeposit: parseEther("0"),
        userYieldGain: parseEther("0"),
        totalCollGain: parseEther("0"),
      }),
    ];

    const summary = calculateEarnSummary(pools, prices);
    expect(summary.totalDepositedBold).toBeCloseTo(1500, 6);
    expect(summary.totalYieldBold).toBeCloseTo(35, 6);
    expect(summary.totalCollGainUsd).toBeCloseTo(1000, 6);
    expect(summary.totalClaimableUsd).toBeCloseTo(1035, 6);
  });
});

describe("validateEarnAmount", () => {
  it("validates empty, zero, malformed, and out-of-balance inputs", () => {
    expect(validateEarnAmount("deposit", "", parseEther("100")).error).toBe("Enter an amount");
    expect(validateEarnAmount("deposit", "0", parseEther("100")).error).toBe("Amount must be greater than zero");
    expect(validateEarnAmount("deposit", "abc", parseEther("100")).error).toBe("Enter a valid decimal amount");
    expect(validateEarnAmount("deposit", "101", parseEther("100")).error).toBe("Insufficient BOLD balance");
    expect(validateEarnAmount("withdraw", "50.5", parseEther("50")).error).toBe("Exceeds deposited BOLD");
  });

  it("accepts valid amounts within available balance", () => {
    const result = validateEarnAmount("deposit", "25.5", parseEther("100"));
    expect(result.error).toBeNull();
    expect(result.amountWei).toBe(parseEther("25.5"));
  });
});

describe("getClaimMethod", () => {
  it("uses withdrawZero when user has BOLD yield or an active deposit", () => {
    expect(getClaimMethod(parseEther("10"), parseEther("1"), 0n)).toBe("withdrawZero");
    expect(getClaimMethod(parseEther("10"), 0n, parseEther("0.1"))).toBe("withdrawZero");
    expect(getClaimMethod(0n, parseEther("1"), parseEther("0.1"))).toBe("withdrawZero");
  });

  it("uses claimAllCollGains when only stashed collateral remains without deposit or yield", () => {
    expect(getClaimMethod(0n, 0n, parseEther("0.1"))).toBe("claimAllCollGains");
  });

  it("returns null when there are no rewards to claim", () => {
    expect(getClaimMethod(parseEther("10"), 0n, 0n)).toBeNull();
    expect(getClaimMethod(0n, 0n, 0n)).toBeNull();
  });
});

describe("estimateAnnualRewards", () => {
  it("estimates yearly BOLD rewards from deposit amount and APR percent", () => {
    expect(estimateAnnualRewards(parseEther("1000"), 7.5)).toBeCloseTo(75, 4);
    expect(estimateAnnualRewards(parseEther("1000"), null)).toBeNull();
  });
});
