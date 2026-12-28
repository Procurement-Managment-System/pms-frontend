import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QuotationDocumentPreview } from './QuotationDocumentPreview.tsx';
import type { QuotationFile } from '../../api/procurement/quotationFiles.ts';
import { solicitationsApi, type SolicitationRecord } from '../../api/procurement/solicitations.ts';

const file: QuotationFile = { id: 1, reference: 'GH/RFQ/2026/0001', title: 'Cleaning RFQ', created_at: '2026-11-26T10:00:00Z', content: {
  kind: 'RFQ', schools: [{ name: 'Kibuli', address: 'School address', phone: '' }], issued_on: '2026-11-26', required_delivery_date: '2026-12-11', instructions: 'Deliver to the store.',
  items: [{ id: 11, requisition_id: 1, reference: 'REQ-0001', name: 'Soap', category: 'Cleaning', details: 'Bars', unit: 'Each', quantity: 10, school: 'Kibuli', department: 'Operations', required_date: null }],
} };

const field = (label: string) => screen.getByText(label).closest('div') as HTMLElement;

describe('Quotation document preview', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows the crest, numbered sections and says the closing date is set when sent', () => {
    render(<QuotationDocumentPreview file={file} />);
    expect(screen.getByRole('img', { name: 'Greenhill Schools crest' })).toBeVisible();
    expect(screen.getByText('REQUEST FOR QUOTATION')).toBeVisible();
    expect(screen.getByText('PREPARED')).toBeVisible();
    for (const section of ['DOCUMENT DETAILS', 'TIMELINE', 'DELIVERY REQUIREMENTS', 'ITEMS & SPECIFICATIONS', 'SUPPORTING SPECIFICATIONS', 'PROCUREMENT CONTACT'])
      expect(screen.getByRole('heading', { name: new RegExp(section) })).toBeVisible();
    expect(within(field('Submission deadline')).getByText('Set when the RFQ is sent')).toBeVisible();
    expect(within(field('Department')).getByText('Operations')).toBeVisible();
  });

  it('shows the closing and opening dates once the document has been sent', async () => {
    const get = vi.spyOn(solicitationsApi, 'get').mockResolvedValue({ id: 42, status: 'PUBLISHED',
      closing_at: '2026-12-20T09:00:00+03:00', opening_at: '2026-12-20T10:00:00+03:00' } as SolicitationRecord);
    render(<QuotationDocumentPreview file={{ ...file, sourcing_id: 42 }} />);
    expect(await screen.findByText('SENT')).toBeVisible();
    expect(get).toHaveBeenCalledWith(42, expect.any(AbortSignal));
    expect(within(field('Submission deadline')).queryByText('Set when the RFQ is sent')).not.toBeInTheDocument();
    expect(within(field('Submission deadline')).getByText(/2026/)).toBeVisible();
    expect(within(field('Opening date')).getByText(/2026/)).toBeVisible();
  });
  it('does not repeat the school name when the saved address is the same word', () => {
    render(<QuotationDocumentPreview file={{ ...file, content: { ...file.content, schools: [{ name: 'Buwaate', address: 'buwaate', phone: '0700 000000' }] } }} />);
    const header = screen.getByRole('banner');
    expect(header).toHaveTextContent('Buwaate0700 000000');
    expect(header).not.toHaveTextContent(/buwaate/);
  });
});
