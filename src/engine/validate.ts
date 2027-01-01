import { validateMonthlyBudget } from "./economy";
import type { WorldState } from "./types";

export function validateWorld(state: WorldState): string[] {
  const errors: string[] = [];
  if (state.schemaVersion !== 1) errors.push("Unsupported schemaVersion");
  if (state.scenario !== "europe-1936") errors.push("Unsupported scenario");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(state.date)) errors.push("date must be YYYY-MM-DD");
  else {
    const [year, month, day] = state.date.split("-").map(Number);
    const parsed = new Date(Date.UTC(year!, month! - 1, day!));
    if (month! < 1 || month! > 12 || parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month! - 1 || parsed.getUTCDate() !== day) {
      errors.push("date must be a real calendar date");
    }
    if (day !== 1) errors.push("simulation date must be the first day of a month");
  }
  if (!Number.isInteger(state.tick) || state.tick < 0) errors.push("tick must be a non-negative integer");
  if (!Number.isInteger(state.seed)) errors.push("seed must be an integer");

  for (const [id, country] of Object.entries(state.countries)) {
    if (country.id !== id) errors.push(`Country key/id mismatch: ${id}`);
    if (!country.name.trim()) errors.push(`Country ${id} has empty name`);
    if (!/^[A-Z]{3}$/.test(country.currency)) errors.push(`Country ${id} currency must be a three-letter uppercase code`);
    if (!Number.isSafeInteger(country.currencyUnitsPerMajorUnit) || country.currencyUnitsPerMajorUnit < 1) {
      errors.push(`Country ${id} currencyUnitsPerMajorUnit must be a positive safe integer`);
    }
    if (!Number.isSafeInteger(country.treasuryUnits)) {
      errors.push(`Country ${id} treasuryUnits must be a safe integer`);
    }

    if (country.monthlyBudget) {
      errors.push(...validateMonthlyBudget(country.monthlyBudget).map((error) => `Country ${id} budget: ${error}`));
    } else {
      for (const field of ["monthlyIncomeUnits", "monthlyExpensesUnits"] as const) {
        const amount = country[field];
        if (typeof amount !== "number") {
          errors.push(`Country ${id} is missing legacy ${field} or an itemized monthlyBudget`);
        } else if (!Number.isSafeInteger(amount) || amount < 0) {
          errors.push(`Country ${id} ${field} must be a non-negative safe integer`);
        }
      }
    }

    if (!Number.isFinite(country.stability)) errors.push(`Country ${id} has invalid stability`);
    if (!Number.isFinite(country.manpower)) errors.push(`Country ${id} has invalid manpower`);
    if (country.stability < 0 || country.stability > 100) errors.push(`Country ${id} stability outside 0..100`);
    if (country.manpower < 0) errors.push(`Country ${id} manpower cannot be negative`);
  }
  return errors;
}

export function assertValidWorld(state: WorldState): void {
  const errors = validateWorld(state);
  if (errors.length) throw new Error(`Invalid world state: ${errors.join("; ")}`);
}
