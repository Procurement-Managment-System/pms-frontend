import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { BudgetHolderApproveRequestPage } from './BudgetHolderApproveRequestPage.tsx';
import { BudgetApprovalPage } from './BudgetApprovalPage.tsx';
import { requisitionsApi } from '../api/requisitions/requisitions.ts';
import { budgetsApi } from '../api/budgets/budgets.ts';
import type { DepartmentBudgetSnapshot } from '../api/budgets/budgetTypes.ts';

const record = {
  id: 12, title: 'Catering request', requester_name: 'Anitah', department_name: 'Catering', campus: 'Kibuli',
  items: [{ id: 1, catalogue_item_name: 'Rice', quantity: 6, unit: 'kg', unit_price: '10.00' }],
  current_level_name: 'Budget review', status_display: 'Submitted', estimated_total: '60.00',
  department_budget: { has_budget: true, allocated: '100.00', committed: '20.00', spent: '30.00',
    available: '50.00', available_after_request: '-10.00', requires_exception: true, exceeds_available: true,
    financial_year: { id: 1, name: 'FY 2040' } },
} as RequisitionRecord;

describe('Budget Holder request review', () => {
  it('uses the request and budget records without sample progress or audit entries', () => {
    render(<BudgetHolderApproveRequestPage record={record} error="" onBack={vi.fn()} onViewBudget={vi.fn()} onContinue={vi.fn()} />);
    expect(screen.getByText('UGX 100')).toBeVisible();
    expect(screen.getByText('UGX 30')).toBeVisible();
    expect(screen.getByText('FY 2040')).toBeVisible();
    expect(screen.getByText('Anitah')).toBeVisible();
    expect(screen.getByText('Out of budget')).toBeVisible();
    expect(screen.queryByText(/sample activity|J\. Okello|Clinical supplies|61%/i)).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Approve' })).toBeDisabled();
  });

  it('refers an insufficient request with its reason instead of recording approval', async () => {
    const refer = vi.fn().mockResolvedValue(undefined);
    const approve = vi.fn();
    render(<BudgetHolderApproveRequestPage record={record} error="" onBack={vi.fn()} onViewBudget={vi.fn()} onContinue={approve} onRequestException={refer} />);
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Extra food is required.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Request exception review' }));
    expect(refer).toHaveBeenCalledWith('Extra food is required.');
    expect(approve).not.toHaveBeenCalled();
  });

  it('loads review balances when opening an action from a request list', async () => {
    const listed = { ...record, status: 'SUBMITTED', request_type: 'goods', department: 1,
      requester: 2, current_level_name: 'Budget Holder', can_review: true, department_budget: undefined,
      created_at: '2026-11-18T09:00:00Z', updated_at: '2026-11-18T09:00:00Z' } as RequisitionRecord;
    vi.spyOn(requisitionsApi, 'listReview').mockResolvedValue([listed]);
    vi.spyOn(requisitionsApi, 'getVisible').mockResolvedValue(listed);
    const review = vi.spyOn(requisitionsApi, 'getReview').mockResolvedValue({ ...listed, ...record, available_actions: ['return', 'reject'] });
    vi.spyOn(budgetsApi, 'getDepartmentBudget').mockResolvedValue({ department: { id: 1, name: 'Catering', code: 'CAT' },
      commitments: [], allocations: [], allocation: 100, committed: 20, spent: 30, available: 50,
      allocationUnavailableReason: '', costCentreCount: 1 } as DepartmentBudgetSnapshot);
    render(<BudgetApprovalPage initialAction="approve" focusRequestId={12} />);
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Budget review' })).toBeVisible(), { timeout: 10000 });
    expect(review).toHaveBeenCalled();
    expect(screen.getByText('UGX 100')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Request exception review' })).toBeVisible();
  });
});
