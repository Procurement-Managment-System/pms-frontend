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
vi.mock('./procurement/QuotationPreparation.tsx', () => ({ QuotationPreparation: () => <p>RFQ item preparation</p> }));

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

  it('has one workspace for item-level quotation preparation', async () => {
    render(<SingleSourceProcurementPage navigate={vi.fn()} onViewDrafts={vi.fn()} />);
    expect(await screen.findByText('RFQ item preparation')).toBeVisible();
    expect(screen.queryByText('Ready to convert')).not.toBeInTheDocument();
    expect(screen.getAllByRole('heading', { name: 'Sourcing', exact: true })).toHaveLength(1);
  });

  it('does not offer the old create sourcing menu', async () => {
    render(<SingleSourceProcurementPage navigate={vi.fn()} onViewDrafts={vi.fn()} />);
    await screen.findByText('RFQ item preparation');
    expect(screen.queryByRole('button', { name: /create sourcing/i })).not.toBeInTheDocument();
  });

  it('shows existing direct procurement records without opening the old route selector', async () => {
    vi.mocked(requisitionsApi.listApproved).mockResolvedValue([
      { ...requests[0], procurement_method: 'direct', sourcing_status: 'DRAFT' },
    ]);
    render(<SingleSourceProcurementPage navigate={vi.fn()} onViewDrafts={vi.fn()} />);
    await screen.findByText('RFQ item preparation');
    fireEvent.click(screen.getByRole('tab', { name: /Direct Procurement/ }));
    expect(screen.getByText('Soap')).toBeVisible();
    expect(screen.queryByRole('button', { name: /open route|start sourcing/i })).not.toBeInTheDocument();
  });

  it('refreshes document ownership and card counts after a save event', async () => {
    render(<SingleSourceProcurementPage navigate={vi.fn()} onViewDrafts={vi.fn()} />);
    await screen.findByText('RFQ item preparation');
    vi.mocked(solicitationsApi.list).mockResolvedValue([
      { requisition: 1, requisition_ids: [1, 2], kind: 'RFQ', status: 'DRAFT' },
    ] as SolicitationRecord[]);
    window.dispatchEvent(new CustomEvent('greenhill:records-changed'));
    await waitFor(() => expect(solicitationsApi.list).toHaveBeenCalledTimes(2));
    const metric = screen.getByText('RFQ / RFP routes').closest('article')!;
    expect(await within(metric).findByText('2')).toBeVisible();
  });

  it('opens the single-source form from the overview and returns to it', async () => {
    render(<SingleSourceProcurementPage navigate={vi.fn()} onViewDrafts={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Record single-source purchase' }));
    expect(await screen.findByRole('heading', { name: 'Record a single-source purchase' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByRole('heading', { name: 'Sourcing & RFQs' })).toBeVisible();
  });

  it('shows a load failure without misleading zero cards or create controls', async () => {
    vi.mocked(solicitationsApi.list).mockRejectedValue(new Error('Could not load sourcing.'));
    render(<SingleSourceProcurementPage navigate={vi.fn()} onViewDrafts={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load sourcing.');
    expect(screen.queryByRole('button', { name: 'Create RFQ' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Record single-source purchase' })).not.toBeInTheDocument();
    const metric = screen.getByText('Active sourcing').closest('article')!;
    expect(within(metric).getByText('—')).toBeVisible();
  });
});
