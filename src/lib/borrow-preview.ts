import BorrowCalculations from "@/lib/borrow-calculations";
import { LIQUIDATION_GAS_COMPENSATION } from "@/lib/constants";
import type { BorrowState, collOptions } from "@/types/borrow";

export interface BorrowPreviewDetails {
  collateralSymbol: collOptions;
  collateralAmount: number;
  borrowAmount: number;
  interestRate: number;
  annualInterestCost: number;
  maxUpfrontFee: number;
  currentLTV: number;
  maxLTV: number;
  liquidationPrice: number;
  gasCompensation: string;
  gasCompensationAsset: "ETH" | "WETH";
  requiresApproval: boolean;
  approvalSymbol: collOptions;
  approvalAmount: number;
  ethValueSent: number;
  contractAction: "openTrove" | "openTroveWithRawETH";
}

export function getBorrowPreviewDetails(
  state: BorrowState,
  avgInterest: number
): BorrowPreviewDetails {
  const symbol = state.selectedCollateral.symbol;
  const collateralAmount = parseFloat(state.collateralAmount) || 0;
  const borrowAmount = parseFloat(state.borrowAmount) || 0;
  const gasCompensationNum = parseFloat(LIQUIDATION_GAS_COMPENSATION);

  const isETH = symbol === "ETH";
  const isWETH = symbol === "WETH";

  const annualInterestCost = BorrowCalculations.calculateInterestCost(
    borrowAmount,
    state.interestRate
  );
  const maxUpfrontFee = (((borrowAmount * avgInterest * 0.01) / 365) * 7) * 1.1;

  return {
    collateralSymbol: symbol,
    collateralAmount,
    borrowAmount,
    interestRate: state.interestRate,
    annualInterestCost,
    maxUpfrontFee,
    currentLTV: state.currentLTV,
    maxLTV: state.selectedCollateral.ltvMax,
    liquidationPrice: state.liquidationPrice,
    gasCompensation: LIQUIDATION_GAS_COMPENSATION,
    gasCompensationAsset: isWETH ? "WETH" : "ETH",
    requiresApproval: !isETH,
    approvalSymbol: symbol,
    approvalAmount: isETH ? 0 : isWETH ? collateralAmount + gasCompensationNum : collateralAmount,
    ethValueSent: isETH ? collateralAmount + gasCompensationNum : isWETH ? 0 : gasCompensationNum,
    contractAction: isWETH ? "openTrove" : "openTroveWithRawETH",
  };
}

export function formatBorrowError(error: unknown): string {
  if (typeof error === "object" && error !== null && "shortMessage" in error) {
    const { shortMessage } = error as { shortMessage?: unknown };
    if (typeof shortMessage === "string" && shortMessage.trim().length > 0) {
      return shortMessage.trim();
    }
  }

  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }

  return "Transaction failed. Please try again.";
}
