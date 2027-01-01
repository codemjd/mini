import { BUDGET_CATEGORIES, type MonthlyBudget } from "./types";

const categorySet = new Set<string>(BUDGET_CATEGORIES);

export interface BudgetSettlement {
  openingTreasuryMinorUnits: number;
  revenueMinorUnits: number;
  expenseMinorUnits: number;
  netMinorUnits: number;
  closingTreasuryMinorUnits: number;
  revenueLines: MonthlyBudget["revenueLines"];
  expenseLines: MonthlyBudget["expenseLines"];
}

export function toMinorUnits(amount: number, field = "amount"): number {
  if (!Number.isFinite(amount)) {
    throw new Error(`${field} must be a finite monetary amount`);
  }

  const minorUnits = Math.round(amount * 100);
  if (!Number.isSafeInteger(minorUnits) || Math.abs(amount * 100 - minorUnits) > 1e-7) {
    throw new Error(`${field} must have at most two decimal places and fit a safe integer`);
  }
  return minorUnits;
}

export function fromMinorUnits(amountMinorUnits: number): number {
  if (!Number.isSafeInteger(amountMinorUnits)) {
    throw new Error("minor-unit amount must be a safe integer");
  }
  return amountMinorUnits / 100;
}

export function validateMonthlyBudget(budget: MonthlyBudget): string[] {
  const errors: string[] = [];
  if (!budget || typeof budget !== "object") return ["budget must be an object"];
  if (!Array.isArray(budget.revenueLines)) errors.push("revenueLines must be an array");
  if (!Array.isArray(budget.expenseLines)) errors.push("expenseLines must be an array");
  if (errors.length) return errors;

  const ids = new Set<string>();
  const checkLines = (lines: MonthlyBudget["revenueLines"], side: string) => {
    lines.forEach((line, index) => {
      if (!line || typeof line !== "object") {
        errors.push(`${side} line ${index} must be an object`);
        return;
      }
      if (typeof line.id !== "string" || !line.id.trim()) {
        errors.push(`${side} line ${index} has an empty id`);
      } else if (ids.has(line.id)) {
        errors.push(`duplicate budget line id: ${line.id}`);
      } else {
        ids.add(line.id);
      }
      if (!categorySet.has(line.category)) {
        errors.push(`${side} line ${index} has an unsupported category`);
      }
      if (!Number.isSafeInteger(line.amountMinorUnits) || line.amountMinorUnits < 0) {
        errors.push(`${side} line ${index} amountMinorUnits must be a non-negative safe integer`);
      }
    });
  };

  checkLines(budget.revenueLines, "revenue");
  checkLines(budget.expenseLines, "expense");
  return errors;
}

function sumLines(lines: MonthlyBudget["revenueLines"], side: string): number {
  let total = 0;
  for (const line of lines) {
    total += line.amountMinorUnits;
    if (!Number.isSafeInteger(total)) {
      throw new Error(`${side} total exceeds the safe integer range`);
    }
  }
  return total;
}

/** Pure, deterministic budget settlement; it never mutates the input plan. */
export function settleMonthlyBudget(
  openingTreasuryMinorUnits: number,
  budget: MonthlyBudget,
): BudgetSettlement {
  if (!Number.isSafeInteger(openingTreasuryMinorUnits)) {
    throw new Error("opening treasury must be a safe integer in minor units");
  }
  const errors = validateMonthlyBudget(budget);
  if (errors.length) throw new Error(`Invalid monthly budget: ${errors.join("; ")}`);

  const revenueMinorUnits = sumLines(budget.revenueLines, "revenue");
  const expenseMinorUnits = sumLines(budget.expenseLines, "expense");
  const netMinorUnits = revenueMinorUnits - expenseMinorUnits;
  const closingTreasuryMinorUnits = openingTreasuryMinorUnits + netMinorUnits;

  if (!Number.isSafeInteger(netMinorUnits) || !Number.isSafeInteger(closingTreasuryMinorUnits)) {
    throw new Error("monthly settlement exceeds the safe integer range");
  }

  const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);
  return {
    openingTreasuryMinorUnits,
    revenueMinorUnits,
    expenseMinorUnits,
    netMinorUnits,
    closingTreasuryMinorUnits,
    revenueLines: budget.revenueLines.map((line) => ({ ...line })).sort(byId),
    expenseLines: budget.expenseLines.map((line) => ({ ...line })).sort(byId),
  };
}
