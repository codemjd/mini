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
  /** Integer accounting units in this country's currency (for example, old pence). */
  amountUnits: number;
}

export interface MonthlyBudget {
  revenueLines: BudgetLine[];
  expenseLines: BudgetLine[];
}

export interface CountryState {
  id: CountryId;
  name: string;
  /** Integer accounting units; no decimal or 100-subunit assumption is made. */
  treasuryUnits: number;
  /** Three-letter currency identifier. Historical rates are a separate subsystem. */
  currency: string;
  /** Accounting units per major unit: e.g. 240 old pence per pre-decimal pound. */
  currencyUnitsPerMajorUnit: number;
  /** Legacy aggregate inputs; retained only for old scenario data without monthlyBudget. */
  monthlyIncomeUnits?: number;
  monthlyExpensesUnits?: number;
  /** Preferred itemized accounting plan. When present it replaces legacy aggregates. */
  monthlyBudget?: MonthlyBudget;
  stability: number; // 0..100
  manpower: number;
}

export interface WorldState {
  schemaVersion: 2;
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
