import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { request } from '../../api/client.ts';
import { ItemBudgetsTable } from './ItemBudgetsTable.tsx';
import { formatBudgetDecimal, itemBudgetAmount } from '../../utils/budgets/budgetDecimal.ts';

vi.mock('../../api/client.ts', () => ({ request: vi.fn() }));
const row = { id: 1, school: 'Kibuli', department: 'Catering', cost_center: 'Food', category: 'Food',
  item: 'Rice', item_code: 'ITM-1', unit: 'kg', unit_cost: '1000', maximum_quantity: '10',
  start_date: '2026-01-01', end_date: '2026-12-31', allocated: '10000', reserved: '3000', spent: '4000',
  available: '3000', usage_percent: '70', status: 'high_usage', quantity_used: '7', quantity_available: '3',
  spent_3_months: '1500', spent_6_months: '2500', spent_12_months: '4000' };

describe('Item budgets', () => {
  beforeEach(() => { vi.mocked(request).mockReset(); });

  it('shows approved data and switches payment windows without changing the balance', async () => {
    vi.mocked(request).mockResolvedValue({ count: 1, next: null, previous: null, results: [row] });
    render(<ItemBudgetsTable financialYear={2} department="3" school="4" />);
    expect(await screen.findByText('Rice')).toBeVisible();
    expect(screen.getByText('4,000')).toBeVisible();
    fireEvent.change(screen.getByRole('combobox', { name: 'Spending period' }), { target: { value: '3' } });
    expect(screen.getByText('1,500')).toBeVisible();
    expect(screen.getAllByText('3,000')).toHaveLength(2);
    const url = String(vi.mocked(request).mock.calls[0][0]);
    expect(url).toContain('financial_year=2');
    expect(url).toContain('department=3');
    expect(url).toContain('school=4');
  });

  it('sends status filters to the server before pagination', async () => {
    vi.mocked(request).mockResolvedValue({ count: 0, next: null, previous: null, results: [] });
    render(<ItemBudgetsTable />);
    await screen.findByText('No item budgets.');
    fireEvent.change(screen.getByRole('combobox', { name: 'Budget status' }), { target: { value: 'out_of_budget' } });
    await waitFor(() => expect(String(vi.mocked(request).mock.lastCall?.[0])).toContain('status=out_of_budget'));
  });

  it('shows a short failure with a retry action', async () => {
    vi.mocked(request).mockRejectedValue(new Error('Internal server details'));
    render(<ItemBudgetsTable />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load item budgets.');
    expect(screen.queryByText('Internal server details')).not.toBeInTheDocument();
    vi.mocked(request).mockResolvedValue({ count: 0, next: null, previous: null, results: [] });
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No item budgets.')).toBeVisible();
  });

  it('calculates budget amounts exactly for fractional quantities', () => {
    expect(itemBudgetAmount('100.01', '0.500')).toBe('50.01');
    expect(itemBudgetAmount('99999999999999.99', '1')).toBe('99999999999999.99');
    expect(itemBudgetAmount('', '2')).toBe('');
    expect(itemBudgetAmount('1e3', '2')).toBe('');
    expect(formatBudgetDecimal('99999999999999.99')).toBe('99,999,999,999,999.99');
    expect(formatBudgetDecimal('10.001', 3)).toBe('10.001');
    expect(formatBudgetDecimal('-0.01')).toBe('-0.01');
  });
});
