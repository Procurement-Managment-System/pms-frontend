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
    fireEvent.click(await screen.findByRole('button', { name: 'Prepare RFQ / RFP' }));
    fireEvent.click(screen.getByRole('button', { name: 'Generate file' }));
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
    fireEvent.click(screen.getByRole('button', { name: 'Prepare RFQ / RFP', exact: true }));
    expect(screen.getByLabelText('Required delivery date')).toHaveValue('2026-12-11');
    fireEvent.click(screen.getByRole('button', { name: 'Generate file' }));
    const preview = await screen.findByRole('dialog', { name: 'Request for quotation' });
    expect(quotationFilesApi.create).toHaveBeenCalledWith({ title: 'Cleaning RFQ', kind: 'RFQ', items: [11, 13], required_delivery_date: '2026-12-11', instructions: '' });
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
    fireEvent.click(await screen.findByRole('button', { name: 'Prepare RFQ / RFP', exact: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Generate file' }));
    await waitFor(() => expect(screen.getAllByRole('alert').length).toBeGreaterThan(0));
    expect(screen.getByRole('button', { name: 'Generate file' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Cleaning (2)' })).toBeInTheDocument();
  });

  it('prepares a proposal and offers a PDF of the supplier document', async () => {
    vi.mocked(quotationFilesApi.create).mockResolvedValue({ ...file, reference: 'GH/RFP/2026/0001', content: { ...file.content, kind: 'RFP' } });
    render(<QuotationPreparation search="" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Prepare RFQ / RFP' }));
    fireEvent.change(screen.getByLabelText('Document type'), { target: { value: 'RFP' } });
    fireEvent.click(screen.getByRole('button', { name: 'Generate file' }));
    const preview = await screen.findByRole('dialog', { name: 'Request for proposal' });
    expect(quotationFilesApi.create).toHaveBeenCalledWith(expect.objectContaining({ kind: 'RFP', title: 'Cleaning RFP' }));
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
