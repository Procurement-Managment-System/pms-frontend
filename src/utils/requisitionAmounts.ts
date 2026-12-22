import { formatMoney } from '../lib/format/index.ts';

type PricedLine = { quantity: number | string; unit_price?: number | string | null; line_total?: number | string | null };

/** A line's value: its recorded total, else quantity × unit price; null when it has no price. */
export function lineAmount(line: PricedLine): number | null {
  if (line.line_total != null && line.line_total !== '') return Number(line.line_total);
  if (line.unit_price == null || line.unit_price === '') return null;
  return Number(line.unit_price) * Number(line.quantity || 0);
}

/** "UGX 2,500 each · UGX 7,500", or a note when the line has no price. */
export function lineAmountText(line: PricedLine): string {
  const amount = lineAmount(line);
  if (amount == null) return 'Price not set';
  return line.unit_price == null || line.unit_price === ''
    ? formatMoney(amount)
    : `${formatMoney(line.unit_price)} each · ${formatMoney(amount)}`;
}

/** The lines' total, counting unpriced lines as zero; null only when none has a price. */
export function requisitionLinesTotal(lines: PricedLine[]): number | null {
  const amounts = lines.map(lineAmount);
  return amounts.some((amount) => amount != null)
    ? amounts.reduce<number>((sum, amount) => sum + (amount ?? 0), 0)
    : null;
}
