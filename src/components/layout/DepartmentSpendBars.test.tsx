import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { formatMoneyCompact } from '../../lib/format/index.ts';
import { shortDepartmentName, spendAxis } from '../../lib/chart/spendAxis.ts';
import { DepartmentSpendBars } from './DepartmentSpendBars.tsx';

it.each([1, 2, 3, 7, 999, 1_000_000, 1_250_000, 50_000_000, 80_000_000, 516_600_000, 3_100_000_000])(
  'gives distinct, readable axis labels for a largest value of %d',
  (maximum) => {
    const { top, step } = spendAxis(maximum);
    expect(top).toBeGreaterThanOrEqual(maximum);
    const labels = [1, 2, 3, 4].map((index) => formatMoneyCompact(index * step));
    expect(new Set(labels).size).toBe(4);
    for (const label of labels) expect(label).toMatch(/^UGX \d+(\.\d)?[KMB]?$/);
  },
);

it('says no spending is recorded when every department is at zero', () => {
  render(<DepartmentSpendBars variant="budget-holder" departments={[{ id: 1, name: 'Sciences', spent: 0, committed: 0 }]} />);
  expect(screen.getByText('No spending recorded yet')).toBeVisible();
});

it('shows committed and spent per department with the full name on hover', () => {
  const name = 'Information and Communication Technology';
  render(<DepartmentSpendBars variant="budget-holder" departments={[{ id: 1, name, spent: 10_000_000, committed: 15_000_000 }]} />);
  expect(screen.getByRole('img', { name: `${name}: committed UGX 15,000,000, spent UGX 10,000,000` })).toBeVisible();
  expect(screen.getByTitle(name)).toHaveTextContent(name);
  expect(screen.getByText('UGX 20M')).toBeInTheDocument();
});

it('shortens long department names to initials and keeps one-word names', () => {
  expect(shortDepartmentName('Information and Communication Technology')).toBe('ICT');
  expect(shortDepartmentName('Humanities and Social Studies')).toBe('HSS');
  expect(shortDepartmentName('Sciences')).toBe('Sciences');
});
