"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import type { PriceFeeds } from "@/hooks/usePriceFeeds";
import {
  calculateEarnSummary,
  formatApr,
  formatPoolAmount,
  toEtherNumber,
  type StabilityPoolData,
  type StabilityPoolSymbol,
} from "@/lib/earn";
import { currencyString, metricNumber } from "@/utils/format";

interface EarnOverviewProps {
  pools: StabilityPoolData[];
  walletBoldWei: bigint;
  prices: PriceFeeds;
  isConnected: boolean;
  isLoading: boolean;
  onSelectPool: (symbol: StabilityPoolSymbol) => void;
}

const EASE = [0.16, 1, 0.3, 1] as const;

export function EarnOverview({
  pools,
  walletBoldWei,
  prices,
  isConnected,
  isLoading,
  onSelectPool,
}: EarnOverviewProps) {
  const summary = calculateEarnSummary(pools, prices);
  const totalDepositedUsd = summary.totalDepositedBold * (prices.BOLD || 1);
  const walletBold = toEtherNumber(walletBoldWei);

  return (
    <div className="space-y-6">
      <div className="rounded-[25px] bg-custom-dark p-3">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="rounded-2xl border border-white/[0.04] bg-card p-5">
            <p className="text-sm font-medium text-muted-foreground">Total Deposited</p>
            {isLoading && isConnected ? (
              <div className="mt-3 h-8 w-36 rounded-lg bg-muted loading-shimmer" />
            ) : (
              <div className="mt-2 flex items-center gap-2.5">
                <Image src="/logos/BOLD.svg" alt="BOLD" width={26} height={26} className="shrink-0" />
                <span className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
                  {isConnected ? currencyString(summary.totalDepositedBold) : "—"}
                </span>
                {isConnected && (
                  <span className="text-sm font-medium text-muted-foreground">BOLD</span>
                )}
              </div>
            )}
            <p className="mt-1.5 text-sm text-muted-foreground tabular-nums">
              {isConnected ? `≈ $${currencyString(totalDepositedUsd)}` : "Connect wallet to view balance"}
            </p>
          </div>

          <div className="rounded-2xl border border-white/[0.04] bg-card p-5">
            <p className="text-sm font-medium text-muted-foreground">Claimable Rewards</p>
            {isLoading && isConnected ? (
              <div className="mt-3 h-8 w-32 rounded-lg bg-muted loading-shimmer" />
            ) : (
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
                  {isConnected ? `$${currencyString(summary.totalClaimableUsd)}` : "—"}
                </span>
              </div>
            )}
            <p className="mt-1.5 text-sm text-muted-foreground tabular-nums">
              {isConnected
                ? summary.totalClaimableUsd > 0
                  ? `${currencyString(summary.totalYieldBold)} BOLD yield + collateral`
                  : "Accrues from interest & liquidations"
                : "75% of borrower interest goes to pools"}
            </p>
          </div>

          <div className="rounded-2xl border border-white/[0.04] bg-card p-5">
            <p className="text-sm font-medium text-muted-foreground">Available BOLD</p>
            {isLoading && isConnected ? (
              <div className="mt-3 h-8 w-36 rounded-lg bg-muted loading-shimmer" />
            ) : (
              <div className="mt-2 flex items-center gap-2.5">
                <Image src="/logos/BOLD.svg" alt="BOLD" width={26} height={26} className="shrink-0" />
                <span className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
                  {isConnected ? currencyString(walletBold) : "—"}
                </span>
                {isConnected && (
                  <span className="text-sm font-medium text-muted-foreground">BOLD</span>
                )}
              </div>
            )}
            <p className="mt-1.5 text-sm text-muted-foreground">
              {isConnected ? "Ready to deposit into any pool" : "Select a pool to inspect APR"}
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-lg font-semibold text-foreground">Stability Pools</h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {pools.map((pool, index) => {
            const tvlNumber = toEtherNumber(pool.totalBoldDeposits);
            const hasRewards = pool.userYieldGain > 0n || pool.totalCollGain > 0n;
            const poolRewardsUsd =
              toEtherNumber(pool.userYieldGain) * (prices.BOLD || 1) +
              toEtherNumber(pool.totalCollGain) * (prices[pool.symbol] || 0);

            return (
              <motion.button
                key={pool.symbol}
                type="button"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: index * 0.06, ease: EASE }}
                onClick={() => onSelectPool(pool.symbol)}
                className="group rounded-[25px] bg-custom-dark p-3 text-left transition-transform duration-300 ease-out hover:-translate-y-0.5 active:scale-[0.99] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex h-full flex-col justify-between gap-5 rounded-2xl border border-white/[0.04] bg-card p-5 transition-colors duration-300 group-hover:border-white/[0.1] group-hover:bg-navigation">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-custom-dark">
                        <Image
                          src={`/logos/${pool.symbol}.svg`}
                          alt={pool.symbol}
                          width={28}
                          height={28}
                        />
                      </div>
                      <div>
                        <h3 className="text-lg font-bold leading-tight text-foreground">
                          {pool.symbol}
                        </h3>
                        <p className="text-xs font-medium text-muted-foreground">Stability Pool</p>
                      </div>
                    </div>

                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-custom-dark text-muted-foreground transition-all duration-300 group-hover:bg-primary group-hover:text-primary-foreground">
                      <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </div>
                  </div>

                  <div className="flex items-end justify-between rounded-xl bg-custom-dark px-3.5 py-3">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">Est. APR</p>
                      {isLoading ? (
                        <div className="mt-1 h-7 w-20 rounded-md bg-muted loading-shimmer" />
                      ) : (
                        <p className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
                          {formatApr(pool.apr)}
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-medium text-muted-foreground">TVL</p>
                      {isLoading ? (
                        <div className="mt-1 ml-auto h-5 w-16 rounded-md bg-muted loading-shimmer" />
                      ) : (
                        <p className="text-sm font-semibold text-foreground tabular-nums">
                          {metricNumber(tvlNumber)} BOLD
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2.5 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Your Deposit</span>
                      <span className="font-semibold text-foreground tabular-nums">
                        {isConnected ? `${formatPoolAmount(pool.userDeposit, 2)} BOLD` : "—"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Pool Share</span>
                      <span className="font-medium text-foreground tabular-nums">
                        {isConnected
                          ? pool.share > 0
                            ? `${pool.share < 0.01 ? "<0.01" : pool.share.toFixed(2)}%`
                            : "0%"
                          : "—"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/[0.05]">
                      <span className="text-muted-foreground">Rewards</span>
                      {isConnected && hasRewards ? (
                        <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-foreground tabular-nums">
                          ${currencyString(poolRewardsUsd)} claimable
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-muted-foreground">
                          {isConnected ? "None yet" : "—"}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
