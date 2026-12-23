import { describe, it, expect } from "vitest";
import BorrowCalculations from "@/lib/borrow-calculations";
import { MIN_BORROW_AMOUNT } from "@/lib/constants";
import type { PriceFeeds } from "@/hooks/usePriceFeeds";
import type { CollateralType } from "@/types/borrow";

const ETH: CollateralType = { symbol: "ETH", ltvMax: 90.91, icon: "/logos/ETH.svg" };
const wstETH: CollateralType = { symbol: "wstETH", ltvMax: 83.33, icon: "/logos/wstETH.svg" };

const prices: PriceFeeds = {
  ETH: 3000,
  WETH: 3000,
  wstETH: 3500,
  rETH: 3300,
  BOLD: 1,
  sBOLD: 1.05,
};

describe("BorrowCalculations", () => {
  describe("calculateMaxBorrowAmount", () => {
    it("calculates max borrow using the collateral price and ltvMax", () => {
      expect(BorrowCalculations.calculateMaxBorrowAmount(2, ETH, prices)).toBeCloseTo(5454.6, 5);
      expect(BorrowCalculations.calculateMaxBorrowAmount(2, wstETH, prices)).toBeCloseTo(5833.1, 5);
    });

    it("returns 0 when collateral is 0", () => {
      expect(BorrowCalculations.calculateMaxBorrowAmount(0, ETH, prices)).toBe(0);
    });

    it("returns 0 when collateral price is 0", () => {
      expect(BorrowCalculations.calculateMaxBorrowAmount(2, ETH, { ...prices, ETH: 0 })).toBe(0);
    });
  });

  describe("calculateCurrentLTV", () => {
    it("returns 0 when collateral is 0", () => {
      expect(BorrowCalculations.calculateCurrentLTV(2000, 0, ETH, prices)).toBe(0);
    });

    it("returns 0 when borrow is 0 with positive collateral", () => {
      expect(BorrowCalculations.calculateCurrentLTV(0, 2, ETH, prices)).toBe(0);
    });

    it("calculates LTV rounded to 2 decimal places", () => {
      expect(BorrowCalculations.calculateCurrentLTV(2000, 2, ETH, prices)).toBe(33.33);
      expect(BorrowCalculations.calculateCurrentLTV(2500, 1, wstETH, prices)).toBe(71.43);
    });
  });

  describe("calculateLiquidationPrice", () => {
    it("returns 0 when collateral is 0", () => {
      expect(BorrowCalculations.calculateLiquidationPrice(2000, 0, ETH)).toBe(0);
    });

    it("returns 0 when borrow is 0 with positive collateral", () => {
      expect(BorrowCalculations.calculateLiquidationPrice(0, 2, ETH)).toBe(0);
    });

    it("calculates liquidation price from borrow, collateral, and ltvMax", () => {
      const expected = 2000 / (2 * 90.91 * 0.01);
      expect(BorrowCalculations.calculateLiquidationPrice(2000, 2, ETH)).toBeCloseTo(expected, 5);
    });
  });

  describe("calculateInterestCost", () => {
    it("returns 0 when borrow or rate is 0", () => {
      expect(BorrowCalculations.calculateInterestCost(0, 5)).toBe(0);
      expect(BorrowCalculations.calculateInterestCost(2000, 0)).toBe(0);
    });

    it("calculates annual interest rounded to the nearest integer", () => {
      expect(BorrowCalculations.calculateInterestCost(2000, 5)).toBe(100);
      expect(BorrowCalculations.calculateInterestCost(2000, 5.12)).toBe(102);
      expect(BorrowCalculations.calculateInterestCost(2000, 5.18)).toBe(104);
    });
  });

  describe("validateBorrowInputs", () => {
    it("returns no errors for valid inputs at boundaries", () => {
      expect(
        BorrowCalculations.validateBorrowInputs("2", String(MIN_BORROW_AMOUNT), ETH, 2, prices)
      ).toEqual([]);

      const maxBorrow = BorrowCalculations.calculateMaxBorrowAmount(2, ETH, prices);
      expect(
        BorrowCalculations.validateBorrowInputs("2", String(maxBorrow), ETH, 5, prices)
      ).toEqual([]);
    });

    it("flags invalid collateral amounts", () => {
      for (const value of ["0", "-1", "3"]) {
        const errors = BorrowCalculations.validateBorrowInputs(value, "2000", ETH, 2, prices);
        expect(errors).toEqual([{ field: "collateral", message: "Enter a valid amount" }]);
      }
    });

    it("flags both collateral and minimum borrow errors when collateral is non-numeric", () => {
      for (const value of ["", "abc"]) {
        const errors = BorrowCalculations.validateBorrowInputs(value, "2000", ETH, 5, prices);
        expect(errors).toEqual([
          { field: "collateral", message: "Enter a valid amount" },
          { field: "borrow", message: `Minimum is ${MIN_BORROW_AMOUNT} BOLD` },
        ]);
      }
    });

    it("flags borrow amount below minimum", () => {
      const errors = BorrowCalculations.validateBorrowInputs("2", "1999", ETH, 5, prices);
      expect(errors).toEqual([
        { field: "borrow", message: `Minimum is ${MIN_BORROW_AMOUNT} BOLD` },
      ]);
    });

    it("returns no errors when borrow is non-numeric and collateral is valid (current behavior)", () => {
      expect(BorrowCalculations.validateBorrowInputs("2", "", ETH, 5, prices)).toEqual([]);
      expect(BorrowCalculations.validateBorrowInputs("2", "abc", ETH, 5, prices)).toEqual([]);
    });

    it("flags borrow amount above maximum", () => {
      const maxBorrow = BorrowCalculations.calculateMaxBorrowAmount(2, ETH, prices);
      const errors = BorrowCalculations.validateBorrowInputs(
        "2",
        String(maxBorrow + 1),
        ETH,
        5,
        prices
      );
      expect(errors).toEqual([
        { field: "borrow", message: `Maximum is ${maxBorrow.toFixed(0)} BOLD` },
      ]);
    });

    it("collects collateral and borrow errors together", () => {
      const errors = BorrowCalculations.validateBorrowInputs("5", "100", ETH, 2, prices);
      expect(errors).toEqual([
        { field: "collateral", message: "Enter a valid amount" },
        { field: "borrow", message: `Minimum is ${MIN_BORROW_AMOUNT} BOLD` },
      ]);
    });
  });
});
