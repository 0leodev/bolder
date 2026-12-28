import { useState } from "react";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { copiedToClipboard } from "@/lib/sonner-notifications";
import type { Trove } from "@/types/borrow";
import { formatDate, removeDigits, truncateWithDots } from "@/utils/format";

const DetailRow = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="flex items-center justify-between gap-2 text-sm">
    <span className="text-muted-foreground shrink-0">{label}</span>
    <div className="font-medium text-foreground flex items-center gap-1.5 min-w-0">{value}</div>
  </div>
);

interface TroveDetailsPanelProps {
  tokenId: string;
  trove: Trove;
  isClosing: boolean;
  isAnyBusy: boolean;
  onClose: (tokenId: string, collateralSymbol: string) => Promise<void>;
}

export function TroveDetailsPanel({
  tokenId,
  trove,
  isClosing,
  isAnyBusy,
  onClose,
}: TroveDetailsPanelProps) {
  const [isConfirming, setIsConfirming] = useState(false);
  const interestNum = removeDigits(trove.annualInterestRate, 16);

  const handleConfirmClose = async () => {
    setIsConfirming(false);
    await onClose(tokenId, trove.collateralSymbol);
  };

  return (
    <div className="rounded-xl bg-card p-3 space-y-3 border border-border/60">
      <div className="space-y-2">
        <DetailRow label="Opened" value={trove.openedAt ? formatDate(trove.openedAt) : "N/A"} />
        <DetailRow label="Annual interest" value={`${interestNum}%`} />
        <DetailRow
          label="Token ID"
          value={
            <>
              <span>{truncateWithDots(tokenId)}</span>
              <button
                type="button"
                aria-label="Copy token ID"
                onClick={() => copiedToClipboard(tokenId)}
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                <Copy size={15} />
              </button>
            </>
          }
        />
      </div>

      {isConfirming ? (
        <div className="flex gap-2 pt-1">
          <Button
            variant="outline"
            size="sm"
            className="flex-1 rounded-lg"
            disabled={isAnyBusy}
            onClick={() => setIsConfirming(false)}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            size="sm"
            className="flex-1 rounded-lg"
            disabled={isAnyBusy}
            onClick={handleConfirmClose}
          >
            Confirm Close
          </Button>
        </div>
      ) : (
        <Button
          variant="destructive"
          size="sm"
          className="w-full rounded-lg"
          disabled={isAnyBusy}
          onClick={() => setIsConfirming(true)}
        >
          {isClosing ? "Closing..." : "Close Trove"}
        </Button>
      )}
    </div>
  );
}
