import { render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { normalizeRequisition } from '../api/requisitions/requisitions.ts';
import { ReviewerApprovalsPage } from './ReviewerApprovalsPage.tsx';
import type { ApprovalQueueSource } from '../utils/approvalQueue.ts';
import { AccessProvider } from '../access/AccessContext.tsx';
import { roleProfiles } from '../access/roleProfiles.ts';

vi.mock('../hooks/useApiCollection.ts', () => ({
  useApiCollection: (path: string) => ({
    records: path.includes('decisions') ? [] : [{
      id: 1, title: 'Fridge', requester: 3, status: 'SUBMITTED', requester_name: 'General User',
      destination: 'Greenhill International', required_date: '2026-12-31', total: '0.00', revision: 1, groups: [],
      review_tasks: [{ id: 1, group: 1, revision: 1, status: 'OPEN', reviewer_category: null, department: null,
        line_ids: [5], claimed_by: null, claimed_by_name: null, can_claim: true, can_decide: false, reason: '' }],
      higher_approvals: [],
    }],
    loading: false, error: '', reload: vi.fn(),
  }),
}));

const source = (records: ReturnType<typeof normalizeRequisition>[]) => ({
  list: vi.fn(async () => records), searchOnServer: false,
  approve: vi.fn(), reject: vi.fn(), returnForRevision: vi.fn(),
}) as unknown as ApprovalQueueSource;

const renderPage = (queue: ApprovalQueueSource) => render(
  <AccessProvider value={{ profile: roleProfiles.reviewer, isDevelopmentPreview: false }}>
    <ReviewerApprovalsPage catalogueTable onReviewRequest={vi.fn()} source={queue}
      renderFrame={(content) => <div>{content}</div>} />
  </AccessProvider>,
);

it('lists requisitions in one table and hides the empty older department queue', async () => {
  const queue = source([]);
  renderPage(queue);
  expect(screen.getByRole('region', { name: 'Requisitions' })).toBeVisible();
  expect(screen.getByRole('row', { name: /Fridge.*REQ-0001.*Waiting for you · not claimed/ })).toBeVisible();
  await waitFor(() => expect(queue.list).toHaveBeenCalled());
  await waitFor(() => expect(screen.queryByText('Department requests (older workflow)')).not.toBeInTheDocument());
});

it('still shows the older queue while it has requests', async () => {
  renderPage(source([normalizeRequisition({ id: 7, title: 'Old request', status: 'SUBMITTED', items: [] })]));
  expect(await screen.findByText('Department requests (older workflow)')).toBeVisible();
});
