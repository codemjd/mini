import { describe, expect, it } from "vitest";
import { advanceMonth, IdempotentEventStore, nextMonth, validateWorld, type WorldState } from "../src/engine";

const initial: WorldState = {
  schemaVersion: 1, scenario: "europe-1936", date: "1936-01-01", tick: 0, seed: 1936,
  countries: {
    test: {
      id: "test", name: "Test Britain", currency: "GBP", currencyUnitsPerMajorUnit: 240,
      treasuryUnits: 24000, monthlyIncomeUnits: 6000, monthlyExpensesUnits: 4800,
      stability: 70, manpower: 10,
    },
  },
};

describe("calendar", () => {
  it("advances month and year boundaries", () => {
    expect(nextMonth("1936-01-01")).toBe("1936-02-01");
    expect(nextMonth("1936-12-01")).toBe("1937-01-01");
  });
});

describe("world validation", () => {
  it("accepts a valid initial world", () => expect(validateWorld(initial)).toEqual([]));
  it("rejects invalid stability", () => {
    const bad = structuredClone(initial); bad.countries.test!.stability = 120;
    expect(validateWorld(bad).some((error) => error.includes("stability"))).toBe(true);
  });
  it("rejects fractional treasury values", () => {
    const bad = structuredClone(initial); bad.countries.test!.treasuryUnits = 1.5;
    expect(validateWorld(bad).some((error) => error.includes("treasuryUnits"))).toBe(true);
  });
  it("rejects invalid currency subdivision values", () => {
    const bad = structuredClone(initial); bad.countries.test!.currencyUnitsPerMajorUnit = 0;
    expect(validateWorld(bad).some((error) => error.includes("currencyUnitsPerMajorUnit"))).toBe(true);
  });
});

describe("monthly simulation", () => {
  it("settles the legacy aggregate budget in integer currency units", () => {
    const result = advanceMonth(initial);
    expect(result.state.date).toBe("1936-02-01");
    expect(result.state.tick).toBe(1);
    expect(result.state.countries.test!.treasuryUnits).toBe(25200);
    expect(result.events).toHaveLength(2);
    expect(result.events[1]!.payload).toMatchObject({
      currency: "GBP",
      currencyUnitsPerMajorUnit: 240,
      revenueUnits: 6000,
      expenseUnits: 4800,
      netUnits: 1200,
      closingTreasuryUnits: 25200,
    });
  });

  it("settles itemized budget lines and ignores legacy aggregates", () => {
    const itemized: WorldState = {
      ...initial,
      countries: {
        test: {
          id: "test",
          name: "Test Britain",
          currency: "GBP",
          currencyUnitsPerMajorUnit: 240,
          treasuryUnits: 24000,
          stability: 70,
          manpower: 10,
          monthlyBudget: {
            revenueLines: [
              { id: "trade", category: "trade", amountUnits: 120 },
              { id: "tax", category: "taxation", amountUnits: 480 },
            ],
            expenseLines: [
              { id: "military", category: "military", amountUnits: 168 },
              { id: "administration", category: "administration", amountUnits: 360 },
            ],
          },
        },
      },
    };
    const result = advanceMonth(itemized);
    expect(result.state.countries.test!.treasuryUnits).toBe(24072);
    expect(result.events[1]!.payload).toMatchObject({
      revenueUnits: 600,
      expenseUnits: 528,
      netUnits: 72,
      closingTreasuryUnits: 24072,
    });
  });

  it("settles a deficit without mutating the input", () => {
    const deficit: WorldState = {
      ...initial,
      countries: {
        test: { ...initial.countries.test!, monthlyIncomeUnits: 2400, monthlyExpensesUnits: 6000 },
      },
    };
    const result = advanceMonth(deficit);
    expect(result.state.countries.test!.treasuryUnits).toBe(20400);
    expect(deficit.date).toBe("1936-01-01");
    expect(deficit.countries.test!.treasuryUnits).toBe(24000);
  });
});

describe("idempotent event store", () => {
  it("inserts an event once and ignores an exact replay", () => {
    const events = advanceMonth(initial).events;
    const store = new IdempotentEventStore();
    expect(store.append(events)).toBe(2);
    expect(store.append(events)).toBe(0);
    expect(store.size).toBe(2);
  });
  it("rejects same ID with different payload", () => {
    const store = new IdempotentEventStore();
    const event = advanceMonth(initial).events[0]!;
    store.append([event]);
    expect(() => store.append([{ ...event, payload: { to: "corrupted" } }])).toThrow(/Idempotency conflict/);
  });
});
