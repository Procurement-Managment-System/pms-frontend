import { formatBudgetDecimal } from '../../utils/budgets/budgetDecimal.ts';

/** What every formatter shows when there is no value. */
export const MISSING = '—';

type Amount = number | string | null | undefined;

interface AmountOptions {
  /** Shown when there is no amount (default `—`). */
  missing?: string;
}

interface MoneyOptions extends AmountOptions {
  /** ISO currency code, for supplier quotations in another currency (default `UGX`). */
  currency?: string | null;
}

/**
 * An amount without the currency, for columns already labelled "(UGX)" and for totals in
 * sentences: `1,250,000`, or `1,250,000.50` when the amount has cents. Decimal strings from the
 * API are formatted exactly, without floating-point rounding.
 */
export function formatAmount(value: Amount, { missing = MISSING }: AmountOptions = {}): string {
  if (value == null || value === '') return missing;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return missing;
    value = value.toFixed(2);
  }
  const text = formatBudgetDecimal(value.trim().replace(/,/g, ''));
  if (text === '—') return missing;
  // Cents, when there are any, always show two digits: 1,250,000.50.
  const [whole, cents] = text.split('.');
  return cents ? `${whole}.${cents.padEnd(2, '0')}` : whole;
}

/** An amount in Uganda shillings: `UGX 1,250,000`. Shows `—` (or `missing`) when there is none. */
export function formatMoney(value: Amount, { currency, ...options }: MoneyOptions = {}): string {
  const amount = formatAmount(value, options);
  return amount === (options.missing ?? MISSING) ? amount : `${currency || 'UGX'} ${amount}`;
}

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });

/** A short amount for charts and summary cards: `UGX 1.3M`, `UGX 850K`. */
export function formatMoneyCompact(
  value: Amount,
  { missing = MISSING }: AmountOptions = {},
): string {
  const amount = typeof value === 'string' ? Number(value.replace(/,/g, '')) : value;
  if (amount == null || value === '' || !Number.isFinite(amount)) return missing;
  return `UGX ${compact.format(amount)}`;
}
