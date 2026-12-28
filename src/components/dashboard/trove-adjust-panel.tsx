import { useEffect, useState } from "react";
import { formatUnits } from "viem";
import { Loader2 } from "lucide-react";
import type { LiveAdjustContext } from "@/hooks/useAdjustTrove";
import type { PriceFeeds } from "@/hooks/usePriceFeeds";
import type { CollateralType, Trove } from "@/types/borrow";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { currencyString } from "@/utils/format";
import {
  formatFlooredAmount,
  getAdjustPreview,
  getMaxAdjustAmount,
  isCollateralAction,
  validateAdjustInput,
  type TroveAdjustAction,
} from "@/lib/trove-adjust";

const ACTION_LABELS: Record<TroveAdjustAction, { title: string; confirm: string }> = {
  addColl: { title: "Add Collateral", confirm: "Add" },
  withdrawColl: { title: "Withdraw Collateral", confirm: "Withdraw" },
  withdrawBold: { title: "Borrow More BOLD", confirm: "Borrow" },
  repayBold: { title: "Repay BOLD", confirm: "Repay" },
};

interface TroveAdjustPanelProps {
  tokenId: string;
  trove: Trove;
  collType?: CollateralType;
  action: TroveAdjustAction;
  prices: PriceFeeds;
  isAdjusting: boolean;
  isAnyBusy: boolean;
  onFetchAdjustContext: (
    tokenId: string,
    collateralSymbol: string,
    action: TroveAdjustAction
  ) => Promise<LiveAdjustContext | null>;
  onAdjust: (
    tokenId: string,
    collateralSymbol: string,
    action: TroveAdjustAction,
    amountStr: string
  ) => Promise<boolean>;
  onClose: () => void;
}

export function TroveAdjustPanel({
  tokenId,
  trove,
  collType,
  action,
  prices,
  isAdjusting,
  isAnyBusy,
  onFetchAdjustContext,
  onAdjust,
  onClose,
}: TroveAdjustPanelProps) {
  const [amountInput, setAmountInput] = useState("");
  const [liveContext, setLiveContext] = useState<LiveAdjustContext | null>(null);
  const [isLoadingContext, setIsLoadingContext] = useState(true);

  const collateralSymbol = trove.collateralSymbol;

  useEffect(() => {
    let cancelled = false;
    setLiveContext(null);
    setIsLoadingContext(true);

    onFetchAdjustContext(tokenId, collateralSymbol, action)
      .then((context) => {
        if (!cancelled) setLiveContext(context);
      })
      .catch(() => {
        if (!cancelled) setLiveContext(null);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingContext(false);
      });

    return () => {
      cancelled = true;
    };
  }, [action, tokenId, collateralSymbol, onFetchAdjustContext]);

  const liveCollNum = liveContext
    ? parseFloat(formatUnits(liveContext.entireColl, 18))
    : parseFloat(formatUnits(trove.coll, 18));
  const liveDebtNum = liveContext
    ? parseFloat(formatUnits(liveContext.entireDebt, 18))
    : parseFloat(formatUnits(trove.debt, 18));
  const walletBalanceNum = liveContext ? parseFloat(formatUnits(liveContext.walletBalance, 18)) : 0;

  const amountNum = parseFloat(amountInput);
  const hasPositiveAmount = Number.isFinite(amountNum) && amountNum > 0;
  const isColl = isCollateralAction(action);
  const unitSymbol = isColl ? collateralSymbol : "BOLD";
  const maxDecimals = isColl ? 6 : 2;

  const validationError =
    collType && amountInput.length > 0 && !isLoadingContext
      ? validateAdjustInput({
          action,
          amountStr: amountInput,
          currentColl: liveCollNum,
          currentDebt: liveDebtNum,
          walletBalance: walletBalanceNum,
          collType,
          prices,
        })
      : null;

  const adjustPreview =
    collType && hasPositiveAmount
      ? getAdjustPreview({
          action,
          amount: amountNum,
          currentColl: liveCollNum,
          currentDebt: liveDebtNum,
          collType,
          prices,
        })
      : null;

  const maxAmount =
    collType && liveContext
      ? getMaxAdjustAmount({
          action,
          currentColl: liveCollNum,
          currentDebt: liveDebtNum,
          walletBalance: walletBalanceNum,
          collType,
          currentPrice: prices[collType.symbol],
        })
      : 0;

  const handleSetMax = () => {
    if (!liveContext) return;
    setAmountInput(formatFlooredAmount(maxAmount, maxDecimals));
  };

  const handleSubmit = async () => {
    if (!collType || isLoadingContext || !liveContext) return;
    const error = validateAdjustInput({
      action,
      amountStr: amountInput,
      currentColl: liveCollNum,
      currentDebt: liveDebtNum,
      walletBalance: walletBalanceNum,
      collType,
      prices,
    });
    if (error) return;

    const ok = await onAdjust(tokenId, collateralSymbol, action, amountInput);
    if (ok) onClose();
  };

  return (
    <div className="rounded-xl bg-card p-3 sm:p-3.5 space-y-2.5 border border-border/60">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-sm font-medium">
        <span className="text-foreground font-semibold">{ACTION_LABELS[action].title}</span>
        <span className="text-muted-foreground truncate max-w-full">
          {isLoadingContext
            ? "Loading..."
            : action === "addColl" || action === "repayBold"
            ? `Balance ${formatFlooredAmount(walletBalanceNum, maxDecimals)} ${unitSymbol}`
            : `Max ${formatFlooredAmount(maxAmount, maxDecimals)} ${unitSymbol}`}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <Input
          value={amountInput}
          disabled={isAdjusting || isLoadingContext}
          onChange={(e) => {
            const next = e.target.value
              .replace(/[^0-9.]/g, "")
              .split(".")
              .slice(0, 2)
              .join(".");
            const num = parseFloat(next);
            if (!isNaN(num) && num > 100000000) {
              setAmountInput("100000000");
            } else {
              setAmountInput(next);
            }
          }}
          placeholder="0.00"
          className="h-10 min-w-0 flex-1 text-lg font-medium rounded-lg placeholder:text-muted-foreground/50 focus-visible:ring-0"
        />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isAdjusting || isLoadingContext || !liveContext}
          onClick={handleSetMax}
          className="bg-muted px-3 h-10 text-sm font-bold text-muted-foreground shrink-0"
        >
          MAX
        </Button>
      </div>

      {validationError && <p className="text-sm text-destructive/90">{validationError}</p>}

      {adjustPreview && (
        <div className="rounded-lg bg-custom-dark px-3 py-2 text-sm space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground shrink-0">
              New {isColl ? "collateral" : "debt"}
            </span>
            <span className="font-medium truncate text-right">
              {isColl
                ? `${formatFlooredAmount(adjustPreview.newColl, 6)} ${collateralSymbol}`
                : `${currencyString(adjustPreview.newDebt)} BOLD`}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground shrink-0">New liq. price</span>
            <span className="font-medium truncate text-right">
              ${currencyString(adjustPreview.newLiquidationPrice)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground shrink-0">New LTV</span>
            <span
              className={`font-medium shrink-0 ${
                collType && adjustPreview.newLtv > collType.ltvMax ? "text-destructive" : ""
              }`}
            >
              {adjustPreview.newLtv}%
            </span>
          </div>
        </div>
      )}

      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="flex-1 rounded-lg"
          disabled={isAdjusting}
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button
          type="button"
          size="sm"
          className="flex-1 rounded-lg"
          disabled={
            isAnyBusy ||
            isLoadingContext ||
            !liveContext ||
            !hasPositiveAmount ||
            validationError !== null
          }
          onClick={handleSubmit}
        >
          {isAdjusting ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Confirming...
            </>
          ) : (
            ACTION_LABELS[action].confirm
          )}
        </Button>
      </div>
    </div>
  );
}
