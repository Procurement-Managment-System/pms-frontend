export function formatBudgetAmount(amount: number | null) {
  if (amount === null || !Number.isFinite(amount)) return 'Unavailable';
  return new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 }).format(amount);
}

export { formatDate as formatBudgetDate } from '../dateFormatters.ts';
