import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RequisitionRecord, RequisitionTracking } from '../api/requisitions/requisitions.ts';
import RequestDetailsPage from './RequestDetailsPage.tsx';

const requisitionsApi = vi.hoisted(() => ({
  get: vi.fn(),
  getVisible: vi.fn(),
  getReview: vi.fn(),
  tracking: vi.fn(),
  approvalHistory: vi.fn(),
  getWorkflowRoute: vi.fn(),
}));
vi.mock('../api/requisitions/requisitions.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  requisitionsApi,
}));
vi.mock('../components/Requests/RequestMessages.tsx', () => ({ RequestMessages: () => null }));

const record = {
  id: 42,
  title: 'Laboratory reagents',
  status: 'SUBMITTED',
  department_name: 'Science',
  requester_name: 'Ann',
  items: [],
  attachments: [],
  comments: '',
  submitted_at: '2026-11-20T10:00:00Z',
  updated_at: '2026-11-20T10:00:00Z',
  workflow_route: null,
} as unknown as RequisitionRecord;
const tracking = {
  status: 'SUBMITTED',
  needs_changes: false,
  latest_review: null,
  pending_approvers: [],
  reviews: [
    {
      id: 1,
      decision: 'approved',
      decision_display: 'Approved',
      comment: 'Budget confirmed.',
      reviewer: 2,
      reviewer_name: 'Budget Holder',
      created_at: '2026-11-20T12:00:00Z',
    },
  ],
} as unknown as RequisitionTracking;

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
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

    render(
      <RequestDetailsPage
        requestId="42"
        onBack={vi.fn()}
        onEditReturned={vi.fn()}
        reviewMode
        showApprovalHistory
        isReviewer
      />,
    );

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

    render(
      <RequestDetailsPage requestId="42" onBack={vi.fn()} onEditReturned={vi.fn()} reviewMode />,
    );
    expect((await screen.findAllByText('Laboratory reagents')).length).toBeGreaterThan(0);
    expect(await screen.findByText('No comments were added to this request.')).toBeInTheDocument();
  });
});

describe('Requester requisition details', () => {
  beforeEach(() => {
    Object.values(requisitionsApi).forEach((fn) => fn.mockReset());
    requisitionsApi.get.mockResolvedValue({
      ...record,
      required_date: '2026-12-10',
      estimated_total: 500000,
      justification: 'Keep the clinic stocked.',
      can_review: true,
    });
    requisitionsApi.tracking.mockResolvedValue(tracking);
  });

  it('uses the approver summary without exposing reviewer actions, notes or budgets', async () => {
    const back = vi.fn();
    render(
      <RequestDetailsPage
        requesterView
        requestId="42"
        onBack={back}
        onEditReturned={vi.fn()}
        canReview
        canReturn
        showApprovalHistory
      />,
    );
    const summary = await screen.findByRole('region', { name: 'Requisition summary' });
    expect(within(summary).getByText('Requisition date')).toBeVisible();
    expect(within(summary).getByText('10 Dec 2026')).toBeVisible();
    expect(within(summary).getByText('UGX 500,000')).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Approval progress' })).toBeVisible();
    expect(screen.getByText('Keep the clinic stocked.')).toBeVisible();
    for (const label of ['Notes & Activity', 'Budget Information', 'Item budget details'])
      expect(screen.queryByRole('heading', { name: label })).not.toBeInTheDocument();
    for (const label of ['Approve', 'Decline', 'Request Changes', 'Add Note'])
      expect(screen.queryByRole('button', { name: label, exact: true })).not.toBeInTheDocument();
    expect(requisitionsApi.approvalHistory).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'My requests', exact: true }));
    expect(back).toHaveBeenCalledOnce();
  });

  it('shows the actual pending approver names returned by legacy tracking', async () => {
    requisitionsApi.tracking.mockResolvedValue({
      ...tracking, current_level_name: 'Finance', pending_approvers: [{id: 12, name: 'Alex Finance'}],
    });
    render(
      <RequestDetailsPage requesterView requestId="42" onBack={vi.fn()} onEditReturned={vi.fn()} />,
    );
    expect(await screen.findByText('Alex Finance')).toBeVisible();
    expect(screen.getByText('Pending approvers:')).toBeVisible();
  });

  it('renders the request while tracking is pending and tolerates unavailable prices and documents', async () => {
    const pending = deferred<RequisitionTracking>();
    requisitionsApi.tracking.mockReturnValue(pending.promise);
    requisitionsApi.get.mockResolvedValue({
      ...record,
      attachments: undefined,
      items: [{ id: 1, custom_name: 'Medical tape', quantity: 2, unit_price: null }],
      estimated_total: null,
    });
    render(
      <RequestDetailsPage requesterView requestId="42" onBack={vi.fn()} onEditReturned={vi.fn()} />,
    );
    await screen.findByText('Medical tape');
    expect(screen.getAllByText('Not available').length).toBeGreaterThan(0);
    expect(screen.getByText('Supporting documents are not available on this page.')).toBeVisible();
    pending.resolve(tracking);
  });

  it('keeps a returned reason and its permitted resubmission action without an activity feed', async () => {
    const edit = vi.fn();
    requisitionsApi.get.mockResolvedValue({
      ...record,
      status: 'RETURNED_FOR_REVISION',
      return_reason: 'Please correct the quantities.',
      can_edit: true,
    });
    render(
      <RequestDetailsPage requesterView requestId="42" onBack={vi.fn()} onEditReturned={edit} />,
    );
    await screen.findByText('Please correct the quantities.');
    await userEvent.click(screen.getByRole('button', { name: 'Make changes and resubmit' }));
    expect(edit).toHaveBeenCalledWith(42);
    expect(screen.queryByRole('heading', { name: 'Documents & comments' })).not.toBeInTheDocument();
  });

  it('retains Finance/Reviewer review controls when requesterView is not enabled', async () => {
    requisitionsApi.getReview.mockResolvedValue({ ...record, can_review: true });
    render(
      <RequestDetailsPage
        requestId="42"
        approvalReviewDesign
        reviewMode
        canReview
        canReturn
        onBack={vi.fn()}
        onEditReturned={vi.fn()}
      />,
    );
    expect(await screen.findByRole('button', { name: 'Approve', exact: true })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Decline', exact: true })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Budget Information' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Item budget details' })).toBeVisible();
  });

  it('shows item budget errors beside only the affected items', async () => {
    requisitionsApi.getReview.mockResolvedValue({ ...record, can_review: true, items: [
      { id: 1, custom_name: 'Backup drives', quantity: 2, budget_details: { cost_centre: 'ICT', start_date: '2026-01-01', end_date: '2026-12-31', allocated: 100, spent: 0, reserved: 0, available: 100, projected_remaining: 50, issue: 'This item exceeds its available budget or quantity.' } },
      { id: 2, custom_name: 'Tape drives', quantity: 1, budget_details: { cost_centre: 'ICT', start_date: '2026-01-01', end_date: '2026-12-31', allocated: 100, spent: 0, reserved: 0, available: 100, projected_remaining: 0, issue: '' } },
    ] });
    render(<RequestDetailsPage requestId="42" approvalReviewDesign reviewMode canReview isReviewer onBack={vi.fn()} onEditReturned={vi.fn()} />);
    const warning = await screen.findByText('This item exceeds its available budget or quantity.');
    expect(warning).toHaveClass('is-error');
    expect(warning.closest('article')).toHaveTextContent('Backup drives');
    expect(screen.getAllByText('This item exceeds its available budget or quantity.')).toHaveLength(1);
  });

  it('places the permitted draft edit action in the page heading without a duplicate action', async () => {
    const edit = vi.fn();
    requisitionsApi.get.mockResolvedValue({
      ...record,
      status: 'DRAFT',
      can_edit: true,
      submitted_at: null,
    });
    render(
      <RequestDetailsPage requesterView requestId="42" onBack={vi.fn()} onEditReturned={edit} />,
    );
    const button = await screen.findByRole('button', { name: 'Edit request' });
    expect(button.closest('header')).not.toBeNull();
    expect(screen.getAllByRole('button', { name: 'Edit request' })).toHaveLength(1);
    await userEvent.click(button);
    expect(edit).toHaveBeenCalledWith(42);
  });

  it('retries a failed requester load with the same owner access and no approval lookup', async () => {
    requisitionsApi.get.mockRejectedValueOnce(new Error('Network interrupted'));
    render(
      <RequestDetailsPage
        requesterView
        requestId="42"
        onBack={vi.fn()}
        onEditReturned={vi.fn()}
        withoutAuth={false}
      />,
    );
    await screen.findByRole('alert');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByRole('region', { name: 'Requisition summary' });
    expect(requisitionsApi.get).toHaveBeenLastCalledWith(42, expect.any(AbortSignal), false);
    expect(requisitionsApi.getReview).not.toHaveBeenCalled();
  });
});
