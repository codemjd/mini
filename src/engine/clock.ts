import type { ISODate } from "./types";

export function nextMonth(date: ISODate): ISODate {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Invalid ISO date");
  const [year, month, day] = date.split("-").map(Number);
  if (!year || !month || day !== 1 || month < 1 || month > 12) throw new Error("Expected first day of a valid month");
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonthNumber = month === 12 ? 1 : month + 1;
  return `${nextYear.toString().padStart(4,"0")}-${nextMonthNumber.toString().padStart(2,"0")}-01`;
}
