import { describe, expect, it } from "vitest";
import { advanceMonth, IdempotentEventStore, nextMonth, validateWorld, type WorldState } from "../src/engine";

const initial: WorldState = {
  schemaVersion: 1, scenario: "europe-1936", date: "1936-01-01", tick: 0, seed: 1936,
  countries: {
    test: {
      id: "test", name: "Test Republic", currency: "TST",
      treasury: 100, monthlyIncome: 25, monthlyExpenses: 20,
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
  it("rejects money with more than two decimal places", () => {
    const bad = structuredClone(initial); bad.countries.test!.treasury = 1.001;
    expect(validateWorld(bad).some((error) => error.includes("two decimal places"))).toBe(true);
  });
});

describe("monthly simulation", () => {
  it("settles the legacy aggregate budget without floating-point drift", () => {
    const result = advanceMonth(initial);
    expect(result.state.date).toBe("1936-02-01");
    expect(result.state.tick).toBe(1);
    expect(result.state.countries.test!.treasury).toBe(105);
    expect(result.events).toHaveLength(2);
    expect(result.events[1]!.payload).toMatchObject({
      currency: "TST",
      revenueMinorUnits: 2500,
      expenseMinorUnits: 2000,
      netMinorUnits: 500,
      closingTreasuryMinorUnits: 10500,
    });
  });

  it("settles itemized budget lines and ignores legacy aggregates", () => {
    const itemized: WorldState = {
      ...initial,
      countries: {
        test: {
          id: "test",
          name: "Test Republic",
          currency: "TST",
          treasury: 100,
          stability: 70,
          manpower: 10,
          monthlyBudget: {
            revenueLines: [
              { id: "trade", category: "trade", amountMinorUnits: 500 },
              { id: "tax", category: "taxation", amountMinorUnits: 2000 },
            ],
            expenseLines: [
              { id: "military", category: "military", amountMinorUnits: 700 },
              { id: "administration", category: "administration", amountMinorUnits: 1500 },
            ],
          },
        },
      },
    };
    const result = advanceMonth(itemized);
    expect(result.state.countries.test!.treasury).toBe(103);
    expect(result.events[1]!.payload).toMatchObject({
      revenueMinorUnits: 2500,
      expenseMinorUnits: 2200,
      netMinorUnits: 300,
      closingTreasuryMinorUnits: 10300,
    });
  });

  it("settles a deficit without mutating the input", () => {
    const deficit: WorldState = {
      ...initial,
      countries: {
        test: { ...initial.countries.test!, monthlyIncome: 10, monthlyExpenses: 25 },
      },
    };
    const result = advanceMonth(deficit);
    expect(result.state.countries.test!.treasury).toBe(85);
    expect(deficit.date).toBe("1936-01-01");
    expect(deficit.countries.test!.treasury).toBe(100);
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
