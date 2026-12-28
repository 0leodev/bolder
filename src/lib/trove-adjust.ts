import BorrowCalculations from "@/lib/borrow-calculations";
import { MIN_BORROW_AMOUNT } from "@/lib/constants";
import type { PriceFeeds } from "@/hooks/usePriceFeeds";
import type { CollateralType } from "@/types/borrow";

export type TroveAdjustAction = "addColl" | "withdrawColl" | "withdrawBold" | "repayBold";

export function isCollateralAction(action: TroveAdjustAction): boolean {
  return action === "addColl" || action === "withdrawColl";
}

export function formatFlooredAmount(value: number, maxDecimals: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0";
  const factor = 10 ** maxDecimals;
  const floored = Math.floor(value * factor) / factor;
  return floored.toFixed(maxDecimals).replace(/\.?0+$/, "") || "0";
}

export interface AdjustPreviewParams {
  action: TroveAdjustAction;
  amount: number;
  currentColl: number;
  currentDebt: number;
  collType: CollateralType;
  prices: PriceFeeds;
}

export interface AdjustPreviewResult {
  newColl: number;
  newDebt: number;
  newLtv: number;
  newLiquidationPrice: number;
}

export function getAdjustPreview({
  action,
  amount,
  currentColl,
  currentDebt,
  collType,
  prices,
}: AdjustPreviewParams): AdjustPreviewResult {
  const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;

  let newColl = currentColl;
  let newDebt = currentDebt;

  if (action === "addColl") newColl = currentColl + safeAmount;
  else if (action === "withdrawColl") newColl = Math.max(0, currentColl - safeAmount);
  else if (action === "withdrawBold") newDebt = currentDebt + safeAmount;
  else if (action === "repayBold") newDebt = Math.max(0, currentDebt - safeAmount);

  const newLtv = BorrowCalculations.calculateCurrentLTV(newDebt, newColl, collType, prices);
  const newLiquidationPrice = BorrowCalculations.calculateLiquidationPrice(newDebt, newColl, collType);

  return {
    newColl,
    newDebt,
    newLtv,
    newLiquidationPrice,
  };
}

export interface MaxAdjustAmountParams {
  action: TroveAdjustAction;
  currentColl: number;
  currentDebt: number;
  walletBalance: number;
  collType: CollateralType;
  currentPrice: number;
}

const SAFETY_BUFFER = 0.99;

export function getMaxAdjustAmount({
  action,
  currentColl,
  currentDebt,
  walletBalance,
  collType,
  currentPrice,
}: MaxAdjustAmountParams): number {
  if (action === "addColl") {
    return Math.max(0, walletBalance);
  }

  if (action === "withdrawColl") {
    if (currentColl <= 0) return 0;
    if (currentDebt <= 0) return currentColl;
    if (currentPrice <= 0) return 0;
    const minColl = currentDebt / (currentPrice * (collType.ltvMax * 0.01));
    return Math.max(0, (currentColl - minColl) * SAFETY_BUFFER);
  }

  if (action === "withdrawBold") {
    if (currentColl <= 0 || currentPrice <= 0) return 0;
    const maxDebt = currentColl * currentPrice * (collType.ltvMax * 0.01);
    return Math.max(0, (maxDebt - currentDebt) * SAFETY_BUFFER);
  }

  const maxRepayableDebt = Math.max(0, currentDebt - MIN_BORROW_AMOUNT);
  return Math.min(Math.max(0, walletBalance), maxRepayableDebt);
}

export interface ValidateAdjustInputParams {
  action: TroveAdjustAction;
  amountStr: string;
  currentColl: number;
  currentDebt: number;
  walletBalance: number;
  collType: CollateralType;
  prices: PriceFeeds;
}

export function validateAdjustInput({
  action,
  amountStr,
  currentColl,
  currentDebt,
  walletBalance,
  collType,
  prices,
}: ValidateAdjustInputParams): string | null {
  const amount = parseFloat(amountStr);
  if (!Number.isFinite(amount) || amount <= 0) {
    return "Enter a valid amount";
  }

  const currentPrice = prices[collType.symbol];

  if (action === "addColl") {
    if (amount > walletBalance) {
      return `Insufficient ${collType.symbol} balance`;
    }
    return null;
  }

  if (action === "withdrawColl") {
    if (amount >= currentColl) {
      return "Must leave some collateral";
    }
    if (currentDebt > 0 && currentPrice > 0) {
      const { newLtv } = getAdjustPreview({
        action,
        amount,
        currentColl,
        currentDebt,
        collType,
        prices,
      });
      if (newLtv > collType.ltvMax) {
        return `Exceeds maximum LTV (${collType.ltvMax}%)`;
      }
    }
    return null;
  }

  if (action === "withdrawBold") {
    if (currentPrice > 0) {
      const maxBorrow = BorrowCalculations.calculateMaxBorrowAmount(currentColl, collType, prices);
      if (currentDebt + amount > maxBorrow) {
        return `Exceeds maximum LTV (${collType.ltvMax}%)`;
      }
    }
    return null;
  }

  if (amount > walletBalance) {
    return "Insufficient BOLD balance";
  }
  if (currentDebt - amount < MIN_BORROW_AMOUNT) {
    return `Minimum remaining debt is ${MIN_BORROW_AMOUNT} BOLD (close trove instead)`;
  }

  return null;
}
