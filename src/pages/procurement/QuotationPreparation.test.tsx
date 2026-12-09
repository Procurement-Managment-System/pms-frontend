import { fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QuotationPreparation } from './QuotationPreparation.tsx';
import { quotationFilesApi, type QuotationFile, type QuotationItem } from '../../api/procurement/quotationFiles.ts';
import { solicitationsApi, type SolicitationRecord } from '../../api/procurement/solicitations.ts';

vi.mock('./CompetitiveSourcingWorkspace.tsx', () => ({
  CompetitiveSourcingWorkspace: ({ preparedQuotation, initialIds, initialKind }: { preparedQuotation: QuotationFile; initialIds: number[]; initialKind: string }) =>
    <p>Sourcing {preparedQuotation.reference}: {initialIds.join(',')} ({initialKind})</p>,
}));

const items: QuotationItem[] = [
  { id: 11, requisition_id: 1, reference: 'REQ-0001', name: 'Soap', category: 'Cleaning', details: 'Bars', unit: 'Each', quantity: 10, school: 'Kibuli', department: 'Operations', required_date: '2026-12-11' },
  { id: 12, requisition_id: 1, reference: 'REQ-0001', name: 'Brooms', category: 'Cleaning', details: '', unit: 'Each', quantity: 5, school: 'Kibuli', department: 'Operations', required_date: null },
  { id: 13, requisition_id: 2, reference: 'REQ-0002', name: 'Books', category: 'Stationery', details: 'A4', unit: 'Each', quantity: 20, school: 'Kibuli', department: 'Teaching', required_date: null },
];
const file: QuotationFile = { id: 1, reference: 'GH/RFQ/2026/0001', title: 'Cleaning RFQ', created_at: '2026-11-26T10:00:00Z', content: {
  schools: [{ name: 'Kibuli', address: 'School address', phone: '' }], items: [items[0], items[2]], issued_on: '2026-11-26', required_delivery_date: '2026-12-11', instructions: '',
} };

describe('Quotation file preparation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(quotationFilesApi, 'items').mockResolvedValue(items);
    vi.spyOn(quotationFilesApi, 'list').mockResolvedValue([]);
    vi.spyOn(quotationFilesApi, 'create').mockResolvedValue(file);
    vi.spyOn(quotationFilesApi, 'download').mockResolvedValue(undefined);
    vi.spyOn(quotationFilesApi, 'remove').mockResolvedValue(undefined);
  });

  it('starts sourcing using the selected saved document and its requests', async () => {
    vi.mocked(quotationFilesApi.list).mockResolvedValue([file]);
    render(<QuotationPreparation search="" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Start sourcing' }));
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    fireEvent.click(screen.getByRole('radio', { name: /Restricted tender/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByText('Sourcing GH/RFQ/2026/0001: 1,2 (RESTRICTED_TENDER)')).toBeVisible();
  });

  it('offers an action for each saved RFQ and opens the selected one', async () => {
    const second = { ...file, id: 2, reference: 'GH/RFQ/2026/0002', title: 'Books RFQ', content: { ...file.content, items: [items[2]] } };
    vi.mocked(quotationFilesApi.list).mockResolvedValue([file, second]);
    render(<QuotationPreparation search="" />);
    const buttons = await screen.findAllByRole('button', { name: 'Start sourcing' });
    expect(buttons).toHaveLength(2);
    fireEvent.click(buttons[1]);
    fireEvent.click(screen.getByRole('radio', { name: /Direct procurement/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText('Sourcing GH/RFQ/2026/0002: 2 (DIRECT)')).toBeVisible();
  });

  it.each([
    [undefined, 'RFQ', 'Request for quotation (RFQ)'],
    ['RFQ', 'RFQ', 'Request for quotation (RFQ)'],
    ['RFP', 'RFP', 'Request for proposals (RFP)'],
  ] as const)('offers the prepared document method when its saved kind is %s', async (kind, method, label) => {
    vi.mocked(quotationFilesApi.list).mockResolvedValue([{ ...file, content: { ...file.content, kind } }]);
    render(<QuotationPreparation search="" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Start sourcing' }));
    fireEvent.click(screen.getByRole('radio', { name: new RegExp(label.replace(/[()]/g, '\\$&')) }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByText(`Sourcing GH/RFQ/2026/0001: 1,2 (${method})`)).toBeVisible();
  });

  it('loads the existing sourcing record for a previously started RFQ', async () => {
    vi.mocked(quotationFilesApi.list).mockResolvedValue([{ ...file, sourcing_id: 42 }]);
    const get = vi.spyOn(solicitationsApi, 'get').mockResolvedValue({ id: 42 } as SolicitationRecord);
    render(<QuotationPreparation search="" />);
    fireEvent.click(await screen.findByRole('button', { name: 'View sourcing' }));
    await waitFor(() => expect(get).toHaveBeenCalledWith(42));
    expect(await screen.findByText('Sourcing GH/RFQ/2026/0001: 1,2 (RFQ)')).toBeVisible();
  });

  it('keeps a generated document available after closing the preview without downloading', async () => {
    render(<QuotationPreparation search="" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Prepare RFQ' }));
    fireEvent.click(screen.getByRole('button', { name: 'Generate RFQ' }));
    const preview = await screen.findByRole('dialog', { name: 'Request for quotation' });
    expect(preview).toHaveClass('quotation-preview-dialog');
    expect(within(preview).getByText('Saved under Prepared documents. Download a copy whenever you need it.')).toBeVisible();
    fireEvent.click(within(preview).getByRole('button', { name: 'Done' }));
    expect(quotationFilesApi.download).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /^(PDF|Word|Excel)$/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Cleaning RFQ/ }));
    const reopened = await screen.findByRole('dialog', { name: 'Request for quotation' });
    expect(reopened).toBeVisible();
    for (const format of ['PDF', 'Word', 'Excel']) {
      expect(within(reopened).getByRole('button', { name: `Download ${format}` })).toBeVisible();
    }
    fireEvent.click(within(reopened).getByRole('button', { name: 'Download PDF' }));
    await waitFor(() => expect(quotationFilesApi.download).toHaveBeenCalledWith(file, 'pdf'));
  });

  it('moves individual items, generates exactly the edited group, and downloads a supplier file', async () => {
    render(<QuotationPreparation search="" />);
    await screen.findByRole('button', { name: 'Cleaning (2)' });
    fireEvent.change(screen.getByLabelText('Add item to RFQ group'), { target: { value: '13' } });
    fireEvent.click(screen.getByRole('button', { name: 'Remove Brooms from group' }));
    expect(screen.getByRole('button', { name: 'Stationery (0)' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Ungrouped (1)' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Prepare RFQ' }));
    expect(screen.getByLabelText('Required delivery date')).toHaveValue('2026-12-11');
    fireEvent.click(screen.getByRole('button', { name: 'Generate RFQ' }));
    const preview = await screen.findByRole('dialog', { name: 'Request for quotation' });
    expect(quotationFilesApi.create).toHaveBeenCalledWith({
      title: 'Cleaning RFQ', kind: 'RFQ', items: [11, 13], required_delivery_date: '2026-12-11',
      instructions: 'Prices must stay valid for 30 days.', delivery_place: '', price_valid_days: 30, payment_terms: '',
    });
    expect(within(preview).getByText('Unit cost')).toBeVisible();
    const rows = within(preview).getAllByRole('row');
    expect(within(rows[1]).getAllByRole('cell').slice(-2).every((cell) => cell.textContent === '')).toBe(true);
    fireEvent.click(within(preview).getByRole('button', { name: 'Download Excel' }));
    await waitFor(() => expect(quotationFilesApi.download).toHaveBeenCalledWith(file, 'xlsx'));
    expect(within(preview).queryByText('Brooms')).not.toBeInTheDocument();
  });

  it('keeps selected items when the server rejects generation', async () => {
    vi.mocked(quotationFilesApi.create).mockRejectedValue(new Error('Some items are unavailable. Refresh and select again.'));
    render(<QuotationPreparation search="" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Prepare RFQ' }));
    fireEvent.click(screen.getByRole('button', { name: 'Generate RFQ' }));
    await waitFor(() => expect(screen.getAllByRole('alert').length).toBeGreaterThan(0));
    expect(screen.getByRole('button', { name: 'Generate RFQ' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Cleaning (2)' })).toBeInTheDocument();
  });

  it('prepares an RFQ with delivery place, price validity and payment terms', async () => {
    render(<QuotationPreparation search="" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Prepare RFQ' }));
    expect(screen.getByRole('dialog', { name: 'Prepare RFQ' })).toBeVisible();
    expect(screen.queryByLabelText('Document type')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Deliver to/), { target: { value: 'Kibuli main store' } });
    fireEvent.change(screen.getByLabelText(/Payment terms/), { target: { value: '30 days after delivery' } });
    fireEvent.change(screen.getByLabelText('Instructions (optional)'), { target: { value: 'Quote VAT separately.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Generate RFQ' }));
    await waitFor(() => expect(quotationFilesApi.create).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'RFQ', delivery_place: 'Kibuli main store', price_valid_days: 30, payment_terms: '30 days after delivery',
      instructions: 'Deliver to: Kibuli main store\n\nPrices must stay valid for 30 days.\n\nPayment terms: 30 days after delivery\n\nQuote VAT separately.',
    })));
  });

  it('prepares an RFP from its own form and offers a PDF of the supplier document', async () => {
    vi.mocked(quotationFilesApi.create).mockResolvedValue({ ...file, reference: 'GH/RFP/2026/0001', content: { ...file.content, kind: 'RFP' } });
    render(<QuotationPreparation search="" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Prepare RFP' }));
    const form = screen.getByRole('dialog', { name: 'Prepare RFP' });
    fireEvent.click(within(form).getByRole('button', { name: 'Generate RFP' }));
    expect(within(form).getByRole('alert')).toHaveTextContent('Enter what the work is.');
    expect(within(form).getByRole('alert')).toHaveTextContent('Add at least one item under "What we need".');
    expect(quotationFilesApi.create).not.toHaveBeenCalled();

    fireEvent.change(within(form).getByLabelText(/What is the work/), { target: { value: 'Science block rewiring' } });
    fireEvent.change(within(form).getByLabelText('Where'), { target: { value: 'Science block' } });
    fireEvent.change(within(form).getByLabelText('Item 1'), { target: { value: 'Survey and work plan' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Generate RFP' }));
    const preview = await screen.findByRole('dialog', { name: 'Request for proposal' });
    expect(quotationFilesApi.create).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'RFP', title: 'Science block rewiring', items: [11, 12], work_title: 'Science block rewiring', location: 'Science block',
      deliverables: [{ id: 'd1', name: 'Survey and work plan' }], quality_weight: 70, price_weight: 30, pass_mark: 60,
      criteria: [{ id: 'c1', name: 'Method', weight: 35 }, { id: 'c2', name: 'Team', weight: 35 }],
      instructions: expect.stringContaining('What we need:\n- Survey and work plan'),
    }));
    expect(within(preview).getByLabelText('Supplier document preview')).toHaveTextContent('PROPOSAL');
    fireEvent.click(within(preview).getByRole('button', { name: 'Download PDF' }));
    await waitFor(() => expect(quotationFilesApi.download).toHaveBeenCalledWith(expect.objectContaining({ content: expect.objectContaining({ kind: 'RFP' }) }), 'pdf'));
  });

  it('requires confirmation before removing a saved file and reloads availability', async () => {
    vi.mocked(quotationFilesApi.list).mockResolvedValue([file]);
    render(<QuotationPreparation search="" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Remove', exact: true }));
    expect(quotationFilesApi.remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Remove RFQ' }));
    await waitFor(() => expect(quotationFilesApi.remove).toHaveBeenCalledWith(1));
    await waitFor(() => expect(quotationFilesApi.items).toHaveBeenCalledTimes(2));
  });

  it('displays backend load failures and retries without invented rows', async () => {
    vi.mocked(quotationFilesApi.items).mockRejectedValueOnce(new Error('RFQ items unavailable.'));
    render(<QuotationPreparation search="" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('RFQ items unavailable.');
    expect(screen.queryByText('Soap')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Soap')).toBeVisible();
  });
});
