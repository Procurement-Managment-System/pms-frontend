import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { BidEvaluationPage } from './BidEvaluationPage.tsx';

const requisition = (id: number, title: string) => ({ id, title, status: 'APPROVED', updated_at: '2026-12-02T10:00:00Z', created_at: '2026-12-01T10:00:00Z', items: [] }) as unknown as RequisitionRecord;
const data = vi.hoisted(() => ({ requisitions: [] as RequisitionRecord[], loading: false }));
vi.mock('../components/procurement/bidEvaluation/useBidEvaluationData.ts', () => ({
  useBidEvaluationData: () => ({
    requisitions: data.requisitions, evaluations: [], setEvaluations: vi.fn(), declarations: [], setDeclarations: vi.fn(), solicitations: [{ id: 34, kind: 'RFQ', reference: 'RFQ-34', requisition: 15, closing_at: '2026-01-01T00:00:00Z' }],
    officer: '7', quotesByDocument: { 34: [{ id: 4, status: 'AWARDED', amount: '20.00', supplier_name: 'Sample' }] }, quotesError: '', reloadQuotes: vi.fn(), attachments: [], documentsLoading: false, loading: data.loading, error: '', reload: vi.fn(),
  }),
}));
vi.mock('../components/procurement/AwardPanel.tsx', () => ({ AwardPanel: () => <p>Award panel</p> }));

describe('BidEvaluationPage opened from a stage link', () => {
  data.requisitions = [requisition(19, 'Class room needs'), requisition(15, 'Kitchen Items')];

  it('opens the requisition the link names, not the first in the list', async () => {
    render(<BidEvaluationPage initialTab="award" initialRequisitionId={15} />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Kitchen Items' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1, name: 'Class room needs' })).not.toBeInTheDocument();
  });

  it('shows the list without a requisition id, and falls back to the queue for an unknown id', async () => {
    const { unmount } = render(<BidEvaluationPage initialTab="award" />);
    expect(await screen.findByText('Ready for evaluation')).toBeInTheDocument();
    unmount();
    render(<BidEvaluationPage initialTab="award" initialRequisitionId={99} />);
    expect(await screen.findByText('Ready for evaluation')).toBeInTheDocument();
  });
});
