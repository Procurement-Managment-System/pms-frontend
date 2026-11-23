import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BudgetApprovalPage } from './BudgetApprovalPage.tsx';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { budgetsApi } from '../api/budgets/budgets.ts';

const request = (id: number) => ({ id, title: `Request ${id}`, department: 1, department_name: 'Health', status: 'SUBMITTED', status_display: 'Submitted', can_review: true, items: [], created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' }) as RequisitionRecord;
const budget = { has_budget: true, available: '100', request_total: '30', available_after_request: '70', exceeds_available: false, item_budget_issue: '' };

describe('budget holder request review', () => {
  it('loads each request check and distinguishes available, insufficient, missing and failed checks', async () => {
    vi.spyOn(requisitionsApi, 'listReview').mockResolvedValue([1, 2, 3, 4].map(request));
    vi.spyOn(budgetsApi, 'getDepartmentBudget').mockRejectedValue(new Error('Unavailable'));
    vi.spyOn(requisitionsApi, 'getReview').mockImplementation(async (id) => {
      if (id === 4) throw new Error('Network error');
      return { ...request(id), department_budget: { ...budget, ...(id === 2 ? { exceeds_available: true } : {}), ...(id === 3 ? { request_total: null, available_after_request: null, item_budget_issue: 'Missing item price' } : {}) } } as RequisitionRecord;
    });
    render(<BudgetApprovalPage title="Review Requests" />);
    await waitFor(() => expect(screen.getByText('Available')).toBeInTheDocument());
    expect(screen.getByText('Insufficient')).toBeInTheDocument();
    expect(screen.getByText('Budget or price unavailable')).toBeInTheDocument();
    expect(screen.getByText('Missing item price')).toBeInTheDocument();
    expect(screen.getByText('Check failed')).toBeInTheDocument();
    vi.restoreAllMocks();
  });
});
