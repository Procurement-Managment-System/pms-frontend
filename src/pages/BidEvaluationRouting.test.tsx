import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BidEvaluationPage } from './BidEvaluationPage.tsx';

const api = vi.hoisted(() => ({
  committee: vi.fn(), listEvaluations: vi.fn(), listDeclarations: vi.fn(), listSolicitations: vi.fn(), listQuotes: vi.fn(),
}));
vi.mock('../api/procurement/committee.ts', async (original) => ({
  ...await original<object>(),
  committeeApi: { get: api.committee },
}));
vi.mock('../api/procurement/evaluations.ts', async (original) => ({ ...await original<object>(), evaluationsApi: api }));
vi.mock('../api/client.ts', async (original) => ({
  ...await original<object>(), request: async () => ({ user: { id: 'officer' } }),
}));
vi.mock('../api/requisitions/requisitions.ts', () => ({ requisitionsApi: {
  listAll: async () => [{ id: 19, title: 'Library', status: 'APPROVED' }, { id: 20, title: 'No sourcing', status: 'APPROVED' }],
  listAttachments: async () => [],
} }));
vi.mock('../api/procurement/awards.ts', () => ({ awardsApi: { list: async () => [] } }));
vi.mock('../components/procurement/AwardPanel.tsx', () => ({ AwardPanel: () => <p>Choose document</p> }));

const tender = { requisition: 19, status: 'PUBLISHED', effective_status: 'CLOSED', closing_at: '2026-01-01T00:00:00Z' };

describe('Response routing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.committee.mockResolvedValue({ criteria: [], assignments: [], consolidated: [], minimum_members: 3 });
    api.listEvaluations.mockResolvedValue([]);
    api.listDeclarations.mockResolvedValue([]);
    api.listSolicitations.mockResolvedValue([
      { ...tender, id: 1, kind: 'RESTRICTED_TENDER', reference: 'Tender A' },
      { ...tender, id: 2, kind: 'RFP', invitation_mode: 'OPEN', reference: 'Tender B' },
      { ...tender, id: 3, kind: 'RFP', invitation_mode: 'DIRECT', reference: 'Direct C' },
      { ...tender, id: 4, kind: 'OPEN_TENDER', opening_at: '2099-12-01T12:00:00Z', reference: 'Sealed D' },
      { ...tender, id: 5, kind: 'DIRECT', reference: 'Direct E' },
    ]);
    api.listQuotes.mockImplementation(async (id: number) => [{
      id, status: 'SUBMITTED', supplier_name: 'Supplier ' + id, amount: '100', currency: 'UGX',
      submitted_at: '2026-01-01T00:00:00Z', response: 'Delivery in two days',
    }]);
  });

  it('keeps two documents on one request separate and opens only the chosen response', async () => {
    render(<BidEvaluationPage />);
    expect(await screen.findByText('Tender A')).toBeVisible();
    expect(screen.getByText('Tender B')).toBeVisible();
    expect(api.listQuotes.mock.calls.map(([id]) => id)).toEqual([1, 2]);
    expect(screen.queryByText('No sourcing')).toBeNull();
    fireEvent.click(screen.getByText(/Proposals \(1\)/));
    expect(screen.queryByText('Tender A')).toBeNull();
    fireEvent.click(screen.getByText('Start'));
    expect(await screen.findByText('Supplier 2')).toBeVisible();
    expect(screen.queryByText('Supplier 1')).toBeNull();
    expect(screen.getByText('Evaluate myself')).toBeVisible();
    const weights = screen.getByRole('region', { name: 'Evaluation criteria' });
    expect(weights).toHaveTextContent(/Meets requirements\s*30%.*Quality\s*25%.*Delivery time\s*15%.*Price\s*30%/);
    expect(screen.getByText('Assign evaluation committee')).toBeVisible();
  });

  it('shows the published proposal weights above the bids', async () => {
    api.listSolicitations.mockResolvedValue([{ ...tender, id: 2, kind: 'RFP', invitation_mode: 'OPEN', reference: 'Tender B',
      document: { quality_weight: 60, price_weight: 40, criteria: [{ name: 'Approach', weight: 60 }] },
    }]);
    render(<BidEvaluationPage />);
    fireEvent.click(await screen.findByText('Start'));
    expect(await screen.findByRole('region', { name: 'Evaluation criteria' })).toHaveTextContent(/Approach\s*60%.*Price\s*40%/);
    expect(api.committee).not.toHaveBeenCalled();
  });

  it('shows the assigned committee weights instead of the defaults', async () => {
    api.listSolicitations.mockResolvedValue([{ ...tender, id: 1, kind: 'RFQ', invitation_mode: 'RESTRICTED', reference: 'Tender A', committee_assigned: true }]);
    api.committee.mockResolvedValue({ technical_weight: '80', commercial_weight: '20', assignments: [], consolidated: [],
      criteria: [{ section: 'technical', name: 'Previous standard', weight: '100' }, { section: 'commercial', name: 'Price', weight: '100' }] });
    render(<BidEvaluationPage initialRequisitionId={19} initialTab="quotes" />);
    expect(await screen.findByText('Previous standard')).toBeVisible();
    expect(screen.getByRole('region', { name: 'Evaluation criteria' })).toHaveTextContent(/Previous standard\s*80%.*Price\s*20%/);
  });

  it('routes both direct kinds to order decisions without scoring', async () => {
    render(<BidEvaluationPage direct />);
    expect(await screen.findByText('Direct C')).toBeVisible();
    expect(screen.getByText('Direct E')).toBeVisible();
    expect(api.listQuotes.mock.calls.map(([id]) => id)).toEqual([3, 5]);
    fireEvent.click(screen.getAllByText('Review')[0]);
    expect(await screen.findByText('Supplier response')).toBeVisible();
    expect(screen.queryByText('Evaluate myself')).toBeNull();
    expect(screen.queryByText('Start evaluation')).toBeNull();
    expect(screen.queryByRole('region', { name: 'Evaluation criteria' })).toBeNull();
  });

  it('opens invitations or scoring without a criteria form after the declaration', async () => {
    api.listDeclarations.mockResolvedValue([{ requisition: 19, declared_by: 'officer', status: 'none' }]);
    api.listSolicitations.mockResolvedValue([{ ...tender, id: 1, kind: 'RFQ', invitation_mode: 'RESTRICTED', reference: 'Tender A' }]);
    api.listQuotes.mockResolvedValue([{ id: 1, status: 'UNDER_EVALUATION', supplier_name: 'Supplier 1', amount: '100', currency: 'UGX', submitted_at: '2026-01-01T00:00:00Z' }]);
    render(<BidEvaluationPage />);
    fireEvent.click(await screen.findByText('Start'));
    fireEvent.click(await screen.findByText('Assign evaluation committee'));
    expect(await screen.findByLabelText('Member name')).toBeVisible();
    expect(screen.queryByText('Score each bid from 0 to 100')).toBeNull();
    fireEvent.click(screen.getByText('Evaluate myself'));
    expect(await screen.findByLabelText('Meets requirements score for Supplier 1')).toBeVisible();
    expect(screen.queryByLabelText('Member name')).toBeNull();
    expect(screen.queryByText('Criteria and weights')).toBeNull();
  });

  it('shows competitive recommendations as read-only CFO tracking', async () => {
    api.listSolicitations.mockResolvedValue([{ ...tender, id: 1, kind: 'RFQ', invitation_mode: 'RESTRICTED', reference: 'Tender A', title: 'Library' }]);
    api.listEvaluations.mockResolvedValue([{ id: 1, requisition: 19, solicitation: 1, recommendation: 'award',
      source: 'OFFICER', evaluator_name: 'Janet', criteria: 'Quality', score: '90', evaluation_date: '2026-12-20', recommended_quote: 1, notes: 'Best offer' }]);
    api.listQuotes.mockResolvedValue([{ id: 1, status: 'UNDER_EVALUATION', supplier_name: 'Supplier 1', amount: '100', currency: 'UGX' }]);
    render(<BidEvaluationPage />);
    expect(await screen.findByText('Awaiting CFO award')).toBeVisible();
    expect(screen.getByText(/REQ-0019.*Library/)).toHaveTextContent('REQ-0019 \u00b7 Library');
    fireEvent.click(screen.getByText('Continue'));
    expect(await screen.findByText('Recommended supplier: Supplier 1')).toBeVisible();
    expect(screen.queryByText('Choose document')).toBeNull();
    expect(screen.queryByText('Evaluate myself')).toBeNull();
  });

  it('reports failed loads instead of sending officers to criteria', async () => {
    api.listQuotes.mockRejectedValue(new Error('Offline'));
    render(<BidEvaluationPage />);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Tender A'));
    expect(screen.queryByText(/Set the criteria/)).toBeNull();
  });
});
