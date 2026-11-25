import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BudgetApprovalPage } from './BudgetApprovalPage.tsx';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { budgetsApi } from '../api/budgets/budgets.ts';

vi.mock('./RequestDetailsPage.tsx', () => ({ default: ({ onBack }: { onBack: () => void }) => <div><span>Request detail loading</span><button onClick={onBack}>Back to Requests</button></div> }));

const record = { id: 6, title: 'Test request', requester: 1, department: 1, department_name: 'Health', status: 'SUBMITTED', status_display: 'Submitted', current_level_name: 'Budget Holder', can_review: true, items: [], created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' } as RequisitionRecord;

describe('Budget Holder return navigation', () => {
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });
  it.each([{ focusRequestId: 6 }, { openFirstPending: true }])('returns to the queue and does not reopen an automatically selected request', async props => {
    vi.spyOn(requisitionsApi, 'listReview').mockResolvedValue([record]);
    vi.spyOn(requisitionsApi, 'getReview').mockImplementation(() => new Promise(() => {}));
    vi.spyOn(budgetsApi, 'getDepartmentBudget').mockRejectedValue(new Error('Unavailable'));
    render(<BudgetApprovalPage {...props} />);
    const back = await screen.findByRole('button', { name: 'Back to Requests' });
    fireEvent.click(back);
    await waitFor(() => expect(screen.queryByText('Request detail loading')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getAllByText('Test request').length).toBeGreaterThan(0));
    expect(screen.queryByRole('button', { name: 'Back to Requests' })).not.toBeInTheDocument();
  });
});

