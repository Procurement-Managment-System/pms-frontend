import { act, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { purchaseOrdersApi } from '../api/procurement/purchaseOrders.ts';
import { evaluationsApi } from '../api/procurement/evaluations.ts';
import { notificationsApi } from '../api/activity/notifications.ts';
import { externalApprovalsApi } from '../api/procurement/externalApprovals.ts';
import { suppliersApi } from '../api/suppliers.ts';
import { ProcurementOfficerDashboard } from './ProcurementOfficerDashboard.tsx';

vi.mock('recharts', () => Object.fromEntries(
  ['Bar', 'BarChart', 'CartesianGrid', 'Cell', 'ResponsiveContainer', 'Tooltip', 'XAxis', 'YAxis'].map((name) => [name, () => null]),
));
vi.mock('../components/layout/OverviewCharts.tsx', () => ({ OverviewGauge: () => null, OverviewStatusChart: () => null }));

const request = {
  id: 10, title: 'Medical supplies', status: 'APPROVED', updated_at: '2026-11-23T10:00:00Z',
  created_at: '2026-11-23T10:00:00Z', department_name: 'Health',
  items: [{ id: 1, quantity: 3, unit_price: '12000' }, { id: 2, quantity: 2, unit_price: '3000' }],
} as RequisitionRecord;

describe('Procurement estimates', () => {
  beforeEach(() => {
    vi.spyOn(suppliersApi, 'listActive').mockResolvedValue([]);
    vi.spyOn(purchaseOrdersApi, 'list').mockResolvedValue([]);
    vi.spyOn(evaluationsApi, 'listSolicitations').mockResolvedValue([]);
    vi.spyOn(evaluationsApi, 'listEvaluations').mockResolvedValue([]);
    vi.spyOn(notificationsApi, 'list').mockResolvedValue([]);
    vi.spyOn(externalApprovalsApi, 'list').mockResolvedValue([]);
  });

  it('opens Bid Evaluation for the row that was clicked, not the first requisition', async () => {
    vi.spyOn(requisitionsApi, 'listApproved').mockResolvedValue([{ ...request, sourcing_status: 'APPROVED' }]);
    vi.spyOn(evaluationsApi, 'listSolicitations').mockResolvedValue([{ id: 7, requisition: 10, effective_status: 'CLOSED' } as Awaited<ReturnType<typeof evaluationsApi.listSolicitations>>[number]]);
    vi.spyOn(evaluationsApi, 'listEvaluations').mockResolvedValue([{ id: 3, requisition: 10, recommendation: 'award' } as Awaited<ReturnType<typeof evaluationsApi.listEvaluations>>[number]]);
    const onOpenStage = vi.fn();
    render(<ProcurementOfficerDashboard navigate={vi.fn()} onOpenStage={onOpenStage} />);
    (await screen.findByRole('button', { name: /Track CFO decision for/ })).click();
    expect(onOpenStage).toHaveBeenCalledWith('Award', 10);
  });

  it('opens the clicked requisition itself instead of the list', async () => {
    vi.spyOn(requisitionsApi, 'listApproved').mockResolvedValue([request]);
    const navigate = vi.fn();
    const onViewRequest = vi.fn();
    render(<ProcurementOfficerDashboard navigate={navigate} onViewRequest={onViewRequest} />);
    (await screen.findByRole('button', { name: 'Medical supplies' })).click();
    expect(onViewRequest).toHaveBeenCalledWith(10);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('shows saved line values when the list API omits its total', async () => {
    vi.spyOn(requisitionsApi, 'listApproved').mockResolvedValue([request]);
    render(<ProcurementOfficerDashboard navigate={vi.fn()} />);
    expect(await screen.findByText('UGX 42,000')).toBeVisible();
  });

  it('uses the total returned by the API', async () => {
    vi.spyOn(requisitionsApi, 'listApproved').mockResolvedValue([{ ...request, estimated_total: '50000' }]);
    render(<ProcurementOfficerDashboard navigate={vi.fn()} />);
    expect(await screen.findByText('UGX 50,000')).toBeVisible();
    expect(screen.queryByText('UGX 42,000')).not.toBeInTheDocument();
  });

  it('refreshes the dashboard when requisitions change', async () => {
    const list = vi.spyOn(requisitionsApi, 'listApproved')
      .mockResolvedValueOnce([request])
      .mockResolvedValueOnce([{ ...request, estimated_total: '50000' }]);
    render(<ProcurementOfficerDashboard navigate={vi.fn()} />);
    expect(await screen.findByText('UGX 42,000')).toBeVisible();
    act(() => window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path: '/api/requisitions/10/' } })));
    await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('UGX 50,000')).toBeVisible();
  });

  it('keeps the estimate unknown when a line has no price', async () => {
    vi.spyOn(requisitionsApi, 'listApproved').mockResolvedValue([{
      ...request, items: [{ ...request.items[0], unit_price: null }],
    }]);
    render(<ProcurementOfficerDashboard navigate={vi.fn()} />);
    const row = (await screen.findByText('Medical supplies')).closest('tr');
    expect(row).not.toBeNull();
    expect(within(row!).getByText('—')).toBeVisible();
  });

  it('shows a catalogue follow-on request under its school instead of no department', async () => {
    vi.spyOn(requisitionsApi, 'listApproved').mockResolvedValue([{ ...request, department_name: null, campus: 'Junior School' } as unknown as RequisitionRecord]);
    render(<ProcurementOfficerDashboard navigate={vi.fn()} />);
    const row = (await screen.findByText('Medical supplies')).closest('tr');
    expect(within(row!).getByText('Junior School')).toBeVisible();
  });
});
