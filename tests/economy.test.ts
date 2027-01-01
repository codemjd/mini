import { describe, expect, it } from "vitest";
import {
  fromMinorUnits,
  settleMonthlyBudget,
  toMinorUnits,
  validateMonthlyBudget,
} from "../src/engine";

describe("itemized monthly budget", () => {
  const budget = {
    revenueLines: [
      { id: "trade", category: "trade" as const, amountMinorUnits: 500 },
      { id: "tax", category: "taxation" as const, amountMinorUnits: 2000 },
    ],
    expenseLines: [
      { id: "military", category: "military" as const, amountMinorUnits: 700 },
      { id: "administration", category: "administration" as const, amountMinorUnits: 1500 },
    ],
  };

  it("totals itemized lines in integer minor units with stable ordering", () => {
    const result = settleMonthlyBudget(10000, budget);
    expect(result).toMatchObject({
      openingTreasuryMinorUnits: 10000,
      revenueMinorUnits: 2500,
      expenseMinorUnits: 2200,
      netMinorUnits: 300,
      closingTreasuryMinorUnits: 10300,
    });
    expect(result.revenueLines.map((line) => line.id)).toEqual(["tax", "trade"]);
    expect(result.expenseLines.map((line) => line.id)).toEqual(["administration", "military"]);
  });

  it("supports deficits and preserves negative treasury when inputs require it", () => {
    const result = settleMonthlyBudget(1000, {
      revenueLines: [{ id: "tax", category: "taxation", amountMinorUnits: 100 }],
      expenseLines: [{ id: "military", category: "military", amountMinorUnits: 1400 }],
    });
    expect(result.netMinorUnits).toBe(-1300);
    expect(result.closingTreasuryMinorUnits).toBe(-300);
  });

  it("rejects duplicate IDs across revenue and expense lines", () => {
    const invalid = {
      revenueLines: [{ id: "shared", category: "taxation" as const, amountMinorUnits: 100 }],
      expenseLines: [{ id: "shared", category: "military" as const, amountMinorUnits: 20 }],
    };
    expect(validateMonthlyBudget(invalid)).toContain("duplicate budget line id: shared");
    expect(() => settleMonthlyBudget(0, invalid)).toThrow(/duplicate budget line id/);
  });

  it("rejects fractional, negative and unsafe line amounts", () => {
    expect(() => settleMonthlyBudget(0, {
      revenueLines: [{ id: "bad", category: "taxation", amountMinorUnits: 1.5 }],
      expenseLines: [],
    })).toThrow(/non-negative safe integer/);
    expect(() => settleMonthlyBudget(0, {
      revenueLines: [{ id: "bad", category: "taxation", amountMinorUnits: -1 }],
      expenseLines: [],
    })).toThrow(/non-negative safe integer/);
    expect(() => settleMonthlyBudget(0, {
      revenueLines: [{ id: "bad", category: "taxation", amountMinorUnits: Number.MAX_SAFE_INTEGER + 1 }],
      expenseLines: [],
    })).toThrow(/non-negative safe integer/);
  });

  it("guards treasury and aggregate overflow", () => {
    expect(() => settleMonthlyBudget(Number.MAX_SAFE_INTEGER, {
      revenueLines: [{ id: "one", category: "other", amountMinorUnits: 1 }],
      expenseLines: [],
    })).toThrow(/safe integer range/);
  });

  it("converts major/minor currency units without rounding away fractions", () => {
    expect(toMinorUnits(12.34)).toBe(1234);
    expect(fromMinorUnits(1234)).toBe(12.34);
    expect(() => toMinorUnits(1.001)).toThrow(/two decimal places/);
  });
});
