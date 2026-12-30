import { ToastViewport } from '../layout/ToastViewport.tsx';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { purchaseOrdersApi, type PurchaseOrderRecord } from '../../api/procurement/purchaseOrders.ts';
import { PurchaseOrderSigningPanel } from './PurchaseOrderSigningPanel.tsx';
import { PurchaseOrderDispatchPanel } from './PurchaseOrderDispatchPanel.tsx';

const order = { id: 1, reference: 'PO-000001', signing_state: 'UNSIGNED', delivery_status: 'PENDING', distribution_recipient_ids: [] } as PurchaseOrderRecord;

describe('purchase order signing', () => {
  it('offers the PDF and editable XLSX template as separate downloads', async () => {
    vi.spyOn(purchaseOrdersApi, 'signatureStatus').mockResolvedValue({ configured: false });
    const downloadDocument = vi.spyOn(purchaseOrdersApi, 'downloadDocument').mockResolvedValue(undefined);
    const downloadTemplate = vi.spyOn(purchaseOrdersApi, 'downloadTemplate').mockResolvedValue(undefined);
    render(<PurchaseOrderSigningPanel order={order} role="procurement" onChange={vi.fn()} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Download PDF' }));
    await waitFor(() => expect(downloadDocument).toHaveBeenCalledWith(order));
    fireEvent.click(screen.getByRole('button', { name: 'Download XLSX template' }));
    await waitFor(() => expect(downloadTemplate).toHaveBeenCalledWith(order));
  });

  it('allows procurement to send the order to the CFO', async () => {
    vi.spyOn(purchaseOrdersApi, 'signatureStatus').mockResolvedValue({ configured: true });
    const signing = vi.spyOn(purchaseOrdersApi, 'signing').mockResolvedValue({ ...order, signing_state: 'PENDING_CFO' });
    const changed = vi.fn();
    render(<PurchaseOrderSigningPanel order={order} role="procurement" onChange={changed} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Send to CFO for signing' }));
    await waitFor(() => expect(signing).toHaveBeenCalledWith(1, 'request_cfo'));
    expect(changed).toHaveBeenCalledWith(expect.objectContaining({ signing_state: 'PENDING_CFO' }));
  });

  it('refreshes supplier dispatch status after CFO signing', async () => {
    vi.spyOn(purchaseOrdersApi, 'signatureStatus').mockResolvedValue({ configured: true });
    vi.spyOn(purchaseOrdersApi, 'signing').mockResolvedValue({ ...order, signing_state: 'SIGNED' });
    vi.spyOn(purchaseOrdersApi, 'detail').mockResolvedValue({ ...order, signing_state: 'SIGNED', delivery_status: 'SENT' });
    const changed = vi.fn();
    render(<><ToastViewport /><PurchaseOrderSigningPanel order={{ ...order, signing_state: 'PENDING_CFO' }} role="cfo" onChange={changed} /></>);
    fireEvent.click(await screen.findByRole('button', { name: 'Sign purchase order' }));
    expect(await screen.findByText('Purchase order signed and sent to the supplier.')).toBeVisible();
    expect(screen.getByText('Purchase order signed and sent successfully.')).toHaveClass('toast-success');
    expect(purchaseOrdersApi.detail).toHaveBeenCalledWith(order.id);
    expect(changed).toHaveBeenCalledWith(expect.objectContaining({ delivery_status: 'SENT' }));
  });

  it('sends the saved PO directly to its supplier without requiring internal copy recipients', async () => {
    const send = vi.fn();
    render(<PurchaseOrderDispatchPanel order={{ ...order, supplier_email: 'vendor@example.test', signing_state: 'UNSIGNED' }} busy={false} onSend={send} onChange={vi.fn()} />);
    const button = screen.getByRole('button', { name: 'Send purchase order' });
    fireEvent.click(button);
    expect(send).toHaveBeenCalledWith([]);
  });

  it('routes an award-backed PO to the CFO instead of offering a supplier send', async () => {
    vi.spyOn(purchaseOrdersApi, 'signatureStatus').mockResolvedValue({ configured: false });
    const signing = vi.spyOn(purchaseOrdersApi, 'signing').mockResolvedValue({ ...order, requires_cfo_signature: true, signing_state: 'PENDING_CFO' });
    const changed = vi.fn();
    render(<PurchaseOrderDispatchPanel order={{ ...order, requires_cfo_signature: true }} busy={false} onSend={vi.fn()} onChange={changed} />);
    expect(screen.queryByRole('button', { name: 'Send purchase order' })).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: 'Send to CFO for signing' }));
    await waitFor(() => expect(signing).toHaveBeenCalledWith(1, 'request_cfo'));
    expect(changed).toHaveBeenCalledWith(expect.objectContaining({ signing_state: 'PENDING_CFO' }));
  });

  it('lets procurement retry a CFO-signed award PO whose supplier email failed', () => {
    const send = vi.fn();
    render(<PurchaseOrderDispatchPanel order={{ ...order, requires_cfo_signature: true, signing_state: 'SIGNED', delivery_status: 'FAILED' }} busy={false} onSend={send} onChange={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Retry sending to supplier' }));
    expect(send).toHaveBeenCalledWith([]);
  });
});
