import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AwardRecord } from '../../api/procurement/awards.ts';
import type {
  BidEvaluationRecord,
  ConflictDeclarationRecord,
  ProcurementSolicitationRecord,
  SupplierQuoteRecord,
} from '../../api/procurement/evaluations.ts';
import { AwardPanel } from './AwardPanel.tsx';

const awardsApi = vi.hoisted(() => ({ list: vi.fn(), create: vi.fn(), finalize: vi.fn() }));
vi.mock('../../api/procurement/awards.ts', () => ({ awardsApi }));

const solicitation: ProcurementSolicitationRecord = {
  id: 5,
  reference: 'RFQ-000005',
  title: 'Lab reagents',
  requisition: 42,
  requisition_title: 'Lab reagents',
  kind: 'RFQ',
  instructions: 'Quote',
  closing_at: '2026-11-10T10:00:00Z',
  status: 'PUBLISHED',
  effective_status: 'CLOSED',
};
const quotes: SupplierQuoteRecord[] = [
  {
    id: 11,
    supplier_name: 'ChemLab Uganda',
    amount: '9800000.00',
    currency: 'UGX',
    response: 'Can deliver',
    submitted_at: '2026-11-05T10:00:00Z',
    status: 'UNDER_EVALUATION',
  },
  {
    id: 12,
    supplier_name: 'Medline Supplies',
    amount: '9100000.00',
    currency: 'UGX',
    response: 'In stock',
    submitted_at: '2026-11-06T10:00:00Z',
    status: 'UNDER_EVALUATION',
  },
];
const evaluation: BidEvaluationRecord = {
  id: 3,
  requisition: 42,
  requisition_title: 'Lab reagents',
  evaluated_by: 1,
  evaluator_name: 'Ann',
  evaluation_date: '2026-11-12T10:00:00Z',
  criteria: 'Matrix',
  score: '84.50',
  recommendation: 'award',
  notes: '',
};
const declaration: ConflictDeclarationRecord = {
  id: 1,
  requisition: 42,
  requisition_title: 'Lab reagents',
  declared_by: 1,
  declarer_name: 'Ann',
  declaration_date: '2026-11-11T10:00:00Z',
  status: 'none',
  details: '',
  recused_at: null,
};
const draft: AwardRecord = {
  id: 9,
  reference: 'AWD-0009',
  solicitation: 5,
  requisition: 42,
  winning_quote: 12,
  winning_quote_reference: 'Q-12',
  bid_evaluation: 3,
  justification: 'Lowest compliant price.',
  awarded_by: 1,
  awarded_at: '2026-11-13T10:00:00Z',
  status: 'DRAFT',
  finalized_at: null,
};

function renderPanel(overrides: Partial<Parameters<typeof AwardPanel>[0]> = {}) {
  const props = {
    solicitation,
    quotes,
    evaluations: [evaluation],
    declaration,
    onOpenTab: vi.fn(),
    onFinalized: vi.fn(),
    onCreatePurchaseOrder: vi.fn(),
    ...overrides,
  };
  render(<AwardPanel {...props} />);
  return props;
}

describe('AwardPanel', () => {
  beforeEach(() => {
    awardsApi.list.mockReset().mockResolvedValue([]);
    awardsApi.create.mockReset();
    awardsApi.finalize.mockReset();
  });

  it('asks for an award recommendation before choosing a winner', async () => {
    const props = renderPanel({ evaluations: [{ ...evaluation, recommendation: 'rebid' }] });
    const alert = await screen.findByText(/Save an evaluation that recommends an award/);
    expect(screen.queryByRole('button', { name: 'Save draft award' })).not.toBeInTheDocument();
    await userEvent.click(
      within(alert.closest('[role="alert"]')!).getByRole('button', { name: 'Open evaluation' }),
    );
    expect(props.onOpenTab).toHaveBeenCalledWith('matrix');
  });

  it('blocks the award when the officer has declared a conflict', async () => {
    renderPanel({ declaration: { ...declaration, status: 'recused' } });
    expect(await screen.findByText(/declaration is “recused”/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save draft award' })).not.toBeInTheDocument();
  });

  it('saves a draft award for the chosen quotation with its justification', async () => {
    awardsApi.create.mockResolvedValue(draft);
    renderPanel();
    await userEvent.click(await screen.findByRole('button', { name: 'Save draft award' }));
    expect(screen.getByText('Choose the winning quotation.')).toBeInTheDocument();
    expect(awardsApi.create).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('radio', { name: /Medline Supplies/ }));
    await userEvent.type(screen.getByLabelText('Justification'), 'Lowest compliant price.');
    await userEvent.click(screen.getByRole('button', { name: 'Save draft award' }));

    expect(awardsApi.create).toHaveBeenCalledWith(5, {
      winning_quote: 12,
      bid_evaluation: 3,
      justification: 'Lowest compliant price.',
    });
    expect(await screen.findByText(/Draft award AWD-0009 saved/)).toBeInTheDocument();
    // The draft becomes the one card on the page, with a single Finalize button and no second form.
    const card = screen.getByRole('article', { name: 'Draft award AWD-0009' });
    expect(within(card).getByText('Draft · suppliers not told yet')).toBeInTheDocument();
    expect(within(card).getByText('UGX 9,100,000')).toBeInTheDocument();
    expect(within(card).getByText('Lowest of 2 bids')).toBeInTheDocument();
    expect(within(card).getByText('84.50 / 100')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save draft award' })).not.toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Award progress' })).toHaveTextContent(
      /Finalize \(current step\)/,
    );

    // The other supplier can still be chosen, but only on request.
    await userEvent.click(
      screen.getByRole('button', { name: 'Award a different supplier instead' }),
    );
    expect(screen.getByRole('radio', { name: /Medline Supplies/ })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Keep current draft' }));
    expect(screen.queryByRole('radio', { name: /Medline Supplies/ })).not.toBeInTheDocument();
  });

  it('picks the only bid without asking and names the committee as evaluator', async () => {
    awardsApi.create.mockResolvedValue(draft);
    renderPanel({
      quotes: [quotes[1]],
      evaluations: [{ ...evaluation, criteria: 'Evaluation committee', evaluator_name: 'Ann' }],
    });
    expect(await screen.findByRole('radio', { name: /Medline Supplies/ })).toBeChecked();
    expect(screen.getByText(/Evaluation committee/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Justification'), 'Only compliant bid.');
    await userEvent.click(screen.getByRole('button', { name: 'Save draft award' }));
    expect(awardsApi.create).toHaveBeenCalledWith(5, {
      winning_quote: 12,
      bid_evaluation: 3,
      justification: 'Only compliant bid.',
    });
  });

  it('says there is nothing else to award when the only bid has a draft', async () => {
    awardsApi.list.mockResolvedValue([draft]);
    renderPanel({ quotes: [quotes[1]] });
    expect(
      await screen.findByText('Only one supplier bid, so there is nothing else to award.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Award a different supplier instead' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save draft award' })).not.toBeInTheDocument();
  });

  it('keeps the finalize dialog open with the reason when finalizing fails', async () => {
    awardsApi.list.mockResolvedValue([draft]);
    awardsApi.finalize.mockRejectedValue(new Error('Award has already been finalized.'));
    renderPanel();
    await userEvent.click(await screen.findByRole('button', { name: 'Finalize award' }));
    const dialog = screen.getByRole('dialog', { name: 'Finalize Award' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Finalize award' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Award has already been finalized.',
    );
    expect(screen.getByRole('dialog', { name: 'Finalize Award' })).toBeInTheDocument();
  });

  it('finalizes a draft only after confirmation and then offers the purchase order', async () => {
    awardsApi.list.mockResolvedValue([draft]);
    awardsApi.finalize.mockResolvedValue({
      ...draft,
      status: 'FINALIZED',
      finalized_at: '2026-11-14T10:00:00Z',
    });
    const props = renderPanel();
    await userEvent.click(await screen.findByRole('button', { name: 'Finalize award' }));
    expect(awardsApi.finalize).not.toHaveBeenCalled();

    const dialog = screen.getByRole('dialog', { name: 'Finalize Award' });
    expect(within(dialog).getByText('Medline Supplies')).toBeInTheDocument();
    expect(
      within(dialog).getByText('The other supplier is told they weren’t selected.'),
    ).toBeInTheDocument();
    expect(within(dialog).getByText('This can’t be undone.')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Finalize award' }));

    expect(awardsApi.finalize).toHaveBeenCalledWith(5, 9, 'PURCHASE_ORDER');
    expect(await screen.findByText(/AWD-0009 is final/)).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Final award AWD-0009' })).toHaveTextContent(
      'Suppliers were notified',
    );
    expect(props.onFinalized).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Create purchase order' }));
    expect(props.onCreatePurchaseOrder).toHaveBeenCalled();
  });

  it('leads a services award to the contract instead of a purchase order', async () => {
    awardsApi.list.mockResolvedValue([draft]);
    renderPanel({ requestType: 'services', onPrepareContract: vi.fn() });
    await userEvent.click(await screen.findByRole('button', { name: 'Finalize award' }));
    const dialog = screen.getByRole('dialog', { name: 'Finalize Award' });
    expect(within(dialog).getByText('The contract can then be prepared.')).toBeVisible();
  });

  it('offers the contract for a finalized services award', async () => {
    const onPrepareContract = vi.fn();
    awardsApi.list.mockResolvedValue([{ ...draft, status: 'FINALIZED', finalized_at: '2026-11-14T10:00:00Z' }]);
    const props = renderPanel({ requestType: 'services', onPrepareContract });
    await userEvent.click(await screen.findByRole('button', { name: /Prepare contract/ }));
    expect(onPrepareContract).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Create purchase order/ })).not.toBeInTheDocument();
    expect(props.onCreatePurchaseOrder).not.toHaveBeenCalled();
    expect(screen.getByText('The award is final. Prepare the contract next.')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Award progress' })).toHaveTextContent(/Contract \(current step\)/);
  });

  it('offers both documents for a goods and services award, and follows the backend when it decides', async () => {
    const finalized = { ...draft, status: 'FINALIZED' as const, finalized_at: '2026-11-14T10:00:00Z' };
    awardsApi.list.mockResolvedValue([finalized]);
    renderPanel({ requestType: 'mixed', onPrepareContract: vi.fn() });
    expect(await screen.findByRole('button', { name: /Prepare contract/ })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Create purchase order for the goods' })).toBeVisible();
  });

  it('uses the next document the backend gives over the request type', async () => {
    awardsApi.list.mockResolvedValue([{ ...draft, status: 'FINALIZED', finalized_at: '2026-11-14T10:00:00Z', next_document: 'PURCHASE_ORDER' }]);
    renderPanel({ requestType: 'mixed', onPrepareContract: vi.fn() });
    expect(await screen.findByRole('button', { name: /^Create purchase order/ })).toBeVisible();
    expect(screen.queryByRole('button', { name: /Prepare contract/ })).not.toBeInTheDocument();
  });

  it('explains that an award waits for a closed solicitation', () => {
    renderPanel({ solicitation: null });
    expect(screen.getByText(/no closed RFQ or tender/)).toBeInTheDocument();
    expect(awardsApi.list).not.toHaveBeenCalled();
  });
});
