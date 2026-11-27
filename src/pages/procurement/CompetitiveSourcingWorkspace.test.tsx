import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CompetitiveSourcingWorkspace } from './CompetitiveSourcingWorkspace.tsx';
import { requisitionsApi, type RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { solicitationsApi, type SolicitationRecord } from '../../api/procurement/solicitations.ts';
import { suppliersApi } from '../../api/suppliers.ts';
import type { QuotationFile } from '../../api/procurement/quotationFiles.ts';

describe('prepared document sourcing', () => {
  it('saves direct sourcing without loading or selecting an administrator rule', async () => {
    const quotation = { id: 5, title: 'Equipment RFQ', reference: 'RFQ-5', content: { kind: 'RFQ', instructions: '', items: [{ id: 10, requisition_id: 1 }] } } as QuotationFile;
    vi.spyOn(requisitionsApi, 'listAll').mockResolvedValue([{ id: 1, status: 'APPROVED', title: 'Equipment', items: [], department_name: 'ICT' } as unknown as RequisitionRecord]);
    vi.spyOn(suppliersApi, 'listActive').mockResolvedValue([]);
    vi.spyOn(solicitationsApi, 'list').mockResolvedValue([]);
    const create = vi.spyOn(solicitationsApi, 'createBatch').mockResolvedValue([{ id: 9, title: 'Equipment RFQ', status: 'DRAFT' } as SolicitationRecord]);
    render(<CompetitiveSourcingWorkspace initialKind="DIRECT" initialIds={[1]} preparedQuotation={quotation} onBack={() => {}} />);
    await screen.findByRole('heading', { name: 'Direct procurement details' });
    await waitFor(() => expect(screen.queryByText(/Loading approved requests/)).not.toBeInTheDocument());
    expect(screen.queryByText('Sourcing rule')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Closing date and time (EAT)'), { target: { value: '2099-12-10T12:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save & review document' }));
    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create.mock.calls[0][0][0]).toMatchObject({ prepared_quotation: 5, requisitions: [1], kind: 'DIRECT' });
    expect(create.mock.calls[0][0][0]).not.toHaveProperty('procurement_rule');
  });
});
