import { useState } from "react";
import Image from "next/image";
import { ChevronDown, Minus, Plus } from "lucide-react";
import { Collapse } from "@/components/ui/collapse";
import type { LiveAdjustContext } from "@/hooks/useAdjustTrove";
import { usePriceFeeds } from "@/hooks/usePriceFeeds";
import BorrowCalculations from "@/lib/borrow-calculations";
import { COLLATERAL_TYPES } from "@/lib/constants";
import type { TroveAdjustAction } from "@/lib/trove-adjust";
import type { Trove } from "@/types/borrow";
import { currencyString, removeDigits } from "@/utils/format";
import { TroveAdjustPanel } from "@/components/dashboard/trove-adjust-panel";
import { TroveDetailsPanel } from "@/components/dashboard/trove-details-panel";

const StatRow = ({
  label,
  value,
  subValue,
  svg,
  actions,
}: {
  label: string;
  value: string;
  subValue?: string | null;
  svg?: string;
  actions?: React.ReactNode;
}) => (
  <div className="flex flex-col gap-1.5 bg-card px-3 py-2.5 rounded-xl @[22rem]:flex-row @[22rem]:items-center @[22rem]:justify-between @[22rem]:gap-2 @[22rem]:min-h-14 @[22rem]:py-2">
    <span className="text-base font-medium text-muted-foreground whitespace-nowrap @[22rem]:shrink-0">
      {label}
    </span>
    <div className="flex items-center justify-between gap-1.5 min-w-0 @[22rem]:justify-end">
      <div className="flex items-center gap-2 bg-custom-dark px-3 h-10 rounded-full min-w-0 text-base font-medium">
        {svg && <Image src={svg} alt={label} width={24} height={24} className="shrink-0" />}
        <span className="truncate">{value}</span>
        {subValue && <span className="text-sm text-muted-foreground shrink-0">{subValue}</span>}
      </div>
      {actions && <div className="shrink-0">{actions}</div>}
    </div>
  </div>
);

interface AdjustButtonsProps {
  decreaseAction: TroveAdjustAction;
  increaseAction: TroveAdjustAction;
  decreaseLabel: string;
  increaseLabel: string;
  activeAction: TroveAdjustAction | null;
  disabled: boolean;
  isActiveTrove: boolean;
  onToggle: (action: TroveAdjustAction) => void;
}

const AdjustButtons = ({
  decreaseAction,
  increaseAction,
  decreaseLabel,
  increaseLabel,
  activeAction,
  disabled,
  isActiveTrove,
  onToggle,
}: AdjustButtonsProps) => {
  const buttonClass = (action: TroveAdjustAction) =>
    `flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors disabled:pointer-events-none disabled:opacity-40 ${
      activeAction === action
        ? "border-primary bg-primary text-primary-foreground"
        : "border-border/70 bg-custom-dark text-muted-foreground hover:text-foreground hover:border-foreground/40"
    }`;

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        aria-label={decreaseLabel}
        title={isActiveTrove ? decreaseLabel : "Only active troves can be adjusted"}
        disabled={disabled}
        onClick={() => onToggle(decreaseAction)}
        className={buttonClass(decreaseAction)}
      >
        <Minus size={15} />
      </button>
      <button
        type="button"
        aria-label={increaseLabel}
        title={isActiveTrove ? increaseLabel : "Only active troves can be adjusted"}
        disabled={disabled}
        onClick={() => onToggle(increaseAction)}
        className={buttonClass(increaseAction)}
      >
        <Plus size={15} />
      </button>
    </div>
  );
};

interface TroveCardProps {
  tokenId: string;
  trove?: Trove | null;
  isClosing: boolean;
  isAdjusting: boolean;
  isAnyBusy: boolean;
  onClose: (tokenId: string, collateralSymbol: string) => Promise<void>;
  onAdjust: (
    tokenId: string,
    collateralSymbol: string,
    action: TroveAdjustAction,
    amountStr: string
  ) => Promise<boolean>;
  onFetchAdjustContext: (
    tokenId: string,
    collateralSymbol: string,
    action: TroveAdjustAction
  ) => Promise<LiveAdjustContext | null>;
}

export function TroveCard({
  tokenId,
  trove,
  isClosing,
  isAdjusting,
  isAnyBusy,
  onClose,
  onAdjust,
  onFetchAdjustContext,
}: TroveCardProps) {
  const prices = usePriceFeeds();
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [activeAction, setActiveAction] = useState<TroveAdjustAction | null>(null);

  if (!trove) return null;

  const collType = COLLATERAL_TYPES.find((c) => c.symbol === trove.collateralSymbol);
  const debtNum = removeDigits(trove.debt, 18);
  const collNum = removeDigits(trove.coll, 18);
  const liquidationPriceNum = collType
    ? BorrowCalculations.calculateLiquidationPrice(debtNum, collNum, collType)
    : 0;
  const currentPriceNum = parseFloat(prices[trove.collateralSymbol as keyof typeof prices].toFixed(2));
  const dropPercentLabel =
    currentPriceNum > 0 && liquidationPriceNum > 0
      ? `−${(((currentPriceNum - liquidationPriceNum) / currentPriceNum) * 100).toFixed(0)}%`
      : null;

  const isActiveTrove = trove.status === 1;

  const handleToggleDetails = () => {
    setActiveAction(null);
    setIsDetailsOpen((prev) => !prev);
  };

  const handleToggleAction = (action: TroveAdjustAction) => {
    setIsDetailsOpen(false);
    setActiveAction((prev) => (prev === action ? null : action));
  };

  return (
    <div className="@container rounded-2xl bg-custom-dark p-3.5 sm:p-4 flex flex-col self-start">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <span className="truncate text-base font-semibold text-foreground/90">
            {trove.collateralSymbol} Loan
          </span>
          <button
            type="button"
            aria-expanded={isDetailsOpen}
            aria-label="Toggle loan details"
            disabled={isAnyBusy}
            onClick={handleToggleDetails}
            className="shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-medium text-muted-foreground transition-colors hover:bg-card hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
          >
            <span>Details</span>
            <ChevronDown
              size={16}
              className={`transition-transform duration-200 ${isDetailsOpen ? "rotate-180" : ""}`}
            />
          </button>
        </div>

        <div className="space-y-2">
          <StatRow
            label="Debt"
            value={`${currencyString(debtNum)} BOLD`}
            svg="/logos/BOLD.svg"
            actions={
              <AdjustButtons
                decreaseAction="repayBold"
                increaseAction="withdrawBold"
                decreaseLabel="Repay BOLD"
                increaseLabel="Borrow more BOLD"
                activeAction={activeAction}
                disabled={isAnyBusy || !isActiveTrove}
                isActiveTrove={isActiveTrove}
                onToggle={handleToggleAction}
              />
            }
          />
          <StatRow
            label="Collateral"
            value={`${collNum} ${trove.collateralSymbol}`}
            svg={`/logos/${trove.collateralSymbol}.svg`}
            actions={
              <AdjustButtons
                decreaseAction="withdrawColl"
                increaseAction="addColl"
                decreaseLabel={`Withdraw ${trove.collateralSymbol}`}
                increaseLabel={`Add ${trove.collateralSymbol}`}
                activeAction={activeAction}
                disabled={isAnyBusy || !isActiveTrove}
                isActiveTrove={isActiveTrove}
                onToggle={handleToggleAction}
              />
            }
          />
          <StatRow
            label="Liquidation price"
            value={`$${currencyString(liquidationPriceNum)}`}
            subValue={dropPercentLabel}
          />
        </div>
      </div>

      <Collapse contentKey={activeAction ?? (isDetailsOpen ? "details" : null)} className="pt-3">
        {activeAction ? (
          <TroveAdjustPanel
            tokenId={tokenId}
            trove={trove}
            collType={collType}
            action={activeAction}
            prices={prices}
            isAdjusting={isAdjusting}
            isAnyBusy={isAnyBusy}
            onFetchAdjustContext={onFetchAdjustContext}
            onAdjust={onAdjust}
            onClose={() => setActiveAction(null)}
          />
        ) : isDetailsOpen ? (
          <TroveDetailsPanel
            tokenId={tokenId}
            trove={trove}
            isClosing={isClosing}
            isAnyBusy={isAnyBusy}
            onClose={onClose}
          />
        ) : null}
      </Collapse>
    </div>
  );
}
