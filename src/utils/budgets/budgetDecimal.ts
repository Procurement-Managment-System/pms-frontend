/** Calculate a planned amount with currency half-up rounding. */
export function itemBudgetAmount(price: string, quantity: string): string {
  if (!/^\d{1,14}(\.\d{1,2})?$/.test(price) || !/^\d{1,13}(\.\d{1,3})?$/.test(quantity)) return '';
  const [whole, fraction = ''] = price.split('.');
  const [units, partial = ''] = quantity.split('.');
  const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  const count = BigInt(units) * 1000n + BigInt(partial.padEnd(3, '0'));
  const total = (cents * count + 500n) / 1000n;
  return `${total / 100n}.${String(total % 100n).padStart(2, '0')}`;
}

/** Format the API's decimal strings without losing cents to floating point. */
export function formatBudgetDecimal(value: string | number, places = 2): string {
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(String(value));
  if (!match) return '—';
  const scale = 10n ** BigInt(places);
  const fraction = (match[3] || '').padEnd(places + 1, '0');
  const rounded = BigInt(match[2]) * scale + BigInt(fraction.slice(0, places) || '0') + (fraction[places] >= '5' ? 1n : 0n);
  const whole = new Intl.NumberFormat('en-UG').format(rounded / scale);
  const decimals = String(rounded % scale).padStart(places, '0').replace(/0+$/, '');
  return `${match[1] && rounded ? '-' : ''}${whole}${decimals ? `.${decimals}` : ''}`;
}
