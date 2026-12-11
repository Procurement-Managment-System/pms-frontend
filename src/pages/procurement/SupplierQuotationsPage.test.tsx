import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProcurementSolicitationRecord, SupplierQuoteRecord } from '../../api/procurement/evaluations.ts';
import { SupplierQuotationsPage } from './SupplierQuotationsPage.tsx';

const evaluationsApi = vi.hoisted(() => ({ listSolicitations: vi.fn(), listQuotes: vi.fn(), quoteNegotiations: vi.fn() }));
vi.mock('../../api/procurement/evaluations.ts', () => ({ evaluationsApi }));

const closed: ProcurementSolicitationRecord = {
  id: 5, reference: 'RFQ-000005', title: 'Lab reagents', requisition: 42, requisition_title: 'Lab reagents',
  kind: 'RFQ', instructions: 'Quote', closing_at: '2026-11-10T10:00:00Z', status: 'PUBLISHED', effective_status: 'CLOSED',
};
const open: ProcurementSolicitationRecord = {
  ...closed, id: 6, reference: 'OPEN-TENDER-000006', title: 'Office chairs', requisition: 43, requisition_title: 'Office chairs',
  kind: 'OPEN_TENDER', closing_at: '2099-01-10T10:00:00Z', opening_at: '2099-01-11T10:00:00Z', effective_status: 'PUBLISHED',
};
const draft: ProcurementSolicitationRecord = { ...closed, id: 7, status: 'DRAFT', effective_status: 'DRAFT' };
const quotes: SupplierQuoteRecord[] = [
  { id: 11, supplier_name: 'ChemLab Uganda', amount: '9800000.00', currency: 'UGX', response: 'Delivery in two weeks', submitted_at: '2026-11-05T10:00:00Z', status: 'SUBMITTED', payment_terms: 'Net 30', lines: [{ line_key: '3', quantity: 2, unit_price: '4900000.00', line_total: '9800000.00' }] },
  { id: 12, supplier_name: 'Medline Supplies', amount: '9100000.00', currency: 'UGX', response: 'In stock', submitted_at: '2026-11-06T10:00:00Z', status: 'SUBMITTED' },
];

describe('SupplierQuotationsPage', () => {
  beforeEach(() => {
    evaluationsApi.listSolicitations.mockReset().mockResolvedValue([closed, open, draft]);
    evaluationsApi.listQuotes.mockReset().mockResolvedValue(quotes);
    evaluationsApi.quoteNegotiations.mockReset().mockResolvedValue([]);
  });

  it('lists real quotations of closed RFQs and compares prices within the RFQ', async () => {
    render(<SupplierQuotationsPage onBack={vi.fn()} onNavigateStage={vi.fn()} />);
    expect(await screen.findByText('Medline Supplies')).toBeInTheDocument();
    expect(screen.getByText('ChemLab Uganda')).toBeInTheDocument();
    expect(evaluationsApi.listQuotes).toHaveBeenCalledTimes(1);
    expect(evaluationsApi.listQuotes).toHaveBeenCalledWith(5, expect.anything());
    expect(screen.getByText('Lowest')).toBeInTheDocument();
    expect(screen.getByText('Highest')).toBeInTheDocument();
    expect(screen.queryByText('Kampala Office Supplies')).not.toBeInTheDocument();
  });

  it('keeps unopened tenders sealed instead of requesting their responses', async () => {
    render(<SupplierQuotationsPage onBack={vi.fn()} onNavigateStage={vi.fn()} />);
    await userEvent.click(await screen.findByRole('tab', { name: /Sealed/ }));
    expect(screen.getByText('OPEN-TENDER-000006')).toBeInTheDocument();
    expect(evaluationsApi.listQuotes).not.toHaveBeenCalledWith(6, expect.anything());
  });

  it('opens the full quotation with its items, terms and response', async () => {
    render(<SupplierQuotationsPage onBack={vi.fn()} onNavigateStage={vi.fn()} />);
    await userEvent.click(await screen.findByRole('button', { name: /View ChemLab Uganda quotation/ }));
    expect(screen.getByRole('heading', { name: 'Quotation details' })).toBeInTheDocument();
    expect(screen.getByText('Item 3')).toBeInTheDocument();
    expect(screen.getByText('Net 30')).toBeInTheDocument();
    expect(screen.getByText('Delivery in two weeks')).toBeInTheDocument();
  });

  it('loads the latest supplier negotiation when Procurement opens the quotation', async () => {
    evaluationsApi.quoteNegotiations.mockResolvedValueOnce([{
      id: 31,
      actor: 'SUPPLIER',
      action: 'OFFER',
      amount: '9000000.00',
      lines: null,
      message: 'Supplier counter-offer after negotiation.',
      actor_name: 'ChemLab Supplier',
      created_at: '2026-11-11T10:00:00Z',
    }]);
    render(<SupplierQuotationsPage onBack={vi.fn()} onNavigateStage={vi.fn()} />);
    await userEvent.click(await screen.findByRole('button', { name: /View ChemLab Uganda quotation/ }));

    expect(evaluationsApi.quoteNegotiations).toHaveBeenCalledWith(11);
    expect(await screen.findByText('Supplier counter-offer after negotiation.')).toBeInTheDocument();
  });

  it('lets Procurement refresh negotiation history while the quotation is open', async () => {
    render(<SupplierQuotationsPage onBack={vi.fn()} onNavigateStage={vi.fn()} />);
    await userEvent.click(await screen.findByRole('button', { name: /View ChemLab Uganda quotation/ }));
    evaluationsApi.quoteNegotiations.mockResolvedValueOnce([{
      id: 32,
      actor: 'SUPPLIER',
      action: 'OFFER',
      amount: '9000000.00',
      lines: null,
      message: 'Updated supplier counter-offer.',
      actor_name: 'ChemLab Supplier',
      created_at: '2026-11-11T10:00:00Z',
    }]);

    await userEvent.click(screen.getByRole('button', { name: 'Refresh history' }));
    expect(await screen.findByText('Updated supplier counter-offer.')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Negotiation history refreshed.');
  });
});
