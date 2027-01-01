import { BUDGET_CATEGORIES, type MonthlyBudget } from "./types";

const categorySet = new Set<string>(BUDGET_CATEGORIES);

export interface BudgetSettlement {
  openingTreasuryUnits: number;
  revenueUnits: number;
  expenseUnits: number;
  netUnits: number;
  closingTreasuryUnits: number;
  revenueLines: MonthlyBudget["revenueLines"];
  expenseLines: MonthlyBudget["expenseLines"];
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
      if (!Number.isSafeInteger(line.amountUnits) || line.amountUnits < 0) {
        errors.push(`${side} line ${index} amountUnits must be a non-negative safe integer`);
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
    total += line.amountUnits;
    if (!Number.isSafeInteger(total)) {
      throw new Error(`${side} total exceeds the safe integer range`);
    }
  }
  return total;
}

/** Pure deterministic settlement in currency-specific integer accounting units. */
export function settleMonthlyBudget(
  openingTreasuryUnits: number,
  budget: MonthlyBudget,
): BudgetSettlement {
  if (!Number.isSafeInteger(openingTreasuryUnits)) {
    throw new Error("opening treasury must be a safe integer in accounting units");
  }
  const errors = validateMonthlyBudget(budget);
  if (errors.length) throw new Error(`Invalid monthly budget: ${errors.join("; ")}`);

  const revenueUnits = sumLines(budget.revenueLines, "revenue");
  const expenseUnits = sumLines(budget.expenseLines, "expense");
  const netUnits = revenueUnits - expenseUnits;
  const closingTreasuryUnits = openingTreasuryUnits + netUnits;

  if (!Number.isSafeInteger(netUnits) || !Number.isSafeInteger(closingTreasuryUnits)) {
    throw new Error("monthly settlement exceeds the safe integer range");
  }

  const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);
  return {
    openingTreasuryUnits,
    revenueUnits,
    expenseUnits,
    netUnits,
    closingTreasuryUnits,
    revenueLines: budget.revenueLines.map((line) => ({ ...line })).sort(byId),
    expenseLines: budget.expenseLines.map((line) => ({ ...line })).sort(byId),
  };
}
