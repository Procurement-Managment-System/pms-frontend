import { describe, expect, it } from 'vitest';
import {
  formatAmount,
  formatDate,
  formatDateTime,
  formatGreeting,
  formatMoney,
  formatMoneyCompact,
  formatRelative,
  formatTime,
  roundPercent,
} from './index.ts';

describe('formatMoney', () => {
  it('writes Uganda shillings with the UGX code and no cents for whole amounts', () => {
    expect(formatMoney(1250000)).toBe('UGX 1,250,000');
    expect(formatMoney('1250000.00')).toBe('UGX 1,250,000');
    expect(formatMoney(0)).toBe('UGX 0');
  });

  it('shows cents with two digits only when there are some', () => {
    expect(formatMoney('1250000.5')).toBe('UGX 1,250,000.50');
    expect(formatMoney(19.99)).toBe('UGX 19.99');
  });

  it('keeps decimal strings exact', () => {
    expect(formatMoney('90071992547409.99')).toBe('UGX 90,071,992,547,409.99');
  });

  it('handles negative amounts and existing thousands separators', () => {
    expect(formatMoney(-5000)).toBe('UGX -5,000');
    expect(formatMoney('1,000')).toBe('UGX 1,000');
  });

  it('shows a dash, or the given text, when there is no amount', () => {
    for (const value of [null, undefined, '', 'abc', Number.NaN])
      expect(formatMoney(value)).toBe('—');
    expect(formatMoney(null, { missing: 'Not provided' })).toBe('Not provided');
  });
});

describe('formatMoney with another currency, and compact amounts', () => {
  it('uses the given currency code', () => {
    expect(formatMoney('1200.5', { currency: 'USD' })).toBe('USD 1,200.50');
    expect(formatMoney(1200, { currency: null })).toBe('UGX 1,200');
  });

  it('writes short amounts for charts', () => {
    expect(formatMoneyCompact(1_250_000)).toBe('UGX 1.3M');
    expect(formatMoneyCompact('850000')).toBe('UGX 850K');
    expect(formatMoneyCompact(null)).toBe('—');
  });
});

describe('formatAmount', () => {
  it('writes the number without the currency', () => {
    expect(formatAmount(42000)).toBe('42,000');
    expect(formatAmount(undefined)).toBe('—');
  });
});

describe('dates', () => {
  const morning = '2026-11-18T06:14:00Z'; // 09:14 in Kampala

  it('writes days as 18 Nov 2026, in Kampala time', () => {
    expect(formatDate(morning)).toBe('18 Nov 2026');
    expect(formatDate('2026-11-18T22:30:00Z')).toBe('19 Nov 2026');
  });

  it('reads a bare calendar day as that day', () => {
    expect(formatDate('2026-01-05')).toBe('5 Jan 2026');
  });

  it('writes date and time with a 24-hour clock', () => {
    expect(formatDateTime(morning)).toBe('18 Nov 2026, 09:14');
    expect(formatTime(morning)).toBe('09:14');
  });

  it('shows a dash for missing or unreadable dates', () => {
    expect(formatDate(null)).toBe('—');
    expect(formatDateTime('not a date', { missing: 'Not recorded' })).toBe('Not recorded');
  });

  it('writes relative times', () => {
    const now = Date.parse(morning);
    expect(formatRelative(now - 3 * 3600_000, { now })).toBe('3 hours ago');
    expect(formatRelative(now - 24 * 3600_000, { now })).toBe('yesterday');
    expect(formatRelative(now - 10_000, { now })).toBe('just now');
  });
});

describe('roundPercent', () => {
  it('rounds a percentage to one decimal place', () => {
    expect(roundPercent((80_000_000 / 516_600_000) * 100)).toBe(15.5);
    expect(roundPercent(15.44)).toBe(15.4);
    expect(roundPercent(100)).toBe(100);
    expect(roundPercent(0)).toBe(0);
  });

  it('keeps an unknown percentage unknown', () => {
    expect(roundPercent(null)).toBeNull();
    expect(roundPercent(undefined)).toBeNull();
    expect(roundPercent(Number.NaN)).toBeNull();
  });
});

it('greets by first name and uses Kampala time for every dashboard', () => {
  expect(formatGreeting('2026-11-18T08:59:00Z', '  Alphonsine Ishimwe ')).toBe('Good morning, Alphonsine');
  expect(formatGreeting('2026-11-18T09:00:00Z', 'Alphonsine')).toBe('Good afternoon, Alphonsine');
  expect(formatGreeting('2026-11-18T15:00:00Z', '   ')).toBe('Good evening');
});
