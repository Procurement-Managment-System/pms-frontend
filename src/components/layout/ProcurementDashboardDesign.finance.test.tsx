import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { requisitionsApi, type RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { ProcurementDashboardDesign } from './ProcurementDashboardDesign.tsx';

const queueMock = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock('../../hooks/useApiCollection.ts', () => ({ listRecords: queueMock.list }));
vi.mock('../../api/budgets/financeDashboard.ts', () => ({ loadFinanceBudgetDashboard: vi.fn().mockResolvedValue(null) }));
vi.mock('../../api/finance/payments.ts', () => ({ listConfirmedPayments: vi.fn().mockResolvedValue([]) }));
vi.mock('./OverviewCharts.tsx', () => ({ OverviewGauge: () => null, OverviewStatusChart: () => null }));
vi.mock('./DepartmentSpendBars.tsx', () => ({ DepartmentSpendBars: () => null }));

const entry = (id: number, financeCanDecide: boolean) => ({
  id, title: `Catalogue ${id}`, requester: 9, requester_name: 'Okello Peter', status: 'SUBMITTED', destination: 'Junior School',
  submitted_at: '2026-12-28T09:00:00Z', total: '250000.00', revision: 1, review_tasks: [], decisions: [], budget: null,
  groups: [{ id: id * 10, revision: 1, procurement_class: 'non_academic', status: 'APPROVED', line_ids: [1], approver: 3,
    reason: '', reserved_amount: null, fulfilment_request: null, can_correct: false, claimed_by: null, claimed_by_name: null,
    can_claim: false, can_decide: false }],
  higher_approvals: [{ id: id * 100, revision: 1, level: 5, name: 'Finance budget check', status: 'PENDING',
    required_approvals: 1, can_decide: financeCanDecide }],
});

beforeEach(() => {
  vi.spyOn(requisitionsApi, 'listForReview').mockResolvedValue([
    { id: 2, title: 'Older routed request', department_name: 'Sciences', submitted_at: '2026-12-01T09:00:00Z' } as RequisitionRecord,
  ]);
  queueMock.list.mockResolvedValue([entry(7, true), entry(8, false)]);
});
afterEach(() => vi.restoreAllMocks());

it('counts and lists catalogue requests waiting on Finance alongside older routed ones', async () => {
  render(<ProcurementDashboardDesign audience="finance" onApprovals={vi.fn()} />);
  const tasks = (await screen.findByText('Catalogue 7')).closest('div')!;
  expect(within(tasks).getByText('Older routed request')).toBeVisible();
  // A catalogue request Finance cannot act on yet is not a Finance task.
  expect(screen.queryByText('Catalogue 8')).not.toBeInTheDocument();
  expect(screen.getByText('Junior School', { exact: false })).toBeVisible();
});
