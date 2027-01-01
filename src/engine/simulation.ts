import type { TickResult, WorldEvent, WorldState } from "./types";
import { nextMonth } from "./clock";
import { assertValidWorld } from "./validate";

/**
 * Deterministic monthly settlement. The simulation engine, not an AI model,
 * owns arithmetic and state mutation.
 */
export function advanceMonth(input: WorldState): TickResult {
  assertValidWorld(input);
  const tick = input.tick + 1;
  const date = nextMonth(input.date);
  const countries = Object.fromEntries(
    Object.entries(input.countries).sort(([a],[b]) => a.localeCompare(b)).map(([id,c]) => {
      const balance = c.monthlyIncome - c.monthlyExpenses;
      const next = { ...c, treasury: Math.round((c.treasury + balance) * 100) / 100 };
      return [id, next];
    })
  );
  const events: WorldEvent[] = [
    { id: `tick:${tick}:month`, tick, date, type:"world.month_advanced", payload:{from:input.date,to:date} },
    ...Object.values(countries).map(c => ({
      id:`tick:${tick}:economy:${c.id}`, tick, date,
      type:"country.economy_settled" as const, countryId:c.id,
      payload:{income:c.monthlyIncome,expenses:c.monthlyExpenses,balance:Math.round((c.monthlyIncome-c.monthlyExpenses)*100)/100,treasury:c.treasury}
    }))
  ];
  const state: WorldState = { ...input, date, tick, countries };
  assertValidWorld(state);
  return { state, events };
}
