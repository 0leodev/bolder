"use client";

import { useEffect } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Info, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { BorrowPreviewDetails } from "@/lib/borrow-preview";
import { currencyString } from "@/utils/format";

interface BorrowPreviewCardProps {
  isOpen: boolean;
  details: BorrowPreviewDetails;
  collateralPrice: number;
  isConnected: boolean;
  isSubmitting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: () => void;
}

const formatTokenAmount = (amount: number) => Number(amount.toFixed(6)).toString();

const PreviewRow = ({ label, value }: { label: string; value: string }) => (
  <div className="flex items-center justify-between gap-3 text-sm">
    <span className="text-muted-foreground">{label}</span>
    <span className="font-medium text-foreground text-right">{value}</span>
  </div>
);

export function BorrowPreviewCard({
  isOpen,
  details,
  collateralPrice,
  isConnected,
  isSubmitting,
  error,
  onClose,
  onConfirm,
}: BorrowPreviewCardProps) {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  const collateralUsdValue = collateralPrice * details.collateralAmount;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
          onClick={() => {
            if (!isSubmitting) onClose();
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="borrow-preview-title"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-md rounded-[25px] border border-border bg-card p-5 shadow-2xl space-y-4"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <h2 id="borrow-preview-title" className="text-xl font-bold text-foreground">
                Confirm Trove
              </h2>
              <button
                type="button"
                aria-label="Close preview"
                disabled={isSubmitting}
                onClick={onClose}
                className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-custom-dark p-3.5 space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">Collateral</span>
                <div className="flex items-center gap-2">
                  <Image
                    src={`/logos/${details.collateralSymbol}.svg`}
                    alt={details.collateralSymbol}
                    width={22}
                    height={22}
                  />
                  <span className="text-base font-bold truncate">
                    {formatTokenAmount(details.collateralAmount)} {details.collateralSymbol}
                  </span>
                </div>
                <div className="text-xs text-muted-foreground">
                  ${currencyString(collateralUsdValue)}
                </div>
              </div>

              <div className="rounded-2xl bg-custom-dark p-3.5 space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">Borrow</span>
                <div className="flex items-center gap-2">
                  <Image src="/logos/BOLD.svg" alt="BOLD" width={22} height={22} />
                  <span className="text-base font-bold truncate">
                    {currencyString(details.borrowAmount)}
                  </span>
                </div>
                <div className="text-xs text-muted-foreground">BOLD</div>
              </div>
            </div>

            <div className="rounded-2xl bg-custom-dark p-4 space-y-2.5">
              <PreviewRow label="Current Price" value={`$${currencyString(collateralPrice)}`} />
              <PreviewRow
                label="Liquidation Price"
                value={`$${details.liquidationPrice > 0 ? currencyString(details.liquidationPrice) : "0.00"}`}
              />
              <PreviewRow
                label="LTV Ratio"
                value={`${details.currentLTV < details.maxLTV ? `${details.currentLTV}%` : `>${details.maxLTV}%`} / ${details.maxLTV}%`}
              />
              <PreviewRow
                label="Interest Rate"
                value={`${details.interestRate.toFixed(2)}%`}
              />
              <PreviewRow
                label="Interest Cost / Year"
                value={`${details.annualInterestCost.toLocaleString()} BOLD`}
              />
              <PreviewRow
                label="Max Upfront Fee (est.)"
                value={`~${currencyString(details.maxUpfrontFee)} BOLD`}
              />
              <PreviewRow
                label="Gas Deposit (refundable)"
                value={`${details.gasCompensation} ${details.gasCompensationAsset}`}
              />
              {details.ethValueSent > 0 && (
                <PreviewRow
                  label="Total ETH Sent"
                  value={`${formatTokenAmount(details.ethValueSent)} ETH`}
                />
              )}
            </div>

            {details.requiresApproval && (
              <div className="flex items-start gap-2.5 rounded-xl bg-muted/40 p-3 text-xs text-muted-foreground">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-foreground/70" />
                <span>
                  Your wallet may ask you to approve up to{" "}
                  <span className="font-semibold text-foreground">
                    {formatTokenAmount(details.approvalAmount)} {details.approvalSymbol}
                  </span>{" "}
                  before opening the trove.
                </span>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2 overflow-hidden rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="min-w-0 flex-1 max-h-24 overflow-y-auto break-words [overflow-wrap:anywhere]">
                  {error}
                </span>
              </div>
            )}

            <div className="flex gap-3 pt-1">
              <Button
                type="button"
                variant="outline"
                className="flex-1 h-12 rounded-[40px] font-semibold"
                disabled={isSubmitting}
                onClick={onClose}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className="flex-1 h-12 rounded-[40px] bg-primary text-primary-foreground font-bold hover:bg-primary/90"
                disabled={isSubmitting || !isConnected}
                onClick={onConfirm}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Confirming...
                  </>
                ) : !isConnected ? (
                  "Connect Wallet"
                ) : (
                  "Confirm Open Trove"
                )}
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
