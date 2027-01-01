import { describe, expect, it } from "vitest";
import { advanceMonth, IdempotentEventStore, nextMonth, validateWorld, type WorldState } from "../src/engine";

const initial: WorldState = {
  schemaVersion:1, scenario:"europe-1936", date:"1936-01-01", tick:0, seed:1936,
  countries:{
    test:{id:"test",name:"Test Republic",treasury:100,monthlyIncome:25,monthlyExpenses:20,stability:70,manpower:10}
  }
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
    expect(validateWorld(bad).some(x => x.includes("stability"))).toBe(true);
  });
});

describe("monthly simulation", () => {
  it("settles treasury deterministically and advances one tick", () => {
    const result = advanceMonth(initial);
    expect(result.state.date).toBe("1936-02-01");
    expect(result.state.tick).toBe(1);
    expect(result.state.countries.test!.treasury).toBe(105);
    expect(result.events).toHaveLength(2);
  });
  it("does not mutate the input", () => {
    advanceMonth(initial);
    expect(initial.date).toBe("1936-01-01");
    expect(initial.countries.test!.treasury).toBe(100);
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
    expect(() => store.append([{...event,payload:{to:"corrupted"}}])).toThrow(/Idempotency conflict/);
  });
});
