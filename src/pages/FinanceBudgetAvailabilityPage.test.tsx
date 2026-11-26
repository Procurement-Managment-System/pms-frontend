import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FinanceBudgetAvailabilityPage } from './FinanceBudgetAvailabilityPage.tsx';

const api = vi.hoisted(() => ({ listFinanceBudgetQueue: vi.fn(), getFinanceReview: vi.fn(), validateFinanceBudget: vi.fn(), approve: vi.fn() }));
const references = vi.hoisted(() => ({ request: vi.fn(), loadFinancialYears: vi.fn(), listFinancialPeriods: vi.fn() }));
vi.mock('../api/requisitions/requisitions.ts', () => ({ requisitionsApi: api }));
vi.mock('../api/client.ts', () => ({ request: references.request }));
vi.mock('../api/settings/systemSettings.ts', () => ({ systemSettingsApi: references }));
vi.mock('../components/finance/BudgetExceptionsQueue.tsx', () => ({ BudgetExceptionsQueue: () => null }));

const year = { id: '1', name: 'FY 2026', status: 'active' };
const period = { id: '2', name: 'Term 1', status: 'active', parentId: '1' };
const record = (id: number) => ({
  id, status: 'SUBMITTED', can_review: true, title: `Request ${id}`, requester_name: 'Ann',
  department_name: 'ICT', budget_line_name: 'Equipment', current_level_name: 'Finance', estimated_total: '100', items: [],
  department_budget: { financial_year: { name: 'FY 2026' }, has_budget: true, allocated: '1000', committed: '0', available_after_request: '900', item_budget_issue: '' },
});

describe('Finance budget availability', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.listFinanceBudgetQueue.mockResolvedValue([record(1), record(2)]);
    api.getFinanceReview.mockImplementation(async (id: number) => record(id));
    api.validateFinanceBudget.mockResolvedValue({ is_sufficient: true, message: 'Sufficient funds are available for this request.' });
    references.request.mockImplementation(async (path: string) => path.includes('cost-centers') ? [] : [{ id: 1, name: 'ICT', is_active: true }]);
    references.loadFinancialYears.mockResolvedValue([year]);
    references.listFinancialPeriods.mockResolvedValue({ results: [period], next: null });
  });

  it('loads the finance queue and reference selections and validates the selected request on the server', async () => {
    render(<FinanceBudgetAvailabilityPage />);
    const requestSelect = await screen.findByLabelText('Submitted request');
    await waitFor(() => expect(requestSelect).toBeEnabled());
    expect(screen.getByLabelText('Financial year')).toHaveValue('FY 2026');
    expect(screen.getByLabelText('Budget period')).toHaveValue('Term 1');
    await userEvent.selectOptions(requestSelect, 'REQ-0002');
    await waitFor(() => expect(api.getFinanceReview).toHaveBeenCalledWith(2, expect.any(AbortSignal)));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Check availability' })).toBeEnabled());
    expect(screen.getByText('UGX 1,000')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Check availability' }));
    await waitFor(() => expect(api.validateFinanceBudget).toHaveBeenCalledWith(2));
    expect(await screen.findByText('Sufficient funds are available for this request.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Approve request' })).toBeEnabled();
  });

  it('does not enable approval when validation finds insufficient funds', async () => {
    api.validateFinanceBudget.mockResolvedValue({ is_sufficient: false, message: 'The item budget is insufficient.' });
    render(<FinanceBudgetAvailabilityPage />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Check availability' })).toBeEnabled());
    await userEvent.click(screen.getByRole('button', { name: 'Check availability' }));
    expect(await screen.findByText('The item budget is insufficient.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Approve request' })).toBeDisabled();
  });

  it('loads requests even when reference data is still pending', async () => {
    references.loadFinancialYears.mockReturnValue(new Promise(() => {}));
    render(<FinanceBudgetAvailabilityPage />);
    await waitFor(() => expect(screen.getByLabelText('Submitted request')).toBeEnabled());
    expect(screen.getByLabelText('Submitted request')).toHaveValue('REQ-0001');
  });
});
