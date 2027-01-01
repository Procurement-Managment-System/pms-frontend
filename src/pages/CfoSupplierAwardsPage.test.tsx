import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { CfoSupplierAwardsPage } from './CfoSupplierAwardsPage.tsx';

const api = vi.hoisted(() => ({ list: vi.fn(), create: vi.fn(), finalize: vi.fn(), listEvaluations: vi.fn(), listSolicitations: vi.fn(), listQuotes: vi.fn() }));
vi.mock('../api/procurement/awards.ts', () => ({ awardsApi: api }));
vi.mock('../api/procurement/evaluations.ts', async original => ({ ...await original<object>(), evaluationsApi: api }));

it('keeps tenders separate and lets the CFO decide a split committee result', async () => {
  const tender = { requisition: 42, effective_status: 'CLOSED', invitation_mode: 'OPEN' };
  api.listSolicitations.mockResolvedValue([{ ...tender, id: 1 }, { ...tender, id: 2 }, { ...tender, id: 3, invitation_mode: 'DIRECT' }]);
  const result = { requisition: 42, evaluation_date: '2026-12-01', notes: 'Results', recommendation: 'award' };
  api.listEvaluations.mockResolvedValue([
    { ...result, id: 11, solicitation: 1, source: 'OFFICER', evaluator_name: 'Alice', requisition_title: 'Books', recommended_quote: 10 },
    { ...result, id: 12, solicitation: 2, source: 'COMMITTEE', committee_members: ['Ben', 'Claire'], recommendation: 'review', requisition_title: 'Paper' },
    { ...result, id: 13, solicitation: 3, requisition_title: 'Direct' },
  ]);
  api.listQuotes.mockImplementation(async (id: number) => [{ id: id * 10, supplier_name: 'Same supplier', amount: '50', currency: 'UGX' }]);
  api.list.mockResolvedValue([]);
  api.create.mockResolvedValue({ id: 5, winning_quote: 20, status: 'DRAFT' });
  api.finalize.mockResolvedValue({ id: 5, winning_quote: 20, status: 'FINALIZED' });
  render(<CfoSupplierAwardsPage />);
  expect(await screen.findByText('Procurement officer - Alice')).toBeVisible();
  expect(screen.getByText('Committee - Ben, Claire')).toBeVisible();
  expect(screen.queryByText('Direct')).toBeNull();
  fireEvent.click(screen.getByLabelText('Review Paper'));
  const approve = screen.getByRole('button', { name: 'Approve supplier award' });
  expect(approve).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/Supplier to award/), { target: { value: '20' } });
  expect(approve).toBeDisabled();
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Best offer' } });
  fireEvent.click(approve);
  await waitFor(() => expect(api.finalize).toHaveBeenCalledWith(2, 5, undefined));
  expect(api.create).toHaveBeenCalledWith(2, { winning_quote: 20, bid_evaluation: 12, justification: 'Best offer' });
});

function chalkAward(budget: Record<string, unknown>) {
  api.listSolicitations.mockResolvedValue([{ id: 4, requisition: 13, effective_status: 'CLOSED', invitation_mode: 'INVITED' }]);
  api.listEvaluations.mockResolvedValue([{ id: 1, solicitation: 4, requisition: 13, requisition_title: 'Chalk', source: 'COMMITTEE',
    committee_members: ['Afasha'], recommendation: 'review', evaluation_date: '2026-12-31', notes: 'Members differed.' }]);
  api.listQuotes.mockResolvedValue([
    { id: 1, supplier_name: 'Eric Electronics', amount: '25000', currency: 'UGX' },
    { id: 2, supplier_name: 'Afasha', amount: '20000', currency: 'UGX' },
  ]);
  api.list.mockResolvedValue([{ id: 1, reference: 'AWD-0001', solicitation: 4, requisition: 13, winning_quote: 1, bid_evaluation: 1,
    justification: 'Highest score', status: 'DRAFT', budget_revision_amount: '25000.00', approved_amount: '20000.00', ...budget }]);
  render(<CfoSupplierAwardsPage />);
}

it('explains that an above-budget award is waiting for Finance', async () => {
  chalkAward({ budget_revision_status: 'PENDING' });
  fireEvent.click(await screen.findByLabelText('Review Chalk'));
  expect(screen.getByRole('status')).toHaveTextContent('Waiting for Finance');
  expect(screen.getByText(/Eric Electronics's quote of UGX 25,000 is above the approved UGX 20,000/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Waiting for Finance' })).toBeDisabled();
  expect(screen.getByLabelText(/Supplier to award/)).toBeDisabled();
  expect(screen.getByText(/the committee did not agree/)).toBeVisible();
});

it('lets the CFO finalize once Finance approves the higher amount', async () => {
  chalkAward({ budget_revision_status: 'APPROVED', budget_revision_decided_by_name: 'Finance Officer' });
  api.finalize.mockResolvedValue({ id: 1, winning_quote: 1, status: 'FINALIZED' });
  fireEvent.click(await screen.findByLabelText('Review Chalk'));
  expect(screen.getByText('Finance approved the higher amount')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Finalize supplier award' }));
  await waitFor(() => expect(api.finalize).toHaveBeenCalledWith(4, 1, undefined));
  expect(api.create).not.toHaveBeenCalledWith(4, expect.anything());
});
