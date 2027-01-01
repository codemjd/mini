import type { TickResult, WorldEvent, WorldState } from "./types";
import { fromMinorUnits, settleMonthlyBudget, toMinorUnits } from "./economy";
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

  const settled = Object.entries(input.countries)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, country]) => {
      const budget = country.monthlyBudget ?? {
        revenueLines: [{
          id: "legacy-income",
          category: "other" as const,
          amountMinorUnits: toMinorUnits(country.monthlyIncome!, `${id} monthlyIncome`),
        }],
        expenseLines: [{
          id: "legacy-expenses",
          category: "other" as const,
          amountMinorUnits: toMinorUnits(country.monthlyExpenses!, `${id} monthlyExpenses`),
        }],
      };
      const settlement = settleMonthlyBudget(toMinorUnits(country.treasury, `${id} treasury`), budget);
      return {
        id,
        country: { ...country, treasury: fromMinorUnits(settlement.closingTreasuryMinorUnits) },
        settlement,
      };
    });

  const countries = Object.fromEntries(settled.map(({ id, country }) => [id, country]));
  const events: WorldEvent[] = [
    { id: `tick:${tick}:month`, tick, date, type: "world.month_advanced", payload: { from: input.date, to: date } },
    ...settled.map(({ id, country, settlement }) => ({
      id: `tick:${tick}:economy:${id}`,
      tick,
      date,
      type: "country.economy_settled" as const,
      countryId: id,
      payload: {
        currency: country.currency,
        revenueMinorUnits: settlement.revenueMinorUnits,
        expenseMinorUnits: settlement.expenseMinorUnits,
        netMinorUnits: settlement.netMinorUnits,
        closingTreasuryMinorUnits: settlement.closingTreasuryMinorUnits,
      },
    })),
  ];

  const state: WorldState = { ...input, date, tick, countries };
  assertValidWorld(state);
  return { state, events };
}
