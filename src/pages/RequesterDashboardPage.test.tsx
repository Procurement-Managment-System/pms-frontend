import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RequesterDashboardPage } from './RequesterDashboardPage.tsx';

const records = [
  {
    id: 42,
    title: 'Medical supplies',
    status: 'SUBMITTED',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    category: 'Medical',
    items: [{ custom_name: 'Tape', quantity: 6 }],
  },
  {
    id: 43,
    title: 'Office equipment',
    status: 'APPROVED',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    category: 'Office',
    items: [{ custom_name: 'Desk', quantity: 1 }],
  },
  {
    id: 44,
    title: 'Travel supplies',
    status: 'RETURNED',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    category: 'Travel',
    items: [],
  },
];
vi.mock('../api/requisitions/requisitions.ts', () => ({
  requisitionsApi: { listMine: vi.fn(async () => records) },
  resolveRequesterVisibleStatuses: vi.fn(async (value) => value),
}));
afterEach(() => {
  cleanup();
  document.getElementById('requester-header-search')?.remove();
});

describe('Requester dashboard actions', () => {
  it('puts search into the top bar and filters requests without changing totals', async () => {
    const host = document.createElement('div');
    host.id = 'requester-header-search';
    document.body.appendChild(host);
    render(<RequesterDashboardPage navigate={vi.fn()} />);
    await screen.findByRole('button', { name: /^Medical supplies/ });
    const summary = screen.getByRole('region', { name: 'Request summary' });
    for (const label of ['Total requests', 'In review', 'Approved', 'Needs your attention']) {
      expect(within(summary).getByText(label)).toBeInTheDocument();
    }
    for (const label of [
      'Insights',
      'Requests over time',
      'Most requested items',
      'Requests by category',
    ]) {
      expect(screen.queryByText(label)).not.toBeInTheDocument();
    }
    await userEvent.type(within(host).getByRole('searchbox'), 'Office');
    expect(screen.queryByRole('button', { name: /^Medical supplies/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Office equipment/ })).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'Request summary' })).getByText('3'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(screen.getByRole('button', { name: /^Medical supplies/ })).toBeInTheDocument();
  });

  it('opens the selected request and keeps view-all and attention actions working', async () => {
    const navigate = vi.fn();
    const open = vi.fn();
    render(<RequesterDashboardPage navigate={navigate} onViewRequest={open} />);
    await screen.findByRole('button', { name: /^Medical supplies/ });
    await userEvent.click(screen.getByRole('button', { name: /^Medical supplies/ }));
    expect(open).toHaveBeenCalledWith(42);
    expect(screen.queryByRole('button', { name: 'New request' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'View all' }));
    expect(navigate).toHaveBeenCalledWith('Requests');
    await userEvent.click(
      within(screen.getByRole('region', { name: 'Action needed' })).getByRole('button'),
    );
    expect(open).toHaveBeenCalledWith(44);
    await waitFor(() => expect(screen.queryByRole('combobox')).not.toBeInTheDocument());
  });
});
