import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import type { SolicitationRecord } from '../../api/procurement/solicitations.ts';
import { GroupedSourcingRequests } from './GroupedSourcingRequests.tsx';
import { sourcingSummary } from '../../utils/sourcingGroups.ts';

const records = [
  { id: 1, title: 'Soap', category: 'Cleaning', status: 'APPROVED', items: [], estimated_total: '2000' },
  { id: 2, title: 'Brooms', category: 'Cleaning', status: 'APPROVED', items: [] },
  { id: 3, title: 'Books', category: 'Stationery', status: 'APPROVED', items: [] },
] as unknown as RequisitionRecord[];

describe('Grouped sourcing requests', () => {
  it('starts with the whole category and transfers a request out of its original group', () => {
    const create = vi.fn();
    render(<GroupedSourcingRequests records={records} documents={[]} search="" onCreate={create} />);
    expect(screen.getByRole('button', { name: 'Cleaning (2)' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.change(screen.getByLabelText('Add request to group'), { target: { value: '3' } });
    expect(screen.getByRole('button', { name: 'Stationery (0)' })).toBeVisible();
    expect(screen.getAllByText('Books')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Create RFQ' }));
    expect(create).toHaveBeenLastCalledWith('RFQ', [1, 2, 3]);
    fireEvent.click(screen.getByRole('button', { name: 'Create RFP' }));
    expect(create).toHaveBeenLastCalledWith('RFP', [1, 2, 3]);
  });

  it('keeps removed requests available without sourcing them in the old group', () => {
    const create = vi.fn();
    render(<GroupedSourcingRequests records={records} documents={[]} search="" onCreate={create} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove REQ-0001 from group' }));
    expect(screen.getByRole('button', { name: 'Ungrouped (1)' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Create RFQ' }));
    expect(create).toHaveBeenLastCalledWith('RFQ', [2]);
    fireEvent.click(screen.getByRole('button', { name: 'Stationery (1)' }));
    fireEvent.change(screen.getByLabelText('Add request to group'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create RFQ' }));
    expect(create).toHaveBeenLastCalledWith('RFQ', [1, 3]);
  });

  it('removes every saved draft member and restores availability after discard', () => {
    const documents = [{ id: 10, requisition: 1, requisition_ids: [1, 2], kind: 'RFQ', status: 'DRAFT' }] as SolicitationRecord[];
    const props = { records, search: '', onCreate: vi.fn() };
    const { rerender } = render(<GroupedSourcingRequests {...props} documents={documents} />);
    expect(within(screen.getByRole('table')).queryByText('Soap')).not.toBeInTheDocument();
    expect(within(screen.getByRole('table')).queryByText('Brooms')).not.toBeInTheDocument();
    expect(screen.getByText('Books')).toBeVisible();
    rerender(<GroupedSourcingRequests {...props} documents={[]} />);
    expect(screen.getByRole('button', { name: 'Cleaning (2)' })).toBeVisible();
  });

  it('keeps all group members when searching and excludes non-approved and direct purchases', () => {
    const create = vi.fn();
    render(<GroupedSourcingRequests records={[...records,
      { ...records[0], id: 4, title: 'Draft', status: 'DRAFT' },
      { ...records[0], id: 5, title: 'Direct', single_source_purchase: { id: 1 } } as RequisitionRecord,
    ]} documents={[]} search="Soap" onCreate={create} />);
    expect(screen.queryByText('Brooms')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cleaning (2)' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Create RFQ' }));
    expect(create).toHaveBeenCalledWith('RFQ', [1, 2]);
  });

  it('counts backend methods and document members once, including combined RFPs', () => {
    const summary = sourcingSummary([
      ...records,
      { ...records[0], id: 4, procurement_method: 'restricted_tender' },
      { ...records[0], id: 5, procurement_method: 'single_source' },
      { ...records[0], id: 6, status: 'DRAFT', procurement_method: 'rfq' },
    ], [{ requisition: 1, requisition_ids: [1, 2], kind: 'RFP' }] as SolicitationRecord[]);
    expect(summary).toEqual({ active: 4, competitive: 2, tender: 1, direct: 1 });
  });
});
