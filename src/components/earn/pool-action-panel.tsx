"use client";

import { useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { useConnectModal } from "@rainbow-me/rainbowkit";
import { EarnActionButton } from "@/components/earn/earn-action-button";
import { InputField } from "@/components/inputField";
import { Button } from "@/components/ui/button";
import {
  estimateAnnualRewards,
  formatApr,
  formatPoolAmount,
  getClaimMethod,
  toEtherNumber,
  validateEarnAmount,
  type EarnAction,
  type EarnClaimMethod,
  type StabilityPoolData,
} from "@/lib/earn";
import { formatFlooredAmount } from "@/lib/trove-adjust";
import { currencyString } from "@/utils/format";

interface PoolActionPanelProps {
  pool: StabilityPoolData;
  boldBalance: bigint;
  collateralPrice: number;
  isConnected: boolean;
  isUnsupportedNetwork: boolean;
  isLoading: boolean;
  isBusy: boolean;
  pendingAction: EarnAction | null;
  onDeposit: (amountWei: bigint) => Promise<boolean>;
  onWithdraw: (amountWei: bigint) => Promise<boolean>;
  onClaim: (method: EarnClaimMethod) => Promise<boolean>;
}

const TABS: { id: EarnAction; label: string }[] = [
  { id: "deposit", label: "Deposit" },
  { id: "withdraw", label: "Withdraw" },
  { id: "claim", label: "Claim" },
];

function TokenBadge({ symbol, logo }: { symbol: string; logo: string }) {
  return (
    <div className="flex h-12 shrink-0 items-center gap-2 rounded-[40px] bg-navigation px-4 sm:px-5">
      <Image src={logo} alt={symbol} width={24} height={24} />
      <span className="text-base font-bold sm:text-lg">{symbol}</span>
    </div>
  );
}

function RewardRow({
  logo,
  title,
  subtitle,
  amount,
  usd,
}: {
  logo: string;
  title: string;
  subtitle: string;
  amount: string;
  usd: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-2xl bg-custom-dark p-4">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-card">
          <Image src={logo} alt={title} width={24} height={24} />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-foreground">{title}</p>
          <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
        </div>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-sm font-semibold text-foreground">{amount}</p>
        <p className="text-xs text-muted-foreground">{usd}</p>
      </div>
    </div>
  );
}

function formatUsd(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `$${currencyString(safe)}`;
}

export function PoolActionPanel({
  pool,
  boldBalance,
  collateralPrice,
  isConnected,
  isUnsupportedNetwork,
  isLoading,
  isBusy,
  pendingAction,
  onDeposit,
  onWithdraw,
  onClaim,
}: PoolActionPanelProps) {
  const [tab, setTab] = useState<EarnAction>("deposit");
  const [depositAmount, setDepositAmount] = useState("");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const { openConnectModal } = useConnectModal();

  const handleTabChange = (nextTab: EarnAction) => {
    if (isBusy || nextTab === tab) return;
    setTab(nextTab);
  };

  // Deposit
  const depositValidation = depositAmount.trim()
    ? validateEarnAmount("deposit", depositAmount, boldBalance)
    : { error: null, amountWei: 0n };
  const depositBusy = pendingAction === "deposit";
  const canDeposit =
    isConnected &&
    !isUnsupportedNetwork &&
    !isLoading &&
    !isBusy &&
    depositValidation.amountWei > 0n &&
    depositValidation.error === null;
  const depositUsd = formatUsd(toEtherNumber(depositValidation.amountWei));
  const depositEstimate =
    depositValidation.amountWei > 0n
      ? estimateAnnualRewards(depositValidation.amountWei, pool.apr)
      : null;

  const handleDeposit = async () => {
    if (!isConnected) {
      openConnectModal?.();
      return;
    }
    if (!canDeposit) return;
    const ok = await onDeposit(depositValidation.amountWei);
    if (ok) {
      setDepositAmount("");
    }
  };

  const handleMaxDeposit = () => {
    if (boldBalance <= 0n) return;
    setDepositAmount(formatFlooredAmount(toEtherNumber(boldBalance), 6));
  };

  // Withdraw
  const withdrawValidation = withdrawAmount.trim()
    ? validateEarnAmount("withdraw", withdrawAmount, pool.userDeposit)
    : { error: null, amountWei: 0n };
  const withdrawBusy = pendingAction === "withdraw";
  const canWithdraw =
    isConnected &&
    !isUnsupportedNetwork &&
    !isLoading &&
    !isBusy &&
    withdrawValidation.amountWei > 0n &&
    withdrawValidation.error === null;
  const remainingDeposit =
    withdrawValidation.amountWei > 0n && withdrawValidation.amountWei <= pool.userDeposit
      ? pool.userDeposit - withdrawValidation.amountWei
      : pool.userDeposit;

  const handleWithdraw = async () => {
    if (!isConnected) {
      openConnectModal?.();
      return;
    }
    if (!canWithdraw) return;
    const ok = await onWithdraw(withdrawValidation.amountWei);
    if (ok) {
      setWithdrawAmount("");
    }
  };

  const handleMaxWithdraw = () => {
    if (pool.userDeposit <= 0n) return;
    setWithdrawAmount(formatFlooredAmount(toEtherNumber(pool.userDeposit), 6));
  };

  // Claim
  const safePrice = Number.isFinite(collateralPrice) ? collateralPrice : 0;
  const boldRewardsUsd = toEtherNumber(pool.userYieldGain);
  const collRewardsUsd = toEtherNumber(pool.totalCollGain) * safePrice;
  const totalClaimUsd = boldRewardsUsd + collRewardsUsd;
  const hasRewards = pool.userYieldGain > 0n || pool.totalCollGain > 0n;
  const claimMethod = getClaimMethod(pool.userDeposit, pool.userYieldGain, pool.totalCollGain);
  const claimBusy = pendingAction === "claim";
  const canClaim =
    isConnected && !isUnsupportedNetwork && !isLoading && !isBusy && claimMethod !== null;

  const handleClaim = async () => {
    if (!isConnected) {
      openConnectModal?.();
      return;
    }
    if (!canClaim || !claimMethod) return;
    await onClaim(claimMethod);
  };

  return (
    <div>
      <div
        role="tablist"
        aria-label="Stability pool actions"
        className="mb-3 grid grid-cols-3 gap-1 rounded-full border border-white/[0.05] bg-custom-dark p-1"
      >
        {TABS.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`earn-tab-${item.id}`}
              aria-selected={active}
              aria-controls={`earn-panel-${item.id}`}
              disabled={isBusy}
              onClick={() => handleTabChange(item.id)}
              className={`rounded-full px-3 py-2.5 text-sm font-medium transition-all duration-300 ease-out cursor-pointer disabled:pointer-events-none ${
                active
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="rounded-[25px] bg-custom-dark p-2">
        <div
          role="tabpanel"
          id={`earn-panel-${tab}`}
          aria-labelledby={`earn-tab-${tab}`}
          className="rounded-[20px] bg-card p-5 sm:p-6"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              {tab === "deposit" && (
                <div>
                  <span className="text-base font-medium text-white/70">Deposit BOLD</span>

                  <div className="mt-3 flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <InputField
                        value={depositAmount}
                        onChange={setDepositAmount}
                        placeholder="0.00"
                        error={depositValidation.error ?? undefined}
                      />
                    </div>
                    <TokenBadge symbol="BOLD" logo="/logos/BOLD.svg" />
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 text-sm">
                    <span className="text-muted-foreground">{depositUsd}</span>
                    <div className="flex items-center gap-3">
                      <span className="text-muted-foreground">
                        Wallet{" "}
                        <span className="font-medium text-foreground/80">
                          {formatPoolAmount(boldBalance)} BOLD
                        </span>
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isLoading || isBusy || boldBalance <= 0n}
                        onClick={handleMaxDeposit}
                        className="h-6 rounded-lg bg-muted px-2 text-xs font-bold text-muted-foreground hover:bg-muted/80 hover:text-foreground cursor-pointer"
                      >
                        MAX
                      </Button>
                    </div>
                  </div>

                  <div className="mt-5 space-y-2 rounded-2xl bg-custom-dark p-4 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-muted-foreground">Pool APR</span>
                      <span className="font-medium text-foreground">{formatApr(pool.apr)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-muted-foreground">Estimated yearly rewards</span>
                      <span className="font-medium text-foreground">
                        {depositEstimate !== null ? `${currencyString(depositEstimate)} BOLD` : "—"}
                      </span>
                    </div>
                  </div>

                  <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                    Deposits start earning immediately and there is no lockup. Pending BOLD yield
                    compounds automatically; claim rewards anytime from the Claim tab.
                  </p>

                  <div className="mt-5">
                    <EarnActionButton
                      onClick={() => void handleDeposit()}
                      label={
                        !isConnected
                          ? "Connect wallet"
                          : isUnsupportedNetwork
                            ? "Unsupported network"
                            : "Deposit BOLD"
                      }
                      loadingLabel="Depositing..."
                      loading={depositBusy}
                      disabled={isConnected && !canDeposit && !depositBusy}
                    />
                  </div>
                </div>
              )}

              {tab === "withdraw" && (
                <div>
                  <span className="text-base font-medium text-white/70">Withdraw BOLD</span>

                  <div className="mt-3 flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <InputField
                        value={withdrawAmount}
                        onChange={setWithdrawAmount}
                        placeholder="0.00"
                        error={withdrawValidation.error ?? undefined}
                      />
                    </div>
                    <TokenBadge symbol="BOLD" logo="/logos/BOLD.svg" />
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 text-sm">
                    <span className="text-muted-foreground">
                      {formatUsd(toEtherNumber(withdrawValidation.amountWei))}
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="text-muted-foreground">
                        Deposited{" "}
                        <span className="font-medium text-foreground/80">
                          {formatPoolAmount(pool.userDeposit)} BOLD
                        </span>
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isLoading || isBusy || pool.userDeposit <= 0n}
                        onClick={handleMaxWithdraw}
                        className="h-6 rounded-lg bg-muted px-2 text-xs font-bold text-muted-foreground hover:bg-muted/80 hover:text-foreground cursor-pointer"
                      >
                        MAX
                      </Button>
                    </div>
                  </div>

                  {pool.userDeposit === 0n && !isLoading && (
                    <p className="mt-3 text-sm text-muted-foreground">
                      You have no BOLD deposited in this pool.
                    </p>
                  )}

                  <div className="mt-5 space-y-2 rounded-2xl bg-custom-dark p-4 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-muted-foreground">Deposited balance</span>
                      <span className="font-medium text-foreground">
                        {formatPoolAmount(pool.userDeposit)} BOLD
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-muted-foreground">Remaining deposit</span>
                      <span className="font-medium text-foreground">
                        {formatPoolAmount(remainingDeposit)} BOLD
                      </span>
                    </div>
                  </div>

                  <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                    Withdraw as much as you like at any time. Unclaimed rewards remain available in
                    the Claim tab.
                  </p>

                  <div className="mt-5">
                    <EarnActionButton
                      onClick={() => void handleWithdraw()}
                      label={
                        !isConnected
                          ? "Connect wallet"
                          : isUnsupportedNetwork
                            ? "Unsupported network"
                            : "Withdraw BOLD"
                      }
                      loadingLabel="Withdrawing..."
                      loading={withdrawBusy}
                      disabled={isConnected && !canWithdraw && !withdrawBusy}
                    />
                  </div>
                </div>
              )}

              {tab === "claim" && (
                <div>
                  <span className="text-base font-medium text-white/70">Claim rewards</span>

                  <div className="mt-3 space-y-3">
                    <RewardRow
                      logo="/logos/BOLD.svg"
                      title="BOLD rewards"
                      subtitle="From borrower interest"
                      amount={`${formatPoolAmount(pool.userYieldGain, 4)} BOLD`}
                      usd={formatUsd(boldRewardsUsd)}
                    />
                    <RewardRow
                      logo={`/logos/${pool.symbol}.svg`}
                      title={`${pool.symbol} rewards`}
                      subtitle="From liquidations"
                      amount={`${formatPoolAmount(pool.totalCollGain, 4)} ${pool.symbol}`}
                      usd={formatUsd(collRewardsUsd)}
                    />
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-3 px-1 text-sm">
                    <span className="text-muted-foreground">Total claimable</span>
                    <span className="font-semibold text-foreground">{formatUsd(totalClaimUsd)}</span>
                  </div>

                  {!hasRewards && !isLoading && (
                    <p className="mt-4 rounded-2xl bg-custom-dark p-4 text-xs leading-relaxed text-muted-foreground">
                      No rewards to claim yet. Rewards accrue as borrowers pay interest and
                      liquidations happen in the {pool.symbol} market.
                    </p>
                  )}

                  <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                    Rewards are sent directly to your wallet when you claim.
                  </p>

                  <div className="mt-5">
                    <EarnActionButton
                      onClick={() => void handleClaim()}
                      label={
                        !isConnected
                          ? "Connect wallet"
                          : isUnsupportedNetwork
                            ? "Unsupported network"
                            : "Claim rewards"
                      }
                      loadingLabel="Claiming..."
                      loading={claimBusy}
                      disabled={isConnected && !canClaim && !claimBusy}
                    />
                  </div>
                </div>
              )}

              {!isConnected && (
                <p className="mt-4 text-center text-sm text-muted-foreground">
                  Connect your wallet to manage this position.
                </p>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
