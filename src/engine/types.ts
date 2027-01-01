export type CountryId = string;
export type ISODate = string;

export const BUDGET_CATEGORIES = [
  "taxation",
  "trade",
  "industry",
  "resources",
  "administration",
  "military",
  "infrastructure",
  "debt_service",
  "subsidies",
  "other",
] as const;

export type BudgetCategory = (typeof BUDGET_CATEGORIES)[number];

export interface BudgetLine {
  id: string;
  category: BudgetCategory;
  /** Integer minor currency units (for example, cents or the currency's smallest unit). */
  amountMinorUnits: number;
}

export interface MonthlyBudget {
  revenueLines: BudgetLine[];
  expenseLines: BudgetLine[];
}

export interface CountryState {
  id: CountryId;
  name: string;
  /** Major currency units, stored to at most two decimal places. */
  treasury: number;
  /** ISO-style three-letter currency identifier. Historical rates are a separate subsystem. */
  currency: string;
  /** Legacy aggregate inputs; retained only for old scenario data without monthlyBudget. */
  monthlyIncome?: number;
  monthlyExpenses?: number;
  /** Preferred itemized accounting plan. When present it replaces the legacy aggregates. */
  monthlyBudget?: MonthlyBudget;
  stability: number; // 0..100
  manpower: number;
}

export interface WorldState {
  schemaVersion: 1;
  scenario: "europe-1936";
  date: ISODate;
  tick: number;
  seed: number;
  countries: Record<CountryId, CountryState>;
}

export interface WorldEvent {
  id: string;
  tick: number;
  date: ISODate;
  type: "world.month_advanced" | "country.economy_settled";
  countryId?: CountryId;
  payload: Record<string, string | number | boolean>;
}

export interface TickResult {
  state: WorldState;
  events: WorldEvent[];
}
