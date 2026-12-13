import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client.ts';
import type { CommitteeMemberAssignment } from '../api/procurement/committee.ts';
import { EvaluationCommitteeMemberPage } from './EvaluationCommitteePages.tsx';

const committeeMemberApi = vi.hoisted(() => ({ get: vi.fn(), declare: vi.fn(), saveScores: vi.fn(), submit: vi.fn() }));
vi.mock('../api/procurement/committee.ts', async (importOriginal) => ({ ...(await importOriginal<object>()), committeeMemberApi }));

const base: CommitteeMemberAssignment = {
  id: 1, status: 'OPENED', member_name: 'Grace', link_expires_at: '2026-11-25T08:00:00Z', deadline: '2026-11-20T14:00:00Z',
  solicitation: { reference: 'RFQ-000005', title: 'Lab reagents', kind: 'RFQ', closing_at: '2026-11-10T10:00:00Z', instructions: '' },
  requisition: { id: 42, title: 'Lab reagents', required_date: '2026-11-30' }, technical_weight: '60', commercial_weight: '40',
  criteria: [
    { id: 1, section: 'technical', name: 'Meets the specification', weight: '100', guidance: 'Every item matches' },
    { id: 2, section: 'commercial', name: 'Price', weight: '100', guidance: '' },
  ],
  declaration: null, bidders: [{ id: 5, name: 'Medline Supplies' }], quotes: [], scores: [], recommendation: null, submitted_at: null,
};
const quote = { id: 12, reference: 'QT-0012', supplier_name: 'Medline Supplies', amount: '9100000.00', currency: 'UGX', response: 'All in stock.', submitted_at: '2026-11-06T10:00:00Z', valid_until: null, delivery_days: 7, delivery_date: null, delivery_terms: '', payment_terms: 'Net 30', lines: [] };
const declared = { ...base, status: 'IN_PROGRESS' as const, declaration: { status: 'none' as const, details: '', declared_at: '2026-11-11T09:00:00Z' }, quotes: [quote] };

describe('EvaluationCommitteeMemberPage', () => {
  beforeEach(() => Object.values(committeeMemberApi).forEach((fn) => fn.mockReset()));

  it('explains an expired link and when the server is not ready', async () => {
    committeeMemberApi.get.mockRejectedValueOnce(new ApiError('Gone', 410, { code: 'link_expired' }));
    const { unmount } = render(<EvaluationCommitteeMemberPage token="abc" />);
    expect(await screen.findByText('This link has expired')).toBeInTheDocument();
    unmount();
    committeeMemberApi.get.mockRejectedValueOnce(new ApiError('Not found.', 404, undefined));
    render(<EvaluationCommitteeMemberPage token="abc" />);
    expect(await screen.findByText('The committee could not be loaded')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('asks for a declaration before showing the bids, and confirms a recusal', async () => {
    committeeMemberApi.get.mockResolvedValue(base);
    committeeMemberApi.declare.mockResolvedValue({ ...base, status: 'RECUSED', declaration: { status: 'recused', details: 'Family tie', declared_at: '2026-11-11T09:00:00Z' } });
    render(<EvaluationCommitteeMemberPage token="abc" />);
    expect(await screen.findByText('Medline Supplies')).toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Continue to declaration' }));

    await userEvent.click(screen.getByRole('radio', { name: /Yes, I have a link/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Step aside' }));
    expect(screen.getByText('Describe the conflict, for the record.')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Describe the conflict'), 'Family tie');
    await userEvent.click(screen.getByRole('button', { name: 'Step aside' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Step aside' }));
    expect(committeeMemberApi.declare).toHaveBeenCalledWith('abc', { status: 'recused', details: 'Family tie' });
    expect(await screen.findByText('You recused yourself')).toBeInTheDocument();
  });

  it('scores every criterion, then submits a locked evaluation', async () => {
    committeeMemberApi.get.mockResolvedValue(declared);
    committeeMemberApi.saveScores.mockResolvedValue(declared);
    committeeMemberApi.submit.mockResolvedValue({ ...declared, status: 'SUBMITTED', submitted_at: '2026-11-12T10:00:00Z', scores: [{ quote: 12, criterion: 1, score: '80', comment: 'Fits' }, { quote: 12, criterion: 2, score: '90', comment: '' }], recommendation: { decision: 'award', quote: 12, justification: 'Best value.' } });
    render(<EvaluationCommitteeMemberPage token="abc" />);
    expect(await screen.findByText('Required delivery date')).toBeInTheDocument();
    expect(screen.getByText('Supplier delivery: 7 days')).toBeInTheDocument();

    await userEvent.click(await screen.findByRole('button', { name: 'Review & submit' }));
    expect(screen.getByText('Score every criterion for every bid first (2 missing).')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Meets the specification score for Medline Supplies'), '80');
    await userEvent.type(screen.getByLabelText('Meets the specification reasons for Medline Supplies'), 'Fits');
    await userEvent.type(screen.getByLabelText('Price score for Medline Supplies'), '90');
    expect(screen.getByText('84.00')).toBeInTheDocument();
    expect(screen.getByText('2 of 2 scored')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Review & submit' }));
    expect(screen.getByText('Your ranking')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Award to Medline Supplies/ })).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Submit and lock' }));
    expect(screen.getByText('Give the reasons for your recommendation.')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Why\?/), 'Best value.');
    await userEvent.click(screen.getByRole('button', { name: 'Submit and lock' }));

    expect(committeeMemberApi.saveScores).toHaveBeenCalledWith('abc', [
      { quote: 12, criterion: 1, score: '80', comment: 'Fits' },
      { quote: 12, criterion: 2, score: '90', comment: '' },
    ]);
    expect(committeeMemberApi.submit).toHaveBeenCalledWith('abc', { decision: 'award', quote: 12, justification: 'Best value.' });
    expect(await screen.findByText('Evaluation submitted')).toBeInTheDocument();
  });
});

// The server always sends a declaration object; declared_at is null until the member declares.
describe('EvaluationCommitteeMemberPage with the server’s declaration payload', () => {
  const notDeclared: CommitteeMemberAssignment = { ...base, declaration: { status: 'none', details: '', declared_at: null }, quotes: [] };
  beforeEach(() => Object.values(committeeMemberApi).forEach((fn) => fn.mockReset()));

  it('shows suppliers, takes the declaration, then unlocks the bids', async () => {
    committeeMemberApi.get.mockResolvedValue(notDeclared);
    committeeMemberApi.declare.mockResolvedValue(declared);
    render(<EvaluationCommitteeMemberPage token="abc" />);
    expect(await screen.findByText('Medline Supplies')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /View full bid/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Continue to declaration' }));
    await userEvent.click(screen.getByRole('button', { name: 'Back to suppliers' }));
    expect(screen.getByText('Medline Supplies')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Continue to declaration' }));

    await userEvent.click(screen.getByRole('radio', { name: /No, I have no link to them/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Continue to scoring' }));
    expect(screen.getByText('Confirm the declaration before you continue.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: /I confirm this is true/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Continue to scoring' }));

    expect(committeeMemberApi.declare).toHaveBeenCalledWith('abc', { status: 'none', details: '' });
    expect(await screen.findByLabelText('Price score for Medline Supplies')).toBeInTheDocument();
    expect(screen.queryByText('Declare a conflict of interest')).not.toBeInTheDocument();
  });

  it('ends the assignment with the recusal message when the member recuses', async () => {
    committeeMemberApi.get.mockResolvedValue(notDeclared);
    committeeMemberApi.declare.mockResolvedValue({ ...notDeclared, status: 'RECUSED', declaration: { status: 'recused', details: 'Family tie', declared_at: '2026-11-11T09:00:00Z' } });
    render(<EvaluationCommitteeMemberPage token="abc" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Continue to declaration' }));
    await userEvent.click(await screen.findByRole('radio', { name: /Yes, I have a link/ }));
    await userEvent.type(screen.getByLabelText('Describe the conflict'), 'Family tie');
    await userEvent.click(screen.getByRole('button', { name: 'Step aside' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Step aside' }));
    expect(await screen.findByText('You recused yourself')).toBeInTheDocument();
    expect(screen.queryByText('Medline Supplies')).not.toBeInTheDocument();
  });

  it('goes straight to scoring when the declaration is already recorded', async () => {
    committeeMemberApi.get.mockResolvedValue(declared);
    render(<EvaluationCommitteeMemberPage token="abc" />);
    expect(await screen.findByLabelText('Price score for Medline Supplies')).toBeInTheDocument();
    expect(screen.queryByText('Declare a conflict of interest')).not.toBeInTheDocument();
    expect(committeeMemberApi.declare).not.toHaveBeenCalled();
  });

  it('does not ask for a declaration if the supplier list is unavailable', async () => {
    committeeMemberApi.get.mockResolvedValue({ ...notDeclared, bidders: undefined });
    render(<EvaluationCommitteeMemberPage token="abc" />);
    expect(await screen.findByText(/The supplier list is unavailable/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Continue to declaration' })).not.toBeInTheDocument();
    expect(committeeMemberApi.declare).not.toHaveBeenCalled();
  });
});
