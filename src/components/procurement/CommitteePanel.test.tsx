import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client.ts';
import type { CommitteeOverview } from '../../api/procurement/committee.ts';
import type { ProcurementSolicitationRecord } from '../../api/procurement/evaluations.ts';
import { CommitteePanel } from './CommitteePanel.tsx';

const committeeApi = vi.hoisted(() => ({ get: vi.fn(), saveCriteria: vi.fn(), invite: vi.fn(), resend: vi.fn(), revoke: vi.fn(), recordRecommendation: vi.fn() }));
vi.mock('../../api/procurement/committee.ts', async (importOriginal) => ({ ...(await importOriginal<object>()), committeeApi }));

const solicitation = { id: 5, reference: 'RFQ-000005', title: 'Lab reagents', requisition: 42, requisition_title: 'Lab reagents', kind: 'RFQ', instructions: '', closing_at: '2026-11-10T10:00:00Z', status: 'PUBLISHED', effective_status: 'CLOSED' } as ProcurementSolicitationRecord;
const criteria = [
  { id: 1, section: 'technical' as const, name: 'Meets the specification', weight: '100', guidance: '' },
  { id: 2, section: 'commercial' as const, name: 'Price', weight: '100', guidance: '' },
];
// The real server sends the solicitation as an object; actions must still use its numeric id.
const empty: CommitteeOverview = { solicitation: { id: 5, reference: 'RFQ-000005', title: 'Lab reagents', kind: 'RFQ', closing_at: '2026-11-10T10:00:00Z' }, status: 'NOT_STARTED', technical_weight: '0', commercial_weight: '0', criteria: [], criteria_locked: false, deadline: null, minimum_members: 3, assignments: [], consolidated: [], recommendation: null };
const member = (id: number, name: string, status: 'SUBMITTED' | 'RECUSED' | 'INVITED') => ({
  id, member_name: name, member_email: `${name.toLowerCase()}@greenhill.ac.ug`, status, invited_at: '2026-11-11T08:00:00Z', last_sent_at: '2026-11-11T08:00:00Z',
  link_expires_at: '2026-11-25T08:00:00Z', delivery_status: 'SENT' as const, declaration: status === 'RECUSED' ? { status: 'recused' as const, details: 'Brother works at ChemLab', declared_at: '2026-11-11T09:00:00Z' } : null,
  submitted_at: status === 'SUBMITTED' ? '2026-11-12T10:00:00Z' : null,
  recommendation: status === 'SUBMITTED' ? { decision: 'award' as const, quote: 12, justification: 'Best value.' } : null,
  scores: status === 'SUBMITTED' ? [{ quote: 12, criterion: 1, score: '80', comment: 'Fits' }, { quote: 12, criterion: 2, score: '90', comment: '' }] : [],
});
const complete: CommitteeOverview = {
  ...empty, status: 'COMPLETE', technical_weight: '60', commercial_weight: '40', criteria, criteria_locked: true,
  assignments: [member(1, 'Grace', 'SUBMITTED'), member(2, 'Peter', 'SUBMITTED'), member(3, 'Ruth', 'SUBMITTED'), member(4, 'Moses', 'RECUSED')],
  consolidated: [{ quote: 12, supplier_name: 'Medline Supplies', amount: '9100000.00', currency: 'UGX', technical_score: '80.00', commercial_score: '90.00', weighted_total: '84.00', rank: 1, evaluator_count: 3, award_votes: 3 }],
};

describe('CommitteePanel', () => {
  beforeEach(() => Object.values(committeeApi).forEach((fn) => fn.mockReset()));

  it('fills in a previous member without sending before confirmation', async () => {
    committeeApi.get.mockResolvedValue({ ...empty, criteria, available_members: [{ full_name: 'Sample Reviewer', email: 'review@example.test' }] });
    render(<CommitteePanel solicitation={solicitation} />);
    await userEvent.selectOptions(await screen.findByLabelText(/Previous committee members/), 'review@example.test');
    expect(screen.getByLabelText('Member name')).toHaveValue('Sample Reviewer');
    expect(screen.getByLabelText('Email address')).toHaveValue('review@example.test');
    expect(committeeApi.invite).not.toHaveBeenCalled();
  });

  it('treats a reply without a code as temporary and lets the officer try again', async () => {
    committeeApi.get.mockRejectedValueOnce(new ApiError('Not found.', 404, { detail: 'Not found.' }));
    committeeApi.get.mockResolvedValueOnce(empty);
    render(<CommitteePanel solicitation={solicitation} />);
    expect(await screen.findByText('The committee could not be loaded')).toBeInTheDocument();
    expect(screen.queryByText(/does not support/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: /Criteria and weights/ })).toBeInTheDocument();
    expect(committeeApi.get).toHaveBeenCalledTimes(2);
  });

  it('treats a server that is waking up (503) the same way', async () => {
    committeeApi.get.mockRejectedValue(new ApiError('Unavailable', 503, undefined));
    render(<CommitteePanel solicitation={solicitation} />);
    expect(await screen.findByText('The committee could not be loaded')).toBeInTheDocument();
  });

  it('checks the criteria before saving them, then invites a member', async () => {
    committeeApi.get.mockResolvedValue(empty);
    committeeApi.saveCriteria.mockResolvedValue({ ...empty, status: 'SETUP', technical_weight: '60', commercial_weight: '40', criteria });
    committeeApi.invite.mockResolvedValue({ ...empty, status: 'SETUP', technical_weight: '60', commercial_weight: '40', criteria, assignments: [member(1, 'Grace', 'INVITED')] });
    render(<CommitteePanel solicitation={solicitation} />);

    await userEvent.click(await screen.findByRole('button', { name: 'Save criteria' }));
    expect(screen.getByText('Enter technical and commercial weights.')).toBeInTheDocument();
    expect(committeeApi.saveCriteria).not.toHaveBeenCalled();
    expect(screen.getByText(/Save the criteria first/)).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Technical weight (%)'), '60');
    await userEvent.type(screen.getByLabelText('Commercial weight (%)'), '40');
    await userEvent.type(screen.getByLabelText('Name of criterion 1'), 'Meets the specification');
    await userEvent.type(screen.getByLabelText('Weight of criterion 1'), '100');
    await userEvent.type(screen.getByLabelText('Name of criterion 2'), 'Price');
    await userEvent.type(screen.getByLabelText('Weight of criterion 2'), '100');
    await userEvent.click(screen.getByRole('button', { name: 'Save criteria' }));
    expect(committeeApi.saveCriteria).toHaveBeenCalledWith(5, {
      technical_weight: '60', commercial_weight: '40', deadline: null,
      criteria: [
        { section: 'technical', name: 'Meets the specification', weight: '100', guidance: '' },
        { section: 'commercial', name: 'Price', weight: '100', guidance: '' },
      ],
    });

    await userEvent.type(await screen.findByLabelText('Member name'), 'Grace');
    await userEvent.type(screen.getByLabelText('Email address'), 'Grace@GreenHill.ac.ug');
    await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }));
    expect(committeeApi.invite).toHaveBeenCalledWith(5, { full_name: 'Grace', email: 'grace@greenhill.ac.ug' });
    expect(await screen.findByText('Invitation emailed to grace@greenhill.ac.ug.')).toBeInTheDocument();
  });

  describe('criteria set in the Criteria step', () => {
    const fromStep = { technical_weight: '60', commercial_weight: '40', deadline: null, criteria: [
      { section: 'technical' as const, name: 'Meets the specification', weight: '100', guidance: '' },
      { section: 'commercial' as const, name: 'Price', weight: '100', guidance: '' },
    ] };

    it('shows them read-only and hands them to the committee in one step', async () => {
      committeeApi.get.mockResolvedValue(empty);
      committeeApi.saveCriteria.mockResolvedValue({ ...empty, status: 'SETUP', technical_weight: '60', commercial_weight: '40', criteria });
      const onEdit = vi.fn();
      render(<CommitteePanel solicitation={solicitation} initialCriteria={fromStep} onEditCriteria={onEdit} />);

      expect(await screen.findByText('Meets the specification')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Save criteria' })).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Name of criterion 1')).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Change in the Criteria step' }));
      expect(onEdit).toHaveBeenCalled();

      await userEvent.click(screen.getByRole('button', { name: 'Use these criteria' }));
      expect(committeeApi.saveCriteria).toHaveBeenCalledWith(5, fromStep);
      expect(await screen.findByText('The committee has these criteria')).toBeInTheDocument();
    });

    it('offers an update when the Criteria step changed after the committee received them', async () => {
      committeeApi.get.mockResolvedValue({ ...empty, status: 'SETUP', technical_weight: '60', commercial_weight: '40', criteria });
      render(<CommitteePanel solicitation={solicitation} initialCriteria={{ ...fromStep, technical_weight: '70', commercial_weight: '30' }} />);

      expect(await screen.findByText(/changed in the Criteria step/)).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Update committee criteria' }));
      expect(committeeApi.saveCriteria).toHaveBeenCalledWith(5, expect.objectContaining({ technical_weight: '70', commercial_weight: '30' }));
    });
  });

  it('shows results and records the committee recommendation for the award', async () => {
    committeeApi.get.mockResolvedValue(complete);
    committeeApi.recordRecommendation.mockResolvedValue({ ...complete, status: 'RECOMMENDED', recommendation: { id: 1, bid_evaluation: 7, decision: 'award', quote: 12, justification: 'Highest score.', recorded_at: '2026-11-13T10:00:00Z', recorded_by_name: 'Ann' } });
    const onRecorded = vi.fn(), onOpenAward = vi.fn();
    render(<CommitteePanel solicitation={solicitation} onRecommendationRecorded={onRecorded} onOpenAward={onOpenAward} />);

    expect(await screen.findByText('84.00')).toBeInTheDocument();
    expect(screen.getByText('3 of 3 submitted · at least 3 needed')).toBeInTheDocument();
    expect(screen.getByText('Conflict: Brother works at ChemLab')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Grace/ }));
    expect(screen.getByText('Fits')).toBeInTheDocument();

    const form = screen.getByRole('form', { name: 'Record the committee recommendation' });
    await userEvent.type(within(form).getByLabelText('Reasons'), 'Highest score.');
    await userEvent.click(within(form).getByRole('button', { name: 'Record recommendation' }));
    expect(committeeApi.recordRecommendation).toHaveBeenCalledWith(5, { decision: 'award', quote: 12, justification: 'Highest score.' });
    expect(onRecorded).toHaveBeenCalled();
    await userEvent.click(await screen.findByRole('button', { name: 'Continue to award' }));
    expect(onOpenAward).toHaveBeenCalled();
  });

  describe('message after an invite or a new link', () => {
    const setup: CommitteeOverview = { ...empty, status: 'SETUP', technical_weight: '60', commercial_weight: '40', criteria };
    const failed = 'The invitation was saved, but the email could not be sent. Check that email is set up, then resend.';

    it('does not claim the invitation was emailed when the email failed', async () => {
      committeeApi.get.mockResolvedValue(setup);
      committeeApi.invite.mockResolvedValue({ ...setup, assignments: [{ ...member(1, 'Grace', 'INVITED'), delivery_status: 'FAILED' as const }] });
      render(<CommitteePanel solicitation={solicitation} />);
      await userEvent.type(await screen.findByLabelText('Member name'), 'Grace');
      await userEvent.type(screen.getByLabelText('Email address'), 'grace@greenhill.ac.ug');
      await userEvent.click(screen.getByRole('button', { name: 'Send invitation' }));
      expect(await screen.findByText(failed)).toBeInTheDocument();
      expect(screen.queryByText(/Invitation emailed/)).not.toBeInTheDocument();
    });

    it('says a new link was emailed only when the server sent it', async () => {
      committeeApi.get.mockResolvedValue({ ...setup, assignments: [member(1, 'Grace', 'INVITED')] });
      committeeApi.resend.mockResolvedValueOnce({ ...setup, assignments: [member(1, 'Grace', 'INVITED')] });
      committeeApi.resend.mockResolvedValueOnce({ ...setup, assignments: [{ ...member(1, 'Grace', 'INVITED'), delivery_status: 'FAILED' as const }] });
      render(<CommitteePanel solicitation={solicitation} />);

      await userEvent.click(await screen.findByRole('button', { name: 'Send new link' }));
      expect(committeeApi.resend).toHaveBeenCalledWith(5, 1);
      expect(await screen.findByText('A new link was emailed to grace@greenhill.ac.ug. The old link no longer works.')).toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Send new link' }));
      expect(await screen.findByText(failed)).toBeInTheDocument();
      expect(screen.queryByText(/was emailed/)).not.toBeInTheDocument();
    });
  });
});
