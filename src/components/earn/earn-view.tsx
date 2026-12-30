"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { EarnOverview } from "@/components/earn/earn-overview";
import { EarnPoolView } from "@/components/earn/earn-pool-view";
import { usePriceFeeds } from "@/hooks/usePriceFeeds";
import { useStabilityPoolActions } from "@/hooks/useStabilityPoolActions";
import { useStabilityPools } from "@/hooks/useStabilityPools";
import { isStabilityPoolSymbol, type StabilityPoolSymbol } from "@/lib/earn";

const EASE = [0.16, 1, 0.3, 1] as const;

export function EarnView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const prices = usePriceFeeds();
  const {
    pools,
    walletBoldWei,
    isLoading,
    isError,
    isConnected,
    isUnsupportedNetwork,
    refetch,
  } = useStabilityPools();
  const { deposit, withdraw, claim, isBusy, pendingAction } = useStabilityPoolActions();

  const poolParam = searchParams.get("pool");
  const selectedSymbol: StabilityPoolSymbol | null = isStabilityPoolSymbol(poolParam)
    ? poolParam
    : null;
  const selectedPool = selectedSymbol
    ? pools.find((pool) => pool.symbol === selectedSymbol) ?? null
    : null;

  const handleSelectPool = (symbol: StabilityPoolSymbol) => {
    router.push(`/earn?pool=${symbol}`, { scroll: false });
  };

  const handleBack = () => {
    router.push("/earn", { scroll: false });
  };

  return (
    <div className="space-y-4">
      {isUnsupportedNetwork && (
        <div className="rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-foreground">
          Switch to Ethereum Mainnet, Sepolia, or Hardhat to manage Stability Pool positions.
        </div>
      )}

      {isError && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-card px-4 py-3 text-sm">
          <span className="text-muted-foreground">Unable to load live Stability Pool data.</span>
          <button
            type="button"
            onClick={() => void refetch()}
            className="font-semibold text-foreground hover:underline cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      <AnimatePresence mode="wait">
        {selectedPool ? (
          <motion.div
            key={`pool-${selectedPool.symbol}`}
            initial={{ opacity: 0, y: 32 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.35, ease: EASE }}
          >
            <EarnPoolView
              pool={selectedPool}
              walletBoldWei={walletBoldWei}
              prices={prices}
              isConnected={isConnected}
              isUnsupportedNetwork={isUnsupportedNetwork}
              isLoading={isLoading}
              isBusy={isBusy}
              pendingAction={pendingAction}
              onBack={handleBack}
              onDeposit={deposit}
              onWithdraw={withdraw}
              onClaim={claim}
            />
          </motion.div>
        ) : (
          <motion.div
            key="overview"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25, ease: EASE }}
          >
            <motion.h1
              initial={{ opacity: 0, y: -40 }}
              animate={{ opacity: 0.1, y: 0 }}
              transition={{ duration: 0.4, ease: EASE }}
              className="text-4xl font-bold text-start text-foreground mb-7"
            >
              Earn
            </motion.h1>
            <EarnOverview
              pools={pools}
              walletBoldWei={walletBoldWei}
              prices={prices}
              isConnected={isConnected}
              isLoading={isLoading}
              onSelectPool={handleSelectPool}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
