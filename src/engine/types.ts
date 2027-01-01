export type CountryId = string;
export type ISODate = string;

export interface CountryState {
  id: CountryId;
  name: string;
  treasury: number;
  monthlyIncome: number;
  monthlyExpenses: number;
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
