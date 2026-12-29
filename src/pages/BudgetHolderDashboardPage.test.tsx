import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { notificationsApi, type NotificationRecord } from '../api/activity/notifications.ts';
import type { BudgetHolderOverview } from '../api/budgets/budgetHolderOverview.ts';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { BudgetHolderDashboardPage } from './BudgetHolderDashboardPage.tsx';

const overviewMock = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('../api/budgets/budgetHolderOverview.ts', () => ({ getBudgetHolderOverview: overviewMock.get }));
const queueMock = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock('../hooks/useApiCollection.ts', () => ({ listRecords: queueMock.list }));

const totals = { allocated: '516600000.00', pending: '0.00', committed: '120000000.00', spent: '80000000.00', available: '316600000.00' };
const overview: BudgetHolderOverview = {
  ...totals, financial_year: null, available_years: [], currency: 'UGX',
  departments: [
    { allocated: '400000000.00', pending: '0.00', committed: '100000000.00', spent: '50000000.00', available: '250000000.00', department: { id: 3, name: 'Sciences' }, has_budget: true },
    { allocated: '116600000.00', pending: '0.00', committed: '20000000.00', spent: '30000000.00', available: '66600000.00', department: { id: 4, name: 'Humanities' }, has_budget: true },
  ],
};

function request(id: number, status: string, canReview: boolean, updated: string): RequisitionRecord {
  return {
    id, title: `Request ${id}`, status, status_display: status.charAt(0) + status.slice(1).toLowerCase(), can_review: canReview,
    department_name: 'Sciences', requester_name: 'Amina Nakato', items: [], estimated_total: '1000.00',
    created_at: updated, updated_at: updated, submitted_at: updated,
  } as unknown as RequisitionRecord;
}
const requests = [
  request(1, 'SUBMITTED', true, '2026-11-20T09:00:00Z'),
  request(2, 'SUBMITTED', true, '2026-11-22T09:00:00Z'),
  request(3, 'SUBMITTED', false, '2026-11-21T09:00:00Z'),
  request(4, 'DELIVERED', false, '2026-11-19T09:00:00Z'),
  request(5, 'REJECTED', false, '2026-11-18T09:00:00Z'),
];
const alert = (id: number, read: boolean, relatedType = 'configuration.BudgetItem', event = 'budget_exhaustion'): NotificationRecord => ({
  id, event, title: `Alert ${id}`, message: 'Reagents · Main: 92% used or reserved.', related_type: relatedType,
  related_id: '7', is_read: read, created_at: '2026-11-23T09:00:00Z',
});

const props = () => ({ onOpenBudgets: vi.fn(), onOpenApprovalQueue: vi.fn(), onOpenRequest: vi.fn(), onViewRequest: vi.fn(), onOpenNotifications: vi.fn() });

beforeEach(() => {
  overviewMock.get.mockResolvedValue(overview);
  queueMock.list.mockResolvedValue([]);
  vi.spyOn(requisitionsApi, 'listReview').mockResolvedValue(requests);
  vi.spyOn(notificationsApi, 'list').mockResolvedValue([alert(1, false), alert(2, true), alert(3, false, 'requisitions.requisition', 'approval_request')]);
});
afterEach(() => vi.restoreAllMocks());

it('counts only requests waiting for this Budget Holder and opens the approval queue', async () => {
  const handlers = props();
  render(<BudgetHolderDashboardPage {...handlers} />);
  const card = await screen.findByRole('button', { name: /Pending approvals\s*2/ });
  await userEvent.click(card);
  expect(handlers.onOpenApprovalQueue).toHaveBeenCalledOnce();
});

it('shows the scoped budget totals and opens the matching Budget availability tab', async () => {
  const handlers = props();
  render(<BudgetHolderDashboardPage {...handlers} />);
  await userEvent.click(await screen.findByRole('button', { name: /Budget remaining\s*UGX 316,600,000/ }));
  await userEvent.click(screen.getByRole('button', { name: /Budget allocated\s*UGX 516,600,000/ }));
  await userEvent.click(screen.getByRole('button', { name: /Committed budget\s*UGX 120,000,000/ }));
  expect(handlers.onOpenBudgets.mock.calls.map(([tab]) => tab)).toEqual(['Available Budget', 'Allocated Budget', 'Committed Budget']);
});

it('adds every request status into the total', async () => {
  render(<BudgetHolderDashboardPage {...props()} />);
  const legend = await screen.findByText('Awaiting you');
  const items = within(legend.closest('ul')!).getAllByRole('listitem').map((item) => Number(item.querySelector('strong')?.textContent));
  expect(items.reduce((sum, value) => sum + value, 0)).toBe(requests.length);
  expect(screen.getByText(String(requests.length), { selector: '.overview-chart-centre strong' })).toBeVisible();
});

it('lists the unread budget alerts the backend sends, and no other notices', async () => {
  render(<BudgetHolderDashboardPage {...props()} />);
  expect(await screen.findByText('Alert 1')).toBeVisible();
  expect(screen.queryByText('Alert 2')).not.toBeInTheDocument();
  expect(screen.queryByText('Alert 3')).not.toBeInTheDocument();
});

it('keeps the request cards working when budget totals fail, and retries only the totals', async () => {
  overviewMock.get.mockRejectedValueOnce(new Error('offline'));
  render(<BudgetHolderDashboardPage {...props()} />);
  expect(await screen.findByText(/Department spend could not be loaded/)).toBeVisible();
  expect(screen.getByText(/Budget utilisation could not be loaded/)).toBeVisible();
  expect(screen.getByRole('button', { name: /Pending approvals\s*2/ })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Request 2' })).toBeVisible();
  const before = vi.mocked(requisitionsApi.listReview).mock.calls.length;
  await userEvent.click(within(screen.getByText(/Department spend could not be loaded/)).getByRole('button', { name: 'Retry' }));
  await waitFor(() => expect(screen.queryByText(/Department spend could not be loaded/)).not.toBeInTheDocument());
  expect(vi.mocked(requisitionsApi.listReview).mock.calls.length).toBe(before);
});

it('keeps the budget cards working when requests fail', async () => {
  queueMock.list.mockRejectedValueOnce(new Error('offline'));
  render(<BudgetHolderDashboardPage {...props()} />);
  expect(await screen.findByText(/Request status could not be loaded/)).toBeVisible();
  expect(screen.getByText(/Recent requests could not be loaded/)).toBeVisible();
  expect(screen.getByRole('button', { name: /Budget remaining\s*UGX 316,600,000/ })).toBeVisible();
});

it('gives every summary card its helper line', async () => {
  render(<BudgetHolderDashboardPage {...props()} />);
  const summary = await screen.findByRole('region', { name: 'Dashboard summary' });
  for (const [label, helper] of [
    ['Pending approvals', 'Awaiting your review'],
    ['Budget allocated', 'This financial year'],
    ['Committed budget', 'Approved, not yet spent'],
    ['Budget remaining', 'Available to commit'],
  ]) {
    const card = within(summary).getByRole('button', { name: new RegExp(label) });
    expect(within(card).getByText(helper)).toBeVisible();
  }
});

it('opens the approval queue from request status groups', async () => {
  const handlers = props();
  render(<BudgetHolderDashboardPage {...handlers} />);
  await userEvent.click(await screen.findByRole('button', { name: 'Rejected: 1. Open these requests' }));
  await userEvent.click(screen.getByRole('button', { name: 'With other approvers: 1. Open these requests' }));
  expect(handlers.onOpenApprovalQueue).toHaveBeenCalledTimes(2);
});

it('says there are no requests yet instead of drawing an empty ring', async () => {
  vi.mocked(requisitionsApi.listReview).mockResolvedValue([]);
  render(<BudgetHolderDashboardPage {...props()} />);
  expect(await screen.findByText('No requests yet')).toBeVisible();
  expect(screen.queryByRole('img', { name: 'Request status distribution' })).not.toBeInTheDocument();
});

it('shows a loading message for request status', () => {
  vi.mocked(requisitionsApi.listReview).mockReturnValue(new Promise(() => undefined));
  render(<BudgetHolderDashboardPage {...props()} />);
  expect(screen.getByText('Loading request status…')).toBeVisible();
});

it('draws department use from the same rows that add up to the summary cards', async () => {
  render(<BudgetHolderDashboardPage {...props()} />);
  expect(await screen.findByRole('img', { name: 'Sciences: committed UGX 100,000,000, spent UGX 50,000,000' })).toBeVisible();
  expect(screen.getByRole('img', { name: 'Humanities: committed UGX 20,000,000, spent UGX 30,000,000' })).toBeVisible();
  const committed = overview.departments.reduce((sum, row) => sum + Number(row.committed), 0);
  const spent = overview.departments.reduce((sum, row) => sum + Number(row.spent), 0);
  expect([committed, spent]).toEqual([Number(overview.committed), Number(overview.spent)]);
});

it('says no spending is recorded yet when every department is at zero', async () => {
  const zero = { allocated: '1000.00', pending: '0.00', committed: '0.00', spent: '0.00', available: '1000.00' };
  overviewMock.get.mockResolvedValue({ ...overview, ...zero, departments: overview.departments.map((row) => ({ ...row, ...zero })) });
  render(<BudgetHolderDashboardPage {...props()} />);
  expect(await screen.findByText('No spending recorded yet')).toBeVisible();
});

it('shows a loading message for department spend', () => {
  overviewMock.get.mockReturnValue(new Promise(() => undefined));
  render(<BudgetHolderDashboardPage {...props()} />);
  expect(screen.getByText('Loading department spend…')).toBeVisible();
});

it('measures utilisation as committed plus spent, with figures that match the summary cards', async () => {
  render(<BudgetHolderDashboardPage {...props()} />);
  // (120,000,000 + 80,000,000) / 516,600,000 = 38.71…%
  expect(await screen.findByRole('img', { name: '38.7% Used' })).toBeVisible();
  for (const [label, short, full] of [
    ['Spent', 'UGX 80M', 'UGX 80,000,000'],
    ['Committed', 'UGX 120M', 'UGX 120,000,000'],
    ['Allocated', 'UGX 516.6M', 'UGX 516,600,000'],
  ]) {
    const figure = screen.getByTitle(`${label}: ${full}`);
    expect(figure).toHaveTextContent(`${short}${label}`);
  }
  const summary = screen.getByRole('region', { name: 'Dashboard summary' });
  expect(within(summary).getByText('UGX 516,600,000')).toBeVisible();
  expect(within(summary).getByText('UGX 120,000,000')).toBeVisible();
  expect(screen.getByText('Committed, not yet spent')).toBeVisible();
});

it('explains when no budget is assigned instead of showing an empty gauge', async () => {
  overviewMock.get.mockResolvedValue({ ...overview, departments: overview.departments.map((row) => ({ ...row, has_budget: false })) });
  render(<BudgetHolderDashboardPage {...props()} />);
  expect(await screen.findAllByText('No department budget is assigned to you yet.')).toHaveLength(2);
});

it('lists recent requests newest first with initials and the right actions', async () => {
  const handlers = props();
  render(<BudgetHolderDashboardPage {...handlers} />);
  const table = await screen.findByRole('region', { name: 'Recent requests' });
  await screen.findByRole('button', { name: 'Request 2' });
  const titles = within(table).getAllByRole('button', { name: /^Request \d$/ }).map((button) => button.textContent);
  expect(titles).toEqual(['Request 2', 'Request 3', 'Request 1', 'Request 4', 'Request 5']);
  expect(within(table).getAllByRole('img', { name: 'Amina Nakato' })[0]).toHaveTextContent('AN');

  await userEvent.click(within(table).getByRole('button', { name: 'Actions for Request 2' }));
  expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['View', 'Review']);
  await userEvent.click(screen.getByRole('menuitem', { name: 'Review' }));
  expect(handlers.onOpenRequest).toHaveBeenCalledWith(2);

  await userEvent.click(within(table).getByRole('button', { name: 'Actions for Request 3' }));
  expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['View']);
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('menu')).not.toBeInTheDocument();

  await userEvent.click(within(table).getByRole('button', { name: 'Request 4' }));
  expect(handlers.onViewRequest).toHaveBeenCalledWith(4);

  // A request waiting for this holder opens straight into the review, where the decision is made.
  await userEvent.click(within(table).getByRole('button', { name: 'Request 1' }));
  expect(handlers.onOpenRequest).toHaveBeenCalledWith(1);
  expect(handlers.onViewRequest).not.toHaveBeenCalledWith(1);
});

it('says when there are no recent requests', async () => {
  vi.mocked(requisitionsApi.listReview).mockResolvedValue([]);
  render(<BudgetHolderDashboardPage {...props()} />);
  expect(await screen.findByText('No recent requests.')).toBeVisible();
});

it('turns the pending queue into a task that opens your pending requests', async () => {
  const handlers = props();
  render(<BudgetHolderDashboardPage {...handlers} />);
  const tasks = await screen.findByRole('list', { name: 'My tasks' });
  await userEvent.click(within(tasks).getByRole('button', { name: /Review 2 pending requests/ }));
  expect(handlers.onOpenApprovalQueue).toHaveBeenCalledOnce();
  expect(within(tasks).getByText('Alert 1')).toBeVisible();
});

it("says you're all caught up when nothing is waiting", async () => {
  vi.mocked(requisitionsApi.listReview).mockResolvedValue([request(4, 'DELIVERED', false, '2026-11-19T09:00:00Z')]);
  vi.mocked(notificationsApi.list).mockResolvedValue([alert(2, true)]);
  render(<BudgetHolderDashboardPage {...props()} />);
  expect(await screen.findByText("You're all caught up")).toBeVisible();
});

it('keeps the pending task when budget alerts fail, and retries only the alerts', async () => {
  vi.mocked(notificationsApi.list).mockRejectedValueOnce(new Error('offline'));
  render(<BudgetHolderDashboardPage {...props()} />);
  const tasks = await screen.findByRole('list', { name: 'My tasks' });
  expect(within(tasks).getByRole('button', { name: /Review 2 pending requests/ })).toBeVisible();
  await userEvent.click(within(tasks).getByRole('button', { name: 'Retry' }));
  expect(await within(screen.getByRole('list', { name: 'My tasks' })).findByText('Alert 1')).toBeVisible();
});

it('shows a loading message for my tasks', () => {
  vi.mocked(notificationsApi.list).mockReturnValue(new Promise(() => undefined));
  render(<BudgetHolderDashboardPage {...props()} />);
  expect(screen.getByText('Loading your tasks…')).toBeVisible();
});

const catalogueEntry = (id: number, waiting: boolean, submitted: string) => ({
  id, title: `Catalogue ${id}`, requester: 9, requester_name: 'Okello Peter', status: 'SUBMITTED', destination: 'Junior School',
  submitted_at: submitted, total: '250000.00', revision: 1, review_tasks: [], higher_approvals: [], decisions: [], budget: null,
  groups: [{ id: id * 10, revision: 1, procurement_class: 'non_academic', status: 'PENDING', line_ids: [1], approver: null, reason: '',
    reserved_amount: null, fulfilment_request: null, can_correct: false, claimed_by: null, claimed_by_name: null,
    can_claim: waiting, can_decide: false }],
});

it("shows the approver's catalogue requests, counts those waiting for them and opens them in the approval queue", async () => {
  vi.mocked(requisitionsApi.listReview).mockResolvedValue([]);
  vi.mocked(notificationsApi.list).mockResolvedValue([]);
  queueMock.list.mockResolvedValue([catalogueEntry(7, true, '2026-12-28T09:00:00Z'), catalogueEntry(8, false, '2026-12-27T09:00:00Z')]);
  const handlers = props();
  render(<BudgetHolderDashboardPage {...handlers} />);
  const table = await screen.findByRole('region', { name: 'Recent requests' });
  expect(await within(table).findByRole('button', { name: 'Catalogue 7' })).toBeVisible();
  expect(within(table).getByRole('button', { name: 'Catalogue 8' })).toBeVisible();
  const tasks = await screen.findByRole('list', { name: 'My tasks' });
  expect(within(tasks).getByRole('button', { name: /Review 1 pending request/ })).toBeVisible();

  // A catalogue request not waiting for you still opens in the approval queue, not the old details page.
  await userEvent.click(within(table).getByRole('button', { name: 'Catalogue 8' }));
  expect(handlers.onOpenRequest).toHaveBeenCalledWith(8);
  expect(handlers.onViewRequest).not.toHaveBeenCalled();
});

it('still shows catalogue requests when the older review list fails', async () => {
  vi.mocked(requisitionsApi.listReview).mockRejectedValue(new Error('forbidden'));
  queueMock.list.mockResolvedValue([catalogueEntry(7, true, '2026-12-28T09:00:00Z')]);
  render(<BudgetHolderDashboardPage {...props()} />);
  expect(await screen.findByRole('button', { name: 'Catalogue 7' })).toBeVisible();
});
