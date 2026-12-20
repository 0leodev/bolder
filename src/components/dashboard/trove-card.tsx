import { useState } from "react";
import { useAccount } from "wagmi";
import useTroveState from "@/hooks/useTroveState";
import useCloseTrove from "@/hooks/useCloseTrove";
import { Copy } from "lucide-react";
import { copiedToClipboard } from "@/lib/sonner-notifications";
import { Trove } from "@/types/borrow";
import { removeDigits, truncateWithDots, currencyString, formatDate } from "@/utils/format";
import BorrowCalculations from "@/lib/borrow-calculations";
import { COLLATERAL_TYPES } from "@/lib/constants";
import { usePriceFeeds } from "@/hooks/usePriceFeeds";
import { Button } from "@/components/ui/button";
import Image from "next/image";

const Shimmer = ({ className = "" }: { className?: string }) => <div className={`bg-white/5 loading-shimmer ${className}`} />;

const StatRow = ({ label, value, svg }: { label: string; value: string; svg?: string }) => (
  <div className="flex justify-between gap-2 text-md font-medium bg-card px-4 h-12 rounded-lg items-center">
    <span className="truncate text-muted-foreground">{label}</span>
    <div className="flex justify-between gap-2 bg-custom-dark px-3 h-8 rounded-2xl items-center">
      {svg && <Image src={`${svg}`} alt={label} width={20} height={20} />}
      <span className="truncate">{value}</span>
    </div>
  </div>
);

interface TroveItemProps {
  tokenId: string;
  trove?: Trove | null;
  isClosing: boolean;
  isAnyClosing: boolean;
  onClose: (tokenId: string, collateralSymbol: string) => Promise<void>;
}

const TroveItem = ({ tokenId, trove, isClosing, isAnyClosing, onClose }: TroveItemProps) => {
  const prices = usePriceFeeds();
  const [isConfirming, setIsConfirming] = useState(false);

  if (!trove) return null;
  const collType = COLLATERAL_TYPES.find((c) => c.symbol === trove?.collateralSymbol);
  const debtNum = removeDigits(trove.debt, 18);
  const collNum = removeDigits(trove.coll, 18);
  const liquidationPriceNum = collType ? BorrowCalculations.calculateLiquidationPrice(debtNum, collNum, collType) : 0;
  const interestNum = removeDigits(trove.annualInterestRate, 16);
  const currentPriceNum = parseFloat(prices[trove.collateralSymbol as keyof typeof prices].toFixed(2));

  const dropPercentNum = currentPriceNum > 0 ? (liquidationPriceNum > 0 ? (((currentPriceNum - liquidationPriceNum) / currentPriceNum) * 100).toFixed(0) : "N/A") : null;

  const handleConfirmClose = async () => {
    setIsConfirming(false);
    await onClose(tokenId, trove.collateralSymbol);
  };

  return (
    <div className="rounded-2xl bg-custom-dark p-4 flex flex-col justify-between gap-4">
      <div>
        <div className="flex items-center justify-between gap-2 mb-4">
          <span className="font-semibold">Loan</span>
          <span className="text-sm font-semibold text-muted-foreground">Opened {trove.openedAt ? formatDate(trove.openedAt) : "N/A"}</span>
        </div>
        <div className="space-y-2">
          <StatRow label="Debt" value={`${currencyString(debtNum)} BOLD `} svg="/logos/BOLD.svg" />
          <StatRow label="Collateral" value={`${collNum} ${trove.collateralSymbol}`} svg={`/logos/${trove.collateralSymbol}.svg`} />
          <StatRow label="Liquidation price" value={`$${currencyString(liquidationPriceNum)} ${dropPercentNum ? ` /🔻${dropPercentNum}%` : ""}`} />
          <StatRow label="Annual interest" value={`${interestNum}%`} />
        </div>
        <div className="flex justify-between gap-2 mt-2 text-md font-medium bg-card px-4 h-12 rounded-lg items-center">
          <div className="truncate">
            <button onClick={() => copiedToClipboard(tokenId)} className="mr-3 text-muted-foreground hover:text-foreground transition-colors">
              <Copy size={16} />
            </button>
            <span className="text-muted-foreground font-medium text-md">Token ID</span>
          </div>
          <div className="flex justify-between bg-card px-3 h-8 rounded-2xl items-center">
            <span className="font-medium text-md">{truncateWithDots(tokenId)}</span>
          </div>
        </div>
      </div>

      {isConfirming ? (
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="flex-1 rounded-xl"
            disabled={isAnyClosing}
            onClick={() => setIsConfirming(false)}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            className="flex-1 rounded-xl"
            disabled={isAnyClosing}
            onClick={handleConfirmClose}
          >
            Confirm Close
          </Button>
        </div>
      ) : (
        <Button
          variant="destructive"
          className="w-full rounded-xl"
          disabled={isAnyClosing}
          onClick={() => setIsConfirming(true)}
        >
          {isClosing ? "Closing..." : "Close Trove"}
        </Button>
      )}
    </div>
  );
};

export default function TroveCard() {
  const { address, chainId } = useAccount();
  const { troves, tokenIds, isLoading } = useTroveState();
  const { closeTrove, closingTokenId, isTroveClosed } = useCloseTrove();

  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <Shimmer key={index} className="h-88 rounded-2xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {tokenIds.map((tokenId, index) => {
        if (isTroveClosed(tokenId)) return null;
        return (
          <TroveItem
            key={`${chainId ?? "none"}:${address ?? "none"}:${tokenId}`}
            tokenId={tokenId}
            trove={troves[index]}
            isClosing={closingTokenId === tokenId}
            isAnyClosing={closingTokenId !== null}
            onClose={closeTrove}
          />
        );
      })}
    </div>
  );
}
