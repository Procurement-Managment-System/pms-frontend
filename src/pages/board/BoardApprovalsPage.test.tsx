import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  normalizeRequisition,
  type RequisitionRecord,
} from '../../api/requisitions/requisitions.ts';
import { DepartmentHeadApprovalsPage } from '../DepartmentHeadApprovalsPage.tsx';
import type { ApprovalQueueSource } from '../../utils/approvalQueue.ts';
import { AccessProvider } from '../../access/AccessContext.tsx';
import { roleProfiles } from '../../access/roleProfiles.ts';

const record = (id: number, extra: Partial<RequisitionRecord> = {}) => ({
  ...normalizeRequisition({
    id,
    title: `Request ${id}`,
    status: 'SUBMITTED',
    submitted_at: '2026-11-20T08:00:00Z',
    items: [],
  }),
  can_review: true,
  can_return: false,
  ...extra,
});

function fakeSource(records: RequisitionRecord[]) {
  return {
    list: vi.fn(async () => records),
    searchOnServer: false,
    approve: vi.fn(async (id: number) => ({
      ...records.find((item) => item.id === id)!,
      can_review: false,
    })),
    reject: vi.fn(async (id: number) => ({
      ...records.find((item) => item.id === id)!,
      status: 'REJECTED' as const,
      can_review: false,
    })),
    returnForRevision: vi.fn(async () => {
      throw new Error('not used');
    }),
  } satisfies ApprovalQueueSource;
}

function renderScreen(
  source: ApprovalQueueSource,
  onReviewRequest = vi.fn(),
  returnUnavailableHint?: string,
) {
  render(
    <AccessProvider value={{ profile: roleProfiles.reviewer, isDevelopmentPreview: false }}>
      <DepartmentHeadApprovalsPage
        onReviewRequest={onReviewRequest}
        source={source}
        returnUnavailableHint={returnUnavailableHint}
        renderFrame={(content) => <div className="approvals-workspace">{content}</div>}
      />
    </AccessProvider>,
  );
  return onReviewRequest;
}

describe('Reviewer approvals screen', () => {
  it('loads the queue from the given source and opens a request with the eye icon', async () => {
    const source = fakeSource([record(7)]);
    const onReviewRequest = renderScreen(source);
    await userEvent.click(await screen.findByRole('button', { name: 'View PR-0007' }));
    expect(onReviewRequest).toHaveBeenCalledWith(7);
    expect(source.list).toHaveBeenCalledWith('', expect.any(AbortSignal));
  });

  it('forwards to the Approver through the existing confirmation dialog and source endpoint', async () => {
    const source = fakeSource([record(7)]);
    renderScreen(source);
    await userEvent.click(await screen.findByRole('button', { name: 'Forward to Approver PR-0007' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Forward to Approver' });
    await userEvent.type(within(dialog).getByRole('textbox'), 'Within plan');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Forward to Approver' }));
    await waitFor(() => expect(source.approve).toHaveBeenCalledWith(7, 'Within plan'));
    expect(source.reject).not.toHaveBeenCalled();
  });

  it('rejects with a reason through the two-step decline dialog', async () => {
    const source = fakeSource([record(8)]);
    renderScreen(source);
    await userEvent.click(await screen.findByRole('button', { name: 'Reject PR-0008' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Decline Requisition' });
    await userEvent.type(
      within(dialog).getByRole('textbox'),
      'Not in the strategic plan for this year.',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Continue' }));
    expect(source.reject).not.toHaveBeenCalled();
    const confirm = screen.getByRole('alertdialog', { name: /^Decline .+\?$/ });
    expect(within(confirm).getByText('Not in the strategic plan for this year.')).toBeVisible();
    await userEvent.click(within(confirm).getByRole('button', { name: 'Decline requisition' }));
    await waitFor(() =>
      expect(source.reject).toHaveBeenCalledWith(8, 'Not in the strategic plan for this year.'),
    );
  });

  it('shows the return icon as unavailable when the role cannot return requests', async () => {
    const source = fakeSource([record(9)]);
    renderScreen(source, vi.fn(), 'Return for clarification is not available to the Board yet');
    const returnIcon = await screen.findByRole('button', { name: 'Return PR-0009' });
    expect(returnIcon).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(returnIcon);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(source.returnForRevision).not.toHaveBeenCalled();
  });

  it('hides the return icon when the role has no return and no reason is given', async () => {
    renderScreen(fakeSource([record(10)]));
    await screen.findByRole('button', { name: 'Forward to Approver PR-0010' });
    expect(screen.queryByRole('button', { name: 'Return PR-0010' })).not.toBeInTheDocument();
  });
});
