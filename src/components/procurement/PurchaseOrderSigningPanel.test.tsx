import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { purchaseOrdersApi, type PurchaseOrderRecord } from '../../api/procurement/purchaseOrders.ts';
import { PurchaseOrderSigningPanel } from './PurchaseOrderSigningPanel.tsx';
import { PurchaseOrderDispatchPanel } from './PurchaseOrderDispatchPanel.tsx';

const order = { id: 1, reference: 'PO-000001', signing_state: 'UNSIGNED', delivery_status: 'PENDING', distribution_recipient_ids: [] } as PurchaseOrderRecord;

describe('purchase order signing', () => {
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
    render(<PurchaseOrderSigningPanel order={{ ...order, signing_state: 'PENDING_CFO' }} role="cfo" onChange={changed} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Sign purchase order' }));
    expect(await screen.findByText('Purchase order signed and sent to the supplier.')).toBeVisible();
    expect(purchaseOrdersApi.detail).toHaveBeenCalledWith(order.id);
    expect(changed).toHaveBeenCalledWith(expect.objectContaining({ delivery_status: 'SENT' }));
  });

  it('requires a selected store manager and finance recipient before sending', async () => {
    vi.spyOn(purchaseOrdersApi, 'recipients').mockResolvedValue([
      { id: 3, name: 'Store manager', email: 'store@example.test', roles: ['store'] },
      { id: 4, name: 'Finance user', email: 'finance@example.test', roles: ['finance'] },
    ]);
    const send = vi.fn();
    render(<PurchaseOrderDispatchPanel order={{ ...order, signing_state: 'SIGNED' }} busy={false} onSend={send} />);
    const button = screen.getByRole('button', { name: 'Send signed order' });
    expect(button).toBeDisabled();
    fireEvent.click(await screen.findByLabelText(/Store manager ·/));
    expect(button).toBeDisabled();
    fireEvent.click(screen.getByLabelText(/Finance user ·/));
    fireEvent.click(button);
    expect(send).toHaveBeenCalledWith([3, 4]);
  });
});
