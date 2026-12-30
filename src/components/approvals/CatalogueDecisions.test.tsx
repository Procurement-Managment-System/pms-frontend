import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { ApiError, request } from '../../api/client.ts';
import { normalizeRequisition } from '../../api/requisitions/requisitions.ts';
import type { CatalogueWorkflowSummary } from '../../api/requisitions/catalogueWorkflow.ts';
import { hasCatalogueDecisions } from '../../utils/catalogueDecisions.ts';
import { CatalogueDecisionQueue } from './CatalogueDecisionQueue.tsx';
import { CatalogueDecisions } from './CatalogueDecisions.tsx';

vi.mock('../../api/client.ts', async (original) => ({
  ...(await original<typeof import('../../api/client.ts')>()),
  request: vi.fn(),
}));

type Task = CatalogueWorkflowSummary['review_tasks'][number];
type Group = CatalogueWorkflowSummary['groups'][number];
type Stage = CatalogueWorkflowSummary['higher_approvals'][number];

const task = (changes: Partial<Task> = {}): Task => ({
  id: 30, group: 20, revision: 2, status: 'OPEN', reviewer_category: 1, department: 1,
  line_ids: [10], claimed_by: null, claimed_by_name: null, can_claim: false, can_decide: false,
  reason: '', ...changes,
});
const group = (changes: Partial<Group> = {}): Group => ({
  id: 20, revision: 2, procurement_class: 'academic', status: 'REVIEW', line_ids: [10],
  approver: 3, reason: '', reserved_amount: '4500', fulfilment_request: null,
  can_correct: false, can_decide: false, ...changes,
});
const stage = (changes: Partial<Stage> = {}): Stage => ({
  id: 40, revision: 2, level: 5, name: 'CFO', status: 'PENDING', required_approvals: 2,
  can_decide: false, ...changes,
});
const workflow = (changes: Partial<CatalogueWorkflowSummary> = {}): CatalogueWorkflowSummary => ({
  revision: 2, groups: [group()], review_tasks: [task()], higher_approvals: [stage()], ...changes,
});
const raw = (summary: CatalogueWorkflowSummary) => ({
  id: 7, title: 'Classroom tablets', routing_mode: 'catalogue' as const, status: 'SUBMITTED' as const,
  requester_name: 'A Requester', estimated_total: '9000',
  items: [
    { id: 10, catalogue_item: 1, item_name: 'Tablet', quantity: 2, unit: 'Each' },
    { id: 11, catalogue_item: 2, item_name: 'Office chair', quantity: 1, unit: 'Each' },
  ],
  catalogue_workflow: summary,
});
const record = (summary: CatalogueWorkflowSummary) =>
  normalizeRequisition(raw(summary) as Parameters<typeof normalizeRequisition>[0]);

beforeEach(() => {
  vi.mocked(request).mockReset();
  vi.mocked(request).mockResolvedValue({});
});

it('shows nothing when the server allows no action', () => {
  const { container } = render(<CatalogueDecisions record={record(workflow())} />);
  expect(container).toBeEmptyDOMElement();
});

it('asks a reviewer to claim first, without showing amounts or other items', async () => {
  const onChanged = vi.fn();
  render(
    <CatalogueDecisions
      record={record(workflow({ review_tasks: [task({ can_claim: true })] }))}
      onChanged={onChanged}
    />,
  );
  expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
  expect(screen.getByText(/Tablet/)).toBeInTheDocument();
  expect(screen.queryByText(/Office chair/)).not.toBeInTheDocument();
  expect(screen.queryByText(/4,500|9,000/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Claim review' }));
  await waitFor(() => expect(onChanged).toHaveBeenCalledOnce());
  expect(request).toHaveBeenCalledWith(
    '/api/requisitions/catalogue-review-tasks/30/claim/', { method: 'POST' },
  );
});

it.each([
  ['review', workflow({ review_tasks: [task({ can_claim: true, can_decide: true })] }), 'catalogue-review-tasks/30'],
  ['group', workflow({ groups: [group({ can_decide: true })] }), 'catalogue-approval-groups/20'],
  ['higher', workflow({ higher_approvals: [stage({ can_decide: true })] }), 'catalogue-escalations/40'],
])('sends a %s approval to its own endpoint with the current revision', async (_kind, summary, path) => {
  const onChanged = vi.fn();
  render(<CatalogueDecisions record={record(summary)} onChanged={onChanged} />);
  fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Approve' }));
  await waitFor(() => expect(onChanged).toHaveBeenCalledOnce());
  expect(request).toHaveBeenCalledWith(`/api/requisitions/${path}/decision/`, {
    method: 'POST', body: JSON.stringify({ action: 'approve', reason: '', revision: 2 }),
  });
});

it.each([['Send back', 'Send back for changes', 'return'], ['Reject', 'Reject', 'reject']])(
  'requires a reason to %s',
  async (button, confirm, action) => {
    render(<CatalogueDecisions record={record(workflow({ groups: [group({ can_decide: true })] }))} />);
    fireEvent.click(screen.getByRole('button', { name: button }));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByRole('button', { name: confirm })).toBeDisabled();
    fireEvent.change(dialog.getByLabelText('Reason'), { target: { value: 'Wrong size' } });
    fireEvent.click(dialog.getByRole('button', { name: confirm }));
    await waitFor(() =>
      expect(request).toHaveBeenCalledWith('/api/requisitions/catalogue-approval-groups/20/decision/', {
        method: 'POST', body: JSON.stringify({ action, reason: 'Wrong size', revision: 2 }),
      }),
    );
  },
);

it('reloads when someone else changed the request, but keeps the dialog open for other errors', async () => {
  const onChanged = vi.fn();
  render(
    <CatalogueDecisions record={record(workflow({ groups: [group({ can_decide: true })] }))} onChanged={onChanged} />,
  );
  const approve = () =>
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Approve' }));
  fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
  vi.mocked(request).mockRejectedValueOnce(new ApiError('Budget closed', 400));
  approve();
  expect(await screen.findByText('Budget closed')).toBeInTheDocument();
  expect(onChanged).not.toHaveBeenCalled();
  vi.mocked(request).mockRejectedValueOnce(new ApiError('Changed', 409));
  approve();
  await waitFor(() => expect(onChanged).toHaveBeenCalledOnce());
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

it('lists only actionable requests and updates after a decision', async () => {
  let summary = workflow({ groups: [group({ can_decide: true })] });
  vi.mocked(request).mockImplementation(async (path) => {
    if (path.endsWith('/decision/')) {
      summary = workflow();
      return {};
    }
    if (path.startsWith('/api/requisitions/catalogue-workflow/'))
      return [
        { id: 7, title: 'Classroom tablets', requester: 1, status: 'SUBMITTED', ...summary },
        { id: 8, title: 'Someone else', requester: 1, status: 'SUBMITTED', ...workflow() },
      ];
    return raw(summary);
  });
  render(<CatalogueDecisionQueue />);
  fireEvent.click(await screen.findByRole('button', { name: 'Open REQ-0007' }));
  expect(screen.queryByText(/Someone else/)).not.toBeInTheDocument();
  expect(await screen.findByText('A Requester')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
  const dialogs = screen.getAllByRole('dialog');
  fireEvent.click(within(dialogs[dialogs.length - 1]).getByRole('button', { name: 'Approve' }));
  expect(await screen.findByText(/You have nothing to decide on this request\./)).toBeInTheDocument();
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Open REQ-0007' })).not.toBeInTheDocument(),
  );
});

it('adds the queue to approval pages only', () => {
  expect(hasCatalogueDecisions('cfo', 'Approval')).toBe(true);
  expect(hasCatalogueDecisions('budget-holder', 'Approval queue')).toBe(true);
  expect(hasCatalogueDecisions('procurement-officer', 'Dashboard')).toBe(false);
  expect(hasCatalogueDecisions('procurement-officer', 'Requisitions')).toBe(true);
  expect(hasCatalogueDecisions('budget-holder', 'Dashboard')).toBe(false);
  expect(hasCatalogueDecisions('general-user', 'Dashboard')).toBe(false);
});
