"use client"

import { useState } from "react"
import { useAccount } from "wagmi"
import useBorrowState from "@/hooks/useBorrowState"
import useHandleBorrow from "@/hooks/useHandleBorrow"
import BorrowCalculations from "@/lib/borrow-calculations"
import { formatBorrowError, getBorrowPreviewDetails } from "@/lib/borrow-preview"
import { InputField } from "@/components/inputField"
import { Button } from "@/components/ui/button"
import { CollateralSelector } from "@/components/borrow/collateralSelector"
import { metricNumber, currencyString } from "@/utils/format"
import { InterestRateSlider } from "@/components/borrow/interestRateSlider"
import { StatsDisplay } from "@/components/borrow/statsDisplay"
import { BorrowPreviewCard } from "@/components/borrow/borrow-preview-card"
import { AlertCircle } from "lucide-react"
import Image from "next/image";

const wETHintoETH = (collSymbol: string) => collSymbol === "WETH" ? "ETH" : collSymbol;

const boldOptions = [
  { percent: 0.2, emoji: '🟢' },
  { percent: 0.4, emoji: '🟡' },
  { percent: 0.6, emoji: '🔴' },
];

export default function BorrowCard() {
  const { isConnected } = useAccount()
  const { state, errors, balances, prices, avgInterest, actions } = useBorrowState()
  const handleBorrow = useHandleBorrow(actions.validateInputs, state, avgInterest)
  const [isPreviewOpen, setIsPreviewOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const getFieldError = (field: string) => {
    return errors.find((error) => error.field === field)?.message
  }  

  const interestCost = BorrowCalculations.calculateInterestCost(
    parseFloat(state.borrowAmount) || 0,
    state.interestRate,
  )

  const previewDetails = getBorrowPreviewDetails(state, avgInterest)

  const handleOpenPreview = () => {
    if (!actions.validateInputs()) return
    setSubmitError(null)
    setIsPreviewOpen(true)
  }

  const handleClosePreview = () => {
    if (isSubmitting) return
    setSubmitError(null)
    setIsPreviewOpen(false)
  }

  const handleConfirmBorrow = async () => {
    setSubmitError(null)
    setIsSubmitting(true)
    try {
      await handleBorrow()
      setIsPreviewOpen(false)
    } catch (error) {
      setSubmitError(formatBorrowError(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="max-w-lg mx-auto">
      <div className="space-y-6">

{/*----------------------------- COLLATERAL BOX ------------------------*/}   
      <div className="bg-custom-dark p-3 space-y-3 rounded-[25px]">     
        <div className="bg-card rounded-2xl p-4 hover:bg-navigation duration-300" data-box="COLLATERAL BOX">
          <span className="text-lg font-medium text-muted-foreground text-white/70">Collateral</span>

          <div className="mt-3 flex gap-2">
            <div className="flex-1">   
            <InputField
              value={state.collateralAmount}
              onChange={actions.updateCollateralAmount}
              placeholder="0.00"
              error={getFieldError("collateral")}
            />
            </div> 
            <CollateralSelector
              selectedCollateral={state.selectedCollateral}
              onSelect={actions.updateSelectedCollateral}
            />
          </div>

          <div className="flex justify-between gap-3 items-center mt-5">
              <span className="text-sm text-muted-foreground font-medium">
                ${currencyString(prices[state.selectedCollateral.symbol] * Number(state.collateralAmount))}
              </span>
            <div className="flex justify-end gap-3 items-center">
              <span className="text-sm text-muted-foreground font-medium">
                {(balances[state.selectedCollateral.symbol]).toFixed(3)}
                {" "}
                {wETHintoETH(state.selectedCollateral.symbol)}
              </span>
              <Button
                onClick={actions.updateMaxCollateral}
                className="bg-muted px-2 text-muted-foreground text-sm h-6 font-bold"
                variant="ghost"
              >
                MAX
              </Button>
            </div>
          </div>
        </div>      

{/*----------------------------- BORROW BOX ------------------------*/}  
        <div className="bg-card rounded-2xl p-4 hover:bg-navigation duration-300" data-box="BORROW BOX">
          <span className="text-lg font-medium text-muted-foreground text-white/70">Borrow</span>

          <div className="mt-2 flex gap-1">
            {boldOptions.map(({ percent, emoji }) => {
              const amount = state.maxBorrowAmount * percent;
              return amount > 2000 ? (
                <Button
                  key={percent}
                  onClick={() => actions.updateBorrowAmount(amount.toFixed(0))}
                  variant="outline"
                  size="sm"
                  className="px-2 h-6 font-bolde"
                >
                  {emoji} {metricNumber(amount)}
                </Button>
              ) : null;
            })}
          </div>

          <div className="mt-1 flex gap-2">
            <div className="flex-1">
              <InputField
                value={state.borrowAmount}
                onChange={actions.updateBorrowAmount}
                placeholder="Min 2000"
                error={getFieldError("borrow")}
              />
            </div>

            <div className="h-12 flex items-center justify-center gap-2 bg-navigation rounded-[40px] px-5">
              <Image src="/logos/BOLD.svg" alt="BOLD" width={24} height={24} />
              <span className="font-bold text-lg">BOLD</span>
            </div>
          </div>
        
          <div className="flex justify-between gap-3 items-center mt-5">
              <span className="text-sm text-muted-foreground font-medium">
                ${currencyString(Number(state.borrowAmount))}
              </span>
            <div className="flex justify-end gap-3 items-center">
              <span className="text-sm text-muted-foreground font-medium">
                {metricNumber(state.maxBorrowAmount * 0.9)} BOLD
              </span>
              <Button
                onClick={actions.updateMaxBorrowAmount}
                className="bg-muted px-2 text-muted-foreground text-sm h-6 font-bold"
                variant="ghost"
              >
                MAX
              </Button>
            </div>
          </div>

      </div> 

            {/* INTEREST RATE SLIDER */}
            <div className="bg-card rounded-2xl p-4 hover:bg-navigation duration-300">
              <InterestRateSlider value={state.interestRate} onChange={actions.updateInterestRate} collType={state.selectedCollateral.symbol} />
            </div>

        </div>

        {parseFloat(state.collateralAmount) > 0 && parseFloat(state.borrowAmount) > 0 && (
          <>
            {/* STATS DISPLAY */}
            <StatsDisplay
              collateralType={state.selectedCollateral}
              currentLTV={state.currentLTV}
              maxLTV={state.selectedCollateral.ltvMax}
              liquidationPrice={state.liquidationPrice}
              interestCost={interestCost}
            />
            {/* ERRORS */}
            {errors.length > 0 && ( 
              <div className="bg-destructive/5 border border-destructive/20 rounded-xl p-3">
                <div className="flex items-center gap-2 text-destructive text-sm">
                  <AlertCircle className="h-3 w-3" />
                  <span>Please fix errors</span>
                </div>
                <div className="mt-1 space-y-1">
                  {errors.map((error, index) => (
                    <div key={index} className="text-sm text-destructive/80 ml-5">
                      {error.message}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* SUBMIT TX */}
            <div className="bg-custom-dark p-3 rounded-[40px]"> 
              <Button
                onClick={handleOpenPreview}
                className="w-full h-15 text-2xl font-bold bg-primary/60 text-primary-foreground hover:bg-primary/90 rounded-[40px]"
              >
                Borrow BOLD
              </Button>
            </div>
          </>
        )}

      </div>

      <BorrowPreviewCard
        isOpen={isPreviewOpen}
        details={previewDetails}
        collateralPrice={prices[state.selectedCollateral.symbol]}
        isConnected={isConnected}
        isSubmitting={isSubmitting}
        error={submitError}
        onClose={handleClosePreview}
        onConfirm={handleConfirmBorrow}
      />
    </main>
  )
}


