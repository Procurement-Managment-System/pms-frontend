import { ToastViewport } from '../../components/layout/ToastViewport.tsx';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CompetitiveSourcingWorkspace, SourcingDocumentRegister } from './CompetitiveSourcingWorkspace.tsx';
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

  it('keeps the ticked suppliers when the saved draft is opened again', async () => {
    sessionStorage.clear();
    const quotation = { id: 6, title: 'Wiring RFP', reference: 'RFP-6', content: { kind: 'RFP', instructions: '', items: [{ id: 11, requisition_id: 2 }] } } as QuotationFile;
    const suppliers = [1, 2, 3, 4].map((id) => ({ id, name: `Supplier ${id}`, email: `s${id}@example.test`, status: 'ACTIVE' }));
    vi.spyOn(requisitionsApi, 'listAll').mockResolvedValue([{ id: 2, status: 'APPROVED', title: 'Wiring', items: [], department_name: 'ICT' } as unknown as RequisitionRecord]);
    vi.spyOn(suppliersApi, 'listActive').mockResolvedValue(suppliers as Awaited<ReturnType<typeof suppliersApi.listActive>>);
    vi.spyOn(solicitationsApi, 'list').mockResolvedValue([]);
    const draft = { id: 21, title: 'Wiring RFP', status: 'DRAFT', effective_status: 'DRAFT', kind: 'RFP', invitation_mode: 'INVITED', prepared_quotation: 6, requisition: 2, requisition_ids: [2], closing_at: '2099-12-10T09:00:00Z', opening_at: '2099-12-10T10:00:00Z' } as SolicitationRecord;
    vi.spyOn(solicitationsApi, 'createBatch').mockResolvedValue([draft]);
    const first = render(<CompetitiveSourcingWorkspace initialKind="RESTRICTED_TENDER" initialIds={[2]} preparedQuotation={quotation} onBack={() => {}} />);
    await waitFor(() => expect(screen.queryByText(/Loading approved requests/)).not.toBeInTheDocument());
    for (const name of ['Supplier 1', 'Supplier 2', 'Supplier 3']) fireEvent.click(await screen.findByRole('checkbox', { name: new RegExp(name) }));
    fireEvent.change(screen.getByLabelText('Closing date and time (EAT)'), { target: { value: '2099-12-10T12:00' } });
    expect(screen.getByRole('checkbox', { name: /Supplier 4/ })).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Opening date and time/), { target: { value: '2099-12-10T13:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save & review document' }));
    expect(await screen.findByText(/Supplier 1, Supplier 2, Supplier 3/)).toBeInTheDocument();
    first.unmount();

    render(<CompetitiveSourcingWorkspace existing={draft} onBack={() => {}} />);
    expect(await screen.findByText(/Supplier 1, Supplier 2, Supplier 3/)).toBeInTheDocument();
  });

  it.each(['SENT', 'FAILED', 'PENDING', 'EMPTY'])('checks all invitations before leaving an open tender (%s)', async (status) => {
    const draft = {
      id: 35, reference: 'RFP-35', kind: 'RFP', prepared_quotation: 5, invitation_mode: 'OPEN',
      status: 'DRAFT', effective_status: 'DRAFT', closing_at: '2099-12-10T09:00:00Z',
    } as SolicitationRecord;
    const published: SolicitationRecord = {
      ...draft, status: 'PUBLISHED', effective_status: 'PUBLISHED',
      invitations: status === 'EMPTY' ? [] : [{ delivery_status: 'SENT' }, { delivery_status: status }],
    };
    vi.spyOn(requisitionsApi, 'listAll').mockResolvedValue([]);
    vi.spyOn(suppliersApi, 'listActive').mockResolvedValue([]);
    vi.spyOn(solicitationsApi, 'list').mockResolvedValue([]);
    vi.spyOn(solicitationsApi, 'publishBatch').mockResolvedValue([published]);
    vi.spyOn(solicitationsApi, 'get').mockResolvedValue(published);
    const onBack = vi.fn();
    render(<><ToastViewport /><CompetitiveSourcingWorkspace existing={draft} onBack={onBack} /></>);
    fireEvent.click(await screen.findByRole('button', { name: /Publish & send/ }));
    if (status === 'SENT') {
      expect(await screen.findByText('RFP-35 sent successfully.')).toHaveClass('toast-success');
      expect(onBack).toHaveBeenCalledOnce();
    } else {
      expect(await screen.findByText(/failed to send|awaiting confirmation|No supplier invitations/)).toBeVisible();
      expect(screen.queryByText(/sent successfully/)).toBeNull();
      expect(onBack).not.toHaveBeenCalled();
    }
  });
});

describe('closing an RFQ early', () => {
  const rfq = {
    id: 4, requisition: 13, requisition_title: 'Chalk', kind: 'RFQ', reference: 'RFQ-000004',
    instructions: '', closing_at: '2026-12-31T06:11:00Z', status: 'PUBLISHED', effective_status: 'PUBLISHED',
    invitation_mode: 'INVITED', invitations: [{ delivery_status: 'SENT', supplier_name: 'Afasha' }],
  } as SolicitationRecord;

  it('offers Close now only when every invited supplier has responded, after confirmation', async () => {
    vi.spyOn(solicitationsApi, 'list').mockResolvedValue([{ ...rfq, can_close_early: true }]);
    const close = vi.spyOn(solicitationsApi, 'closeEarly').mockResolvedValue({ ...rfq, effective_status: 'CLOSED' });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    render(<SourcingDocumentRegister onOpen={() => {}} />);
    const button = await screen.findByRole('button', { name: 'Close now' });
    fireEvent.click(button);
    expect(close).not.toHaveBeenCalled();
    fireEvent.click(button);
    await waitFor(() => expect(close).toHaveBeenCalledWith(4));
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it('hides Close now while suppliers are still expected', async () => {
    vi.spyOn(solicitationsApi, 'list').mockResolvedValue([{ ...rfq, can_close_early: false }]);
    render(<SourcingDocumentRegister onOpen={() => {}} />);
    await screen.findByText('RFQ-000004', { exact: false });
    expect(screen.queryByRole('button', { name: 'Close now' })).not.toBeInTheDocument();
  });
});
