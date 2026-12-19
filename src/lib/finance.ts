import type { ExpenseCategory, FarmExpense, FarmRevenue, HarvestRecord } from '../db/types';

/** Rounds to 2 decimals to avoid floating point noise (e.g. 0.1 + 0.2). */
export function roundMoney(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** Sums money values exactly by working in hundredths. */
export function sumMoney(values: number[]): number {
  return values.reduce((acc, v) => acc + Math.round(v * 100), 0) / 100;
}

export const EXPENSE_CATEGORIES: { id: ExpenseCategory; label: string; color: string }[] = [
  { id: 'seeds', label: 'Seeds & seedlings', color: '#72B85A' },
  { id: 'fertilizer', label: 'Fertilizers', color: '#2E8B57' },
  { id: 'soil', label: 'Soil & planting media', color: '#8B6848' },
  { id: 'containers', label: 'Pots & containers', color: '#D68910' },
  { id: 'equipment', label: 'Equipment & tools', color: '#2B7BB9' },
  { id: 'utilities', label: 'Water & electricity', color: '#16A085' },
  { id: 'labor', label: 'Labour', color: '#9B59B6' },
  { id: 'transport', label: 'Transportation', color: '#E67E22' },
  { id: 'other', label: 'Other', color: '#7F8C8D' },
];

export function expenseCategory(id: ExpenseCategory) {
  return EXPENSE_CATEGORIES.find((c) => c.id === id) ?? EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1];
}

export interface FinanceSummary {
  totalExpenses: number;
  investment: number;
  operating: number;
  totalRevenue: number;
  net: number;
  byCategory: { id: ExpenseCategory; label: string; color: string; amount: number; share: number }[];
}

/**
 * Actual recorded results only. Net = total revenue − total expenses, where
 * total expenses include start-up investments (they are real money spent).
 */
export function summarizeFinance(expenses: FarmExpense[], revenues: FarmRevenue[]): FinanceSummary {
  const totalExpenses = sumMoney(expenses.map((e) => e.amount));
  const investment = sumMoney(expenses.filter((e) => e.isInvestment).map((e) => e.amount));
  const operating = sumMoney(expenses.filter((e) => !e.isInvestment).map((e) => e.amount));
  const totalRevenue = sumMoney(revenues.map((r) => r.amount));
  const byCategory = EXPENSE_CATEGORIES.map((c) => {
    const amount = sumMoney(expenses.filter((e) => e.category === c.id).map((e) => e.amount));
    return { ...c, amount, share: totalExpenses > 0 ? amount / totalExpenses : 0 };
  })
    .filter((c) => c.amount > 0)
    .sort((a, b) => b.amount - a.amount);
  return { totalExpenses, investment, operating, totalRevenue, net: roundMoney(totalRevenue - totalExpenses), byCategory };
}

export function harvestRevenue(h: Pick<HarvestRecord, 'soldQuantity' | 'pricePerUnit'>): number {
  if (h.soldQuantity == null || h.pricePerUnit == null) return 0;
  if (h.soldQuantity <= 0 || h.pricePerUnit <= 0) return 0;
  return roundMoney(h.soldQuantity * h.pricePerUnit);
}

/* ------------------------------------------------------------------ */
/* CSV                                                                 */
/* ------------------------------------------------------------------ */

export function csvEscape(v: unknown): string {
  const s = v == null ? '' : String(v);
  // Prevent spreadsheet formula injection, then quote when needed.
  const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(rows: (string | number | null | undefined)[][]): string {
  return rows.map((r) => r.map(csvEscape).join(',')).join('\r\n') + '\r\n';
}
