"use client";

import Image from "next/image";
import { ArrowLeft } from "lucide-react";
import { PoolActionPanel } from "@/components/earn/pool-action-panel";
import type { PriceFeeds } from "@/hooks/usePriceFeeds";
import {
  formatApr,
  formatPoolAmount,
  toEtherNumber,
  type EarnAction,
  type EarnClaimMethod,
  type StabilityPoolData,
  type StabilityPoolSymbol,
} from "@/lib/earn";
import { currencyString } from "@/utils/format";

interface EarnPoolViewProps {
  pool: StabilityPoolData;
  walletBoldWei: bigint;
  prices: PriceFeeds;
  isConnected: boolean;
  isUnsupportedNetwork: boolean;
  isLoading: boolean;
  isBusy: boolean;
  pendingAction: EarnAction | null;
  onBack: () => void;
  onDeposit: (symbol: StabilityPoolSymbol, amountWei: bigint, doClaim: boolean) => Promise<boolean>;
  onWithdraw: (symbol: StabilityPoolSymbol, amountWei: bigint, doClaim: boolean) => Promise<boolean>;
  onClaim: (symbol: StabilityPoolSymbol, method: EarnClaimMethod) => Promise<boolean>;
}

function PositionStat({
  label,
  value,
  sub,
  isLoading,
}: {
  label: string;
  value: string;
  sub: string;
  isLoading: boolean;
}) {
  return (
    <div className="p-5">
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      {isLoading ? (
        <div className="loading-shimmer mt-2 h-7 w-32 rounded-lg bg-white/5" />
      ) : (
        <>
          <p className="mt-1.5 text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            {value}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
        </>
      )}
    </div>
  );
}

export function EarnPoolView({
  pool,
  walletBoldWei,
  prices,
  isConnected,
  isUnsupportedNetwork,
  isLoading,
  isBusy,
  pendingAction,
  onBack,
  onDeposit,
  onWithdraw,
  onClaim,
}: EarnPoolViewProps) {
  const collateralPrice = prices[pool.symbol];
  const safeCollateralPrice = Number.isFinite(collateralPrice) ? collateralPrice : 0;
  const depositUsd = toEtherNumber(pool.userDeposit);
  const boldRewardsUsd = toEtherNumber(pool.userYieldGain);
  const collRewardsUsd = toEtherNumber(pool.totalCollGain) * safeCollateralPrice;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-7">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
        >
          <ArrowLeft className="size-4" />
          Back to Earn
        </button>

        <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/[0.05] bg-card">
              <Image src={`/logos/${pool.symbol}.svg`} alt={pool.symbol} width={34} height={34} priority />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl md:text-4xl">
                {pool.symbol} <span className="text-muted-foreground">Stability Pool</span>
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Earn yield on BOLD from borrower interest and liquidations.
                <span className="block sm:inline">
                  {" "}
                  · Pool TVL {formatPoolAmount(pool.totalBoldDeposits)} BOLD
                </span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="rounded-2xl bg-card px-4 py-2.5 text-center">
              <p className="text-lg font-bold leading-none text-foreground">{formatApr(pool.apr)}</p>
              <p className="mt-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                APR
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mb-4 rounded-[25px] bg-custom-dark p-1.5">
        <div className="grid grid-cols-1 divide-y divide-border/40 rounded-[20px] bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <PositionStat
            label="Your deposit"
            value={`${formatPoolAmount(pool.userDeposit)} BOLD`}
            sub={`$${currencyString(depositUsd)}`}
            isLoading={isLoading}
          />
          <PositionStat
            label="Claimable BOLD"
            value={`${formatPoolAmount(pool.userYieldGain)} BOLD`}
            sub={`$${currencyString(boldRewardsUsd)}`}
            isLoading={isLoading}
          />
          <PositionStat
            label={`Claimable ${pool.symbol}`}
            value={`${formatPoolAmount(pool.totalCollGain)} ${pool.symbol}`}
            sub={`$${currencyString(collRewardsUsd)}`}
            isLoading={isLoading}
          />
        </div>
      </div>

      <PoolActionPanel
        pool={pool}
        boldBalance={walletBoldWei}
        collateralPrice={safeCollateralPrice}
        isConnected={isConnected}
        isUnsupportedNetwork={isUnsupportedNetwork}
        isLoading={isLoading}
        isBusy={isBusy}
        pendingAction={pendingAction}
        onDeposit={(amountWei) => onDeposit(pool.symbol, amountWei, false)}
        onWithdraw={(amountWei) => onWithdraw(pool.symbol, amountWei, false)}
        onClaim={(method) => onClaim(pool.symbol, method)}
      />
    </div>
  );
}
