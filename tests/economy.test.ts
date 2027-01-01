import { describe, expect, it } from "vitest";
import {
  settleMonthlyBudget,
  validateMonthlyBudget,
} from "../src/engine";

describe("itemized monthly budget", () => {
  const budget = {
    revenueLines: [
      { id: "trade", category: "trade" as const, amountUnits: 120 },
      { id: "tax", category: "taxation" as const, amountUnits: 480 },
    ],
    expenseLines: [
      { id: "military", category: "military" as const, amountUnits: 168 },
      { id: "administration", category: "administration" as const, amountUnits: 360 },
    ],
  };

  it("totals itemized lines in integer accounting units with stable ordering", () => {
    const result = settleMonthlyBudget(24000, budget);
    expect(result).toMatchObject({
      openingTreasuryUnits: 24000,
      revenueUnits: 600,
      expenseUnits: 528,
      netUnits: 72,
      closingTreasuryUnits: 24072,
    });
    expect(result.revenueLines.map((line) => line.id)).toEqual(["tax", "trade"]);
    expect(result.expenseLines.map((line) => line.id)).toEqual(["administration", "military"]);
  });

  it("represents pre-decimal sterling directly in pence, without assuming 100 units per pound", () => {
    // In the 1936-era £sd system, £1 = 240 pence; this ledger stores the pence as integers.
    const result = settleMonthlyBudget(240, {
      revenueLines: [{ id: "revenue", category: "trade", amountUnits: 12 }],
      expenseLines: [{ id: "cost", category: "administration", amountUnits: 3 }],
    });
    expect(result.closingTreasuryUnits).toBe(249);
  });

  it("supports deficits and preserves negative treasury when inputs require it", () => {
    const result = settleMonthlyBudget(1000, {
      revenueLines: [{ id: "tax", category: "taxation", amountUnits: 100 }],
      expenseLines: [{ id: "military", category: "military", amountUnits: 1400 }],
    });
    expect(result.netUnits).toBe(-1300);
    expect(result.closingTreasuryUnits).toBe(-300);
  });

  it("rejects duplicate IDs across revenue and expense lines", () => {
    const invalid = {
      revenueLines: [{ id: "shared", category: "taxation" as const, amountUnits: 100 }],
      expenseLines: [{ id: "shared", category: "military" as const, amountUnits: 20 }],
    };
    expect(validateMonthlyBudget(invalid)).toContain("duplicate budget line id: shared");
    expect(() => settleMonthlyBudget(0, invalid)).toThrow(/duplicate budget line id/);
  });

  it("rejects fractional, negative and unsafe line amounts", () => {
    expect(() => settleMonthlyBudget(0, {
      revenueLines: [{ id: "bad", category: "taxation", amountUnits: 1.5 }],
      expenseLines: [],
    })).toThrow(/non-negative safe integer/);
    expect(() => settleMonthlyBudget(0, {
      revenueLines: [{ id: "bad", category: "taxation", amountUnits: -1 }],
      expenseLines: [],
    })).toThrow(/non-negative safe integer/);
    expect(() => settleMonthlyBudget(0, {
      revenueLines: [{ id: "bad", category: "taxation", amountUnits: Number.MAX_SAFE_INTEGER + 1 }],
      expenseLines: [],
    })).toThrow(/non-negative safe integer/);
  });

  it("guards treasury and aggregate overflow", () => {
    expect(() => settleMonthlyBudget(Number.MAX_SAFE_INTEGER, {
      revenueLines: [{ id: "one", category: "other", amountUnits: 1 }],
      expenseLines: [],
    })).toThrow(/safe integer range/);
  });
});
