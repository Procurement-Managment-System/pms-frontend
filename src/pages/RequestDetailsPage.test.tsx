import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RequisitionRecord, RequisitionTracking } from '../api/requisitions/requisitions.ts';
import RequestDetailsPage from './RequestDetailsPage.tsx';

const requisitionsApi = vi.hoisted(() => ({
  get: vi.fn(), getVisible: vi.fn(), getReview: vi.fn(), tracking: vi.fn(), approvalHistory: vi.fn(), getWorkflowRoute: vi.fn(),
}));
vi.mock('../api/requisitions/requisitions.ts', async (importOriginal) => ({ ...(await importOriginal<object>()), requisitionsApi }));
vi.mock('../components/Requests/RequestMessages.tsx', () => ({ RequestMessages: () => null }));

const record = {
  id: 42, title: 'Laboratory reagents', status: 'SUBMITTED', department_name: 'Science', requester_name: 'Ann', items: [], attachments: [],
  comments: '', submitted_at: '2026-11-20T10:00:00Z', updated_at: '2026-11-20T10:00:00Z', workflow_route: null,
} as unknown as RequisitionRecord;
const tracking = {
  status: 'SUBMITTED', needs_changes: false, latest_review: null, pending_approvers: [],
  reviews: [{ id: 1, decision: 'approved', decision_display: 'Approved', comment: 'Budget confirmed.', reviewer: 2, reviewer_name: 'Budget Holder', created_at: '2026-11-20T12:00:00Z' }],
} as unknown as RequisitionTracking;

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

describe('RequestDetailsPage loading', () => {
  beforeEach(() => Object.values(requisitionsApi).forEach((fn) => fn.mockReset()));

  it('shows the request before its tracking history arrives, and loads the approval history at the same time', async () => {
    const slowTracking = deferred<RequisitionTracking>();
    const slowHistory = deferred<never>();
    requisitionsApi.getReview.mockResolvedValue(record);
    requisitionsApi.tracking.mockReturnValue(slowTracking.promise);
    requisitionsApi.approvalHistory.mockReturnValue(slowHistory.promise);

    render(<RequestDetailsPage requestId="42" onBack={vi.fn()} onEditReturned={vi.fn()} reviewMode showApprovalHistory isDepartmentHead />);

    // All three start together; the approval history no longer waits for the request.
    expect(requisitionsApi.getReview).toHaveBeenCalledTimes(1);
    expect(requisitionsApi.tracking).toHaveBeenCalledTimes(1);
    expect(requisitionsApi.approvalHistory).toHaveBeenCalledTimes(1);

    expect((await screen.findAllByText('Laboratory reagents')).length).toBeGreaterThan(0);
    expect(screen.getByText('Loading review comments…')).toBeInTheDocument();
    expect(screen.queryByText('No comments were added to this request.')).not.toBeInTheDocument();

    slowTracking.resolve(tracking);
    expect(await screen.findByText('Budget confirmed.')).toBeInTheDocument();
    expect(screen.queryByText('Loading review comments…')).not.toBeInTheDocument();
  });

  it('still shows the request when the tracking history fails', async () => {
    requisitionsApi.getReview.mockResolvedValue(record);
    requisitionsApi.tracking.mockRejectedValue(new Error('timeout'));
    requisitionsApi.approvalHistory.mockResolvedValue({ requisition_id: 42, history: [] });
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    render(<RequestDetailsPage requestId="42" onBack={vi.fn()} onEditReturned={vi.fn()} reviewMode />);
    expect((await screen.findAllByText('Laboratory reagents')).length).toBeGreaterThan(0);
    expect(await screen.findByText('No comments were added to this request.')).toBeInTheDocument();
  });
});
