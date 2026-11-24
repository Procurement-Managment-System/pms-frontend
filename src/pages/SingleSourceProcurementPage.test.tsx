import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SingleSourceProcurementPage } from './SingleSourceProcurementPage.tsx';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { solicitationsApi, type SolicitationRecord } from '../api/procurement/solicitations.ts';
import { procurementRulesApi } from '../api/configuration/procurementRules.ts';
import { suppliersApi } from '../api/suppliers.ts';

vi.mock('./procurement/CompetitiveSourcingWorkspace.tsx', () => ({
  CompetitiveSourcingWorkspace: ({ initialKind, initialIds }: { initialKind: string; initialIds: number[] }) =>
    <p>{initialKind} requests: {initialIds.join(',')}</p>,
  SourcingDocumentRegister: () => <p>Saved documents</p>,
}));

const requests = [
  { id: 1, title: 'Soap', status: 'APPROVED', category: 'Cleaning', items: [], sourcing_status: 'NOT_ASSIGNED' },
  { id: 2, title: 'Brooms', status: 'APPROVED', category: 'Cleaning', items: [], sourcing_status: 'NOT_ASSIGNED' },
  { id: 3, title: 'Books', status: 'APPROVED', category: 'Stationery', items: [], sourcing_status: 'NOT_ASSIGNED' },
] as unknown as RequisitionRecord[];

describe('Sourcing overview', () => {
  beforeEach(() => {
    vi.spyOn(requisitionsApi, 'listApproved').mockResolvedValue(requests);
    vi.spyOn(solicitationsApi, 'list').mockResolvedValue([]);
    vi.spyOn(procurementRulesApi, 'listActive').mockResolvedValue([]);
    vi.spyOn(suppliersApi, 'listActive').mockResolvedValue([]);
  });

  it('has one workspace and starts the existing RFP builder with the edited group', async () => {
    render(<SingleSourceProcurementPage navigate={vi.fn()} onViewDrafts={vi.fn()} />);
    expect(await screen.findByRole('button', { name: 'Cleaning (2)' })).toBeVisible();
    expect(screen.queryByText('Ready to convert')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Add request to group'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create RFP' }));
    expect(await screen.findByText('RFP requests: 1,2,3')).toBeVisible();
  });

  it('refreshes document ownership and card counts after a save event', async () => {
    render(<SingleSourceProcurementPage navigate={vi.fn()} onViewDrafts={vi.fn()} />);
    await screen.findByRole('button', { name: 'Cleaning (2)' });
    vi.mocked(solicitationsApi.list).mockResolvedValue([
      { requisition: 1, requisition_ids: [1, 2], kind: 'RFQ', status: 'DRAFT' },
    ] as SolicitationRecord[]);
    window.dispatchEvent(new CustomEvent('greenhill:records-changed'));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Cleaning (2)' })).not.toBeInTheDocument());
    expect(await screen.findByText('Books')).toBeVisible();
    const metric = screen.getByText('RFQ / RFP routes').closest('article')!;
    expect(within(metric).getByText('2')).toBeVisible();
  });

  it('shows a load failure without misleading zero cards or create controls', async () => {
    vi.mocked(solicitationsApi.list).mockRejectedValue(new Error('Could not load sourcing.'));
    render(<SingleSourceProcurementPage navigate={vi.fn()} onViewDrafts={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load sourcing.');
    expect(screen.queryByRole('button', { name: 'Create RFQ' })).not.toBeInTheDocument();
    const metric = screen.getByText('Active sourcing').closest('article')!;
    expect(within(metric).getByText('—')).toBeVisible();
  });
});
