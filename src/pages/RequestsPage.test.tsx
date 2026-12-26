import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RequestsPage } from './RequestsPage.tsx';
import { requisitionsApi } from '../api/requisitions/requisitions.ts';
import type { RequisitionRecord } from '../api/requisitions/requisitions.ts';

vi.mock('../api/requisitions/requisitions.ts', () => ({
  requisitionsApi: { list: vi.fn(), listAll: vi.fn() },
  resolveRequesterVisibleStatuses: vi.fn(async (records) => records),
}));
const records = Array.from({ length: 8 }, (_, index) => ({
  id: index + 1,
  title: `Request ${index + 1}`,
  department_name: index % 2 ? 'ICT' : 'Health',
  request_type_display: 'Goods',
  status: index % 2 ? 'APPROVED' : 'SUBMITTED',
  items: [{ quantity: 2 }],
  updated_at: '2026-11-23T08:00:00Z',
  created_at: '2026-11-20T08:00:00Z',
})) as RequisitionRecord[];
beforeEach(() => {
  vi.mocked(requisitionsApi.list).mockResolvedValue(records);
  vi.mocked(requisitionsApi.listAll).mockResolvedValue(records);
});

it('combines table filters without changing the overview totals and opens the matching record', async () => {
  const view = vi.fn();
  render(<RequestsPage onViewRequest={view} />);
  await screen.findByText('Request 1');
  const tablePanel = screen
    .getByRole('heading', { name: 'Requests', exact: true })
    .closest('section')!;
  expect(
    within(tablePanel).queryByRole('combobox', { name: 'Filter by department' }),
  ).not.toBeInTheDocument();
  await userEvent.selectOptions(
    within(tablePanel).getByRole('combobox', { name: 'Filter by status' }),
    'Approved',
  );
  await userEvent.type(within(tablePanel).getByRole('searchbox'), 'Request 6');
  expect(screen.getByText('Request 6')).toBeVisible();
  expect(screen.queryByText('Request 2')).not.toBeInTheDocument();
  expect(
    within(screen.getByRole('region', { name: 'Request summary' })).getAllByText('8'),
  ).toHaveLength(1);
  expect(within(screen.getByRole('region', { name: 'Request summary' })).getAllByText('4')).toHaveLength(2);
  await userEvent.click(screen.getByRole('button', { name: /^View request/ }));
  expect(view).toHaveBeenCalledWith(6);
  expect(screen.queryByText('Request trend')).not.toBeInTheDocument();
});

it('resets pagination when filters change and keeps all filtered rows reachable', async () => {
  const expandedRecords = Array.from({ length: 23 }, (_, index) => ({
    ...records[0],
    id: index + 1,
    title: `Request ${index + 1}`,
    created_at: `2026-11-${String(20 + Math.floor(index / 23)).padStart(2, '0')}T08:00:00Z`,
  })) as RequisitionRecord[];
  vi.mocked(requisitionsApi.list).mockResolvedValue(expandedRecords);
  render(<RequestsPage onViewRequest={vi.fn()} />);
  await screen.findByText('Request 23');
  await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
  expect(screen.getByText('Request 3')).toBeVisible();
  expect(screen.getByText('Showing 21–23 of 23')).toBeVisible();
  await userEvent.type(screen.getByRole('searchbox', { name: 'Search requests' }), 'Request 23');
  expect(screen.getByText('Request 23')).toBeVisible();
  expect(screen.getByText('Showing 1–1 of 1')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));
  expect(screen.getByText('Showing 1–20 of 23')).toBeVisible();
});

it('retries a failed load from inside the table', async () => {
  vi.mocked(requisitionsApi.list).mockRejectedValueOnce(new Error('Connection interrupted'));
  render(<RequestsPage onViewRequest={vi.fn()} />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Connection interrupted');
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await screen.findByText('Request 1');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('retains Finance review filters, columns and its separate data scope', async () => {
  render(<RequestsPage financeView onViewRequest={vi.fn()} />);
  await screen.findByText('Request 1');
  expect(requisitionsApi.listAll).toHaveBeenCalled();
  expect(screen.getByRole('columnheader', { name: 'Estimated Cost' })).toBeVisible();
  await userEvent.selectOptions(
    screen.getByRole('combobox', { name: 'Filter by status' }),
    'Approved',
  );
  await waitFor(() => expect(screen.queryByText('Request 1')).not.toBeInTheDocument());
  expect(screen.getByText('Request 8')).toBeVisible();
});


it('counts approved separately from in-progress and leaves delivered records filterable', async () => {
  vi.mocked(requisitionsApi.list).mockResolvedValue([
    ...records, { ...records[0], id: 9, title: 'Delivered request', status: 'DELIVERED' },
  ]);
  render(<RequestsPage onViewRequest={vi.fn()} />);
  await screen.findByText('Delivered request');
  const summary = within(screen.getByRole('region', { name: 'Request summary' }));
  expect(summary.getByText('Approved')).toBeVisible();
  expect(summary.queryByText('Delivered')).not.toBeInTheDocument();
  expect(summary.getAllByText('4')).toHaveLength(2);
  expect(summary.getByText('9')).toBeVisible();
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Filter by status' }), 'Delivered');
  expect(screen.getByText('Delivered request')).toBeVisible();
  expect(screen.queryByText('Request 1')).not.toBeInTheDocument();
});
