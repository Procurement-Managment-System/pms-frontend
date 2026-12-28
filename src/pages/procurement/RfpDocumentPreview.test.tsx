import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { QuotationDocumentPreview } from './QuotationDocumentPreview.tsx';
import type { QuotationFile, RfpDetails } from '../../api/procurement/quotationFiles.ts';
import { rfpDetailsLines, withInstructions } from './sourcingDocumentText.ts';

const details: RfpDetails = {
  work_title: 'Science block rewiring', location: 'Science block', work_window: 'School holiday', finish_by: '2026-12-28',
  deliverables: [{ id: 'd1', name: 'Survey and work plan' }, { id: 'd2', name: 'Rewiring and new boards' }],
  submission_items: [
    { id: 'a1', name: 'How you will do it, safely', required: true, criterion_id: 'c1' },
    { id: 'a2', name: 'Two past clients we can call', required: false, criterion_id: null },
  ],
  site_visit_at: '2026-12-11T10:00', questions_by: '2026-12-14T17:00',
  quality_weight: 70, price_weight: 30, pass_mark: 60,
  criteria: [{ id: 'c1', name: 'Method', weight: 35 }, { id: 'c2', name: 'Team', weight: 35 }],
};
const base: QuotationFile = { id: 4, reference: 'GH/RFP/2026/0004', title: 'Science block rewiring', created_at: '2026-12-07T10:00:00Z', content: {
  kind: 'RFP', schools: [{ name: 'Buwaate', address: '', phone: '' }], issued_on: '2026-12-07', required_delivery_date: '2026-12-28',
  instructions: withInstructions(rfpDetailsLines(details), 'Bring your own ladders.'),
  items: [{ id: 11, requisition_id: 1, reference: 'REQ-0004', name: 'Lab rewiring', category: 'Works', details: '', unit: 'Week', quantity: 3, school: 'Buwaate', department: 'Science', required_date: null }],
} };

describe('One-page RFP preview', () => {
  it('lays out a saved RFP like the RFP document', () => {
    render(<QuotationDocumentPreview file={{ ...base, content: { ...base.content, ...details } }} />);
    expect(screen.getByText('REQUEST FOR PROPOSAL')).toBeVisible();
    expect(screen.getByText('Tell us how you would do this work, and what it would cost.')).toBeVisible();
    for (const section of ['Scope of services', 'Deliverables and milestones', 'What to send', 'How we choose', 'Price form', 'Key dates', 'Other instructions'])
      expect(screen.getByRole('heading', { name: new RegExp(section) })).toBeVisible();
    expect(screen.getByText('Buwaate · Science block')).toBeVisible();
    expect(within(screen.getByRole('list', { name: 'What we need' })).getAllByRole('listitem')).toHaveLength(2);
    const partA = screen.getByRole('region', { name: 'Part A, your proposal' });
    // Each criterion's points appear once, above the items it scores; unscored items come last.
    expect(within(partA).getAllByRole('heading').map((heading) => heading.textContent)).toEqual(['Part A · Your proposal', 'Method · 35 pts', 'Not scored']);
    expect(within(partA).getAllByText(/35 pts/)).toHaveLength(1);
    expect(partA).toHaveTextContent('Method · 35 ptsHow you will do it, safely');
    expect(partA).toHaveTextContent('Not scoredTwo past clients we can call (optional)');
    expect(screen.getByText('Quality · 70%')).toBeVisible();
    expect(screen.getByText('60 of 100 on quality')).toBeVisible();
    expect(screen.getAllByText('Supplier to provide')).toHaveLength(3);
    expect(screen.getAllByText('Set when the RFP is sent')).toHaveLength(3);
    // The copy of the details written into the instructions is not shown a second time.
    expect(screen.getByText('Bring your own ladders.')).toBeVisible();
    expect(screen.queryByText(/What we need:/)).not.toBeInTheDocument();
  });

  it('keeps the general layout until the backend returns the RFP details', () => {
    render(<QuotationDocumentPreview file={base} />);
    expect(screen.getByText('REQUEST FOR PROPOSAL')).toBeVisible();
    expect(screen.getByRole('heading', { name: /ITEMS & SPECIFICATIONS/ })).toBeVisible();
    expect(screen.queryByRole('heading', { name: /How we choose/ })).not.toBeInTheDocument();
  });
});
