import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SupplierQuoteNegotiationPanel } from './SupplierQuoteNegotiationPanel.tsx';

const apis = vi.hoisted(() => ({ negotiateQuote: vi.fn(), negotiateQuotation: vi.fn() }));
vi.mock('../../api/procurement/evaluations.ts', () => ({ evaluationsApi: apis }));
vi.mock('../../api/supplierPortal.ts', () => ({ supplierPortalApi: apis }));

const offer = {
  id: 4,
  actor: 'PROCUREMENT' as const,
  action: 'OFFER' as const,
  amount: '900.00',
  lines: [{ line_key: 'item-1', quantity: 2, unit_price: '450.00', line_total: '900.00' }],
  message: 'Please review this price.',
  actor_name: 'Procurement Officer',
  created_at: '2026-12-10T09:00:00Z',
};

describe('SupplierQuoteNegotiationPanel', () => {
  beforeEach(() => {
    apis.negotiateQuote.mockReset();
    apis.negotiateQuotation.mockReset();
  });

  it('lets Procurement send a counter-offer with item prices and a message', async () => {
    apis.negotiateQuote.mockResolvedValue({ ...offer, id: 5, amount: '860.00', actor: 'PROCUREMENT', message: 'Can you meet this price?' });
    render(<SupplierQuoteNegotiationPanel
      quoteId={12}
      amount="1000.00"
      originalAmount="1000.00"
      lines={[{ line_key: 'item-1', quantity: 2, unit_price: '500.00', line_total: '1000.00' }]}
      initialHistory={[{ ...offer, actor: 'SUPPLIER', amount: '1000.00', message: 'Our submitted price.' }]}
      side="PROCUREMENT"
    />);

    await userEvent.clear(screen.getByLabelText('Item item-1 · qty 2'));
    await userEvent.type(screen.getByLabelText('Item item-1 · qty 2'), '430');
    await userEvent.type(screen.getByLabelText('Message'), 'Can you meet this price?');
    await userEvent.click(screen.getByRole('button', { name: 'Send offer' }));

    expect(apis.negotiateQuote).toHaveBeenCalledWith(12, {
      action: 'OFFER', amount: '860.00',
      lines: [{ line_key: 'item-1', quantity: 2, unit_price: '430' }],
      message: 'Can you meet this price?',
    });
    expect(await screen.findByText('Offer sent.')).toBeInTheDocument();
    expect(screen.getByText('Can you meet this price?')).toBeInTheDocument();
  });

  it('lets a supplier accept Procurement’s offer and records the agreed amount', async () => {
    apis.negotiateQuotation.mockResolvedValue({
      id: 5, actor: 'SUPPLIER', action: 'ACCEPTED', amount: null, lines: null,
      message: 'Offer accepted.', actor_name: 'Supplier User', created_at: '2026-12-10T09:10:00Z',
    });
    render(<SupplierQuoteNegotiationPanel
      quoteId={12}
      amount="1000.00"
      lines={[]}
      initialHistory={[{ ...offer, lines: null }]}
      side="SUPPLIER"
    />);

    await userEvent.click(screen.getByRole('button', { name: 'Accept offer' }));

    expect(apis.negotiateQuotation).toHaveBeenCalledWith(12, { action: 'ACCEPTED', message: 'Offer accepted.' });
    expect(await screen.findByText(/Agreed price:/)).toBeInTheDocument();
    expect(screen.getByText('The price is agreed. Continue with evaluation.')).toBeInTheDocument();
  });
});
