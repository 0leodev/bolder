import { describe, it, expect } from "vitest";
import {
  formatFlooredAmount,
  getAdjustPreview,
  getMaxAdjustAmount,
  validateAdjustInput,
} from "@/lib/trove-adjust";
import { MIN_BORROW_AMOUNT } from "@/lib/constants";
import type { PriceFeeds } from "@/hooks/usePriceFeeds";
import type { CollateralType } from "@/types/borrow";

const WETH: CollateralType = { symbol: "WETH", ltvMax: 90.91, icon: "/logos/WETH.svg" };
const wstETH: CollateralType = { symbol: "wstETH", ltvMax: 83.33, icon: "/logos/wstETH.svg" };

const prices: PriceFeeds = {
  ETH: 3000,
  WETH: 3000,
  wstETH: 3500,
  rETH: 3300,
  BOLD: 1,
  sBOLD: 1.05,
};

describe("trove-adjust", () => {
  describe("formatFlooredAmount", () => {
    it("floors values instead of rounding up past wallet balance", () => {
      expect(formatFlooredAmount(1.23456789, 6)).toBe("1.234567");
      expect(formatFlooredAmount(2500.999, 2)).toBe("2500.99");
      expect(formatFlooredAmount(0, 6)).toBe("0");
      expect(formatFlooredAmount(-1, 6)).toBe("0");
    });

    it("strips trailing zeroes", () => {
      expect(formatFlooredAmount(1.5, 6)).toBe("1.5");
      expect(formatFlooredAmount(100.0, 2)).toBe("100");
    });
  });

  describe("getAdjustPreview", () => {
    it("computes new collateral, debt, LTV, and liquidation price for addColl", () => {
      const preview = getAdjustPreview({
        action: "addColl",
        amount: 1,
        currentColl: 2,
        currentDebt: 3000,
        collType: WETH,
        prices,
      });

      expect(preview.newColl).toBe(3);
      expect(preview.newDebt).toBe(3000);
      expect(preview.newLtv).toBe(33.33);
      expect(preview.newLiquidationPrice).toBeCloseTo(3000 / (3 * 0.9091), 5);
    });

    it("clamps newColl and newDebt at 0 for withdrawals/repayments exceeding current position", () => {
      const withdrawPreview = getAdjustPreview({
        action: "withdrawColl",
        amount: 5,
        currentColl: 2,
        currentDebt: 3000,
        collType: WETH,
        prices,
      });
      expect(withdrawPreview.newColl).toBe(0);
      expect(withdrawPreview.newLiquidationPrice).toBe(0);

      const repayPreview = getAdjustPreview({
        action: "repayBold",
        amount: 5000,
        currentColl: 2,
        currentDebt: 3000,
        collType: WETH,
        prices,
      });
      expect(repayPreview.newDebt).toBe(0);
      expect(repayPreview.newLtv).toBe(0);
    });

    it("computes updated debt and LTV for withdrawBold", () => {
      const preview = getAdjustPreview({
        action: "withdrawBold",
        amount: 1500,
        currentColl: 2,
        currentDebt: 3000,
        collType: WETH,
        prices,
      });

      expect(preview.newColl).toBe(2);
      expect(preview.newDebt).toBe(4500);
      expect(preview.newLtv).toBe(75);
    });
  });

  describe("getMaxAdjustAmount", () => {
    it("returns wallet balance for addColl", () => {
      expect(
        getMaxAdjustAmount({
          action: "addColl",
          currentColl: 2,
          currentDebt: 3000,
          walletBalance: 4.5,
          collType: WETH,
          currentPrice: 3000,
        })
      ).toBe(4.5);
    });

    it("returns safe max withdrawable collateral respecting max LTV", () => {
      const minColl = 3000 / (3000 * 0.9091);
      const expected = (2 - minColl) * 0.99;
      expect(
        getMaxAdjustAmount({
          action: "withdrawColl",
          currentColl: 2,
          currentDebt: 3000,
          walletBalance: 0,
          collType: WETH,
          currentPrice: 3000,
        })
      ).toBeCloseTo(expected, 6);
    });

    it("returns 0 for withdrawColl or withdrawBold when currentPrice is 0 and debt > 0", () => {
      expect(
        getMaxAdjustAmount({
          action: "withdrawColl",
          currentColl: 2,
          currentDebt: 3000,
          walletBalance: 0,
          collType: WETH,
          currentPrice: 0,
        })
      ).toBe(0);

      expect(
        getMaxAdjustAmount({
          action: "withdrawBold",
          currentColl: 2,
          currentDebt: 3000,
          walletBalance: 0,
          collType: WETH,
          currentPrice: 0,
        })
      ).toBe(0);
    });

    it("returns safe max additional BOLD borrowable respecting max LTV", () => {
      const maxDebt = 2 * 3500 * 0.8333;
      const expected = (maxDebt - 3000) * 0.99;
      expect(
        getMaxAdjustAmount({
          action: "withdrawBold",
          currentColl: 2,
          currentDebt: 3000,
          walletBalance: 0,
          collType: wstETH,
          currentPrice: 3500,
        })
      ).toBeCloseTo(expected, 6);
    });

    it("caps repayBold at the smaller of wallet balance and debt above MIN_BORROW_AMOUNT", () => {
      expect(
        getMaxAdjustAmount({
          action: "repayBold",
          currentColl: 2,
          currentDebt: 3500,
          walletBalance: 5000,
          collType: WETH,
          currentPrice: 3000,
        })
      ).toBe(3500 - MIN_BORROW_AMOUNT);

      expect(
        getMaxAdjustAmount({
          action: "repayBold",
          currentColl: 2,
          currentDebt: 3500,
          walletBalance: 800,
          collType: WETH,
          currentPrice: 3000,
        })
      ).toBe(800);
    });
  });

  describe("validateAdjustInput", () => {
    it("rejects empty, zero, and invalid numbers", () => {
      for (const value of ["", "0", "-2", "abc"]) {
        expect(
          validateAdjustInput({
            action: "addColl",
            amountStr: value,
            currentColl: 2,
            currentDebt: 3000,
            walletBalance: 5,
            collType: WETH,
            prices,
          })
        ).toBe("Enter a valid amount");
      }
    });

    it("validates addColl against wallet balance", () => {
      expect(
        validateAdjustInput({
          action: "addColl",
          amountStr: "2",
          currentColl: 2,
          currentDebt: 3000,
          walletBalance: 2,
          collType: WETH,
          prices,
        })
      ).toBeNull();

      expect(
        validateAdjustInput({
          action: "addColl",
          amountStr: "2.1",
          currentColl: 2,
          currentDebt: 3000,
          walletBalance: 2,
          collType: WETH,
          prices,
        })
      ).toBe("Insufficient WETH balance");
    });

    it("validates withdrawColl against remaining collateral and max LTV", () => {
      expect(
        validateAdjustInput({
          action: "withdrawColl",
          amountStr: "2",
          currentColl: 2,
          currentDebt: 3000,
          walletBalance: 0,
          collType: WETH,
          prices,
        })
      ).toBe("Must leave some collateral");

      expect(
        validateAdjustInput({
          action: "withdrawColl",
          amountStr: "1.5",
          currentColl: 2,
          currentDebt: 3000,
          walletBalance: 0,
          collType: WETH,
          prices,
        })
      ).toBe("Exceeds maximum LTV (90.91%)");

      expect(
        validateAdjustInput({
          action: "withdrawColl",
          amountStr: "0.5",
          currentColl: 2,
          currentDebt: 3000,
          walletBalance: 0,
          collType: WETH,
          prices,
        })
      ).toBeNull();
    });

    it("validates withdrawBold against max LTV", () => {
      expect(
        validateAdjustInput({
          action: "withdrawBold",
          amountStr: "1000",
          currentColl: 2,
          currentDebt: 3000,
          walletBalance: 0,
          collType: WETH,
          prices,
        })
      ).toBeNull();

      expect(
        validateAdjustInput({
          action: "withdrawBold",
          amountStr: "3000",
          currentColl: 2,
          currentDebt: 3000,
          walletBalance: 0,
          collType: WETH,
          prices,
        })
      ).toBe("Exceeds maximum LTV (90.91%)");
    });

    it("validates repayBold against wallet balance and MIN_BORROW_AMOUNT", () => {
      expect(
        validateAdjustInput({
          action: "repayBold",
          amountStr: "1000",
          currentColl: 2,
          currentDebt: 3500,
          walletBalance: 500,
          collType: WETH,
          prices,
        })
      ).toBe("Insufficient BOLD balance");

      expect(
        validateAdjustInput({
          action: "repayBold",
          amountStr: "2000",
          currentColl: 2,
          currentDebt: 3500,
          walletBalance: 5000,
          collType: WETH,
          prices,
        })
      ).toBe(`Minimum remaining debt is ${MIN_BORROW_AMOUNT} BOLD (close trove instead)`);

      expect(
        validateAdjustInput({
          action: "repayBold",
          amountStr: "1500",
          currentColl: 2,
          currentDebt: 3500,
          walletBalance: 5000,
          collType: WETH,
          prices,
        })
      ).toBeNull();
    });
  });
});
