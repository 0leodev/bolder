import { describe, it, expect } from "vitest";
import {
  metricNumber,
  removeDigits,
  truncateWithDots,
  currencyString,
  formatDate,
} from "@/utils/format";

describe("format utils", () => {
  describe("metricNumber", () => {
    it("formats numbers below 1K with no decimals", () => {
      expect(metricNumber(0)).toBe("0");
      expect(metricNumber(42)).toBe("42");
      expect(metricNumber(999.4)).toBe("999");
      expect(metricNumber(999.6)).toBe("1000");
    });

    it("formats thousands with K suffix", () => {
      expect(metricNumber(1000)).toBe("1.0K");
      expect(metricNumber(1540)).toBe("1.5K");
      expect(metricNumber(999_949)).toBe("999.9K");
    });

    it("formats millions with M suffix", () => {
      expect(metricNumber(1_000_000)).toBe("1.0M");
      expect(metricNumber(2_350_000)).toBe("2.4M");
    });

    it("formats billions with B suffix", () => {
      expect(metricNumber(1_000_000_000)).toBe("1.0B");
      expect(metricNumber(4_250_000_000)).toBe("4.3B");
    });
  });

  describe("removeDigits", () => {
    it("scales bigint values down and rounds to 2 decimals", () => {
      expect(removeDigits(1_500_000_000_000_000_000n, 18)).toBe(1.5);
      expect(removeDigits(1_236_000_000_000_000_000n, 18)).toBe(1.24);
      expect(removeDigits(0n, 18)).toBe(0);
      expect(removeDigits(42n, 0)).toBe(42);
    });

    it("returns NaN for undefined input", () => {
      expect(removeDigits(undefined, 18)).toBeNaN();
    });
  });

  describe("truncateWithDots", () => {
    it("returns strings of length 10 or less unchanged", () => {
      expect(truncateWithDots("")).toBe("");
      expect(truncateWithDots("1234567890")).toBe("1234567890");
    });

    it("truncates strings longer than 10 characters keeping 5 on each end", () => {
      expect(truncateWithDots("12345678901")).toBe("12345...78901");
      expect(truncateWithDots("0x1234567890abcdef1234567890abcdef12345678")).toBe(
        "0x123...45678"
      );
    });
  });

  describe("currencyString", () => {
    it("formats amounts in en-US with two decimal places", () => {
      expect(currencyString(0)).toBe("0.00");
      expect(currencyString(1234567)).toBe("1,234,567.00");
      expect(currencyString(1234.567)).toBe("1,234.57");
      expect(currencyString(-42.5)).toBe("-42.50");
    });
  });

  describe("formatDate", () => {
    it("formats valid ISO dates as en-US short month, day, and year", () => {
      expect(formatDate("2025-03-15T12:00:00.000Z")).toBe("Mar 15, 2025");
    });

    it('returns "N/A" for invalid date strings', () => {
      expect(formatDate("not-a-date")).toBe("N/A");
      expect(formatDate("")).toBe("N/A");
    });
  });
});
