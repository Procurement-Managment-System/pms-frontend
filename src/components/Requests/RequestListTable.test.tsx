import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { RequestListTable } from './RequestListTable.tsx';

const request = (overrides: Partial<RequisitionRecord> = {}) =>
  ({
    id: 12,
    title: 'Lab reagents',
    department_name: 'Science',
    request_type_display: 'Goods',
    status: 'SUBMITTED',
    is_emergency: false,
    estimated_total: '250000',
    items: [{ quantity: 3 }, { quantity: 2 }],
    created_at: '2026-11-02T08:00:00Z',
    updated_at: '2026-11-03T08:00:00Z',
    current_level_name: 'Finance',
    ...overrides,
  }) as RequisitionRecord;

const headers = () => screen.getAllByRole('columnheader').map((header) => header.textContent);

describe('RequestListTable', () => {
  it('gives every requester column a header, including Status', () => {
    render(
      <RequestListTable
        title="Request list"
        requests={[request({ is_emergency: true })]}
        loading={false}
        emptyMessage="None"
        onViewRequest={() => {}}
      />,
    );
    expect(headers()).toEqual([
      'Request ID',
      'Request',
      'Department',
      'Category',
      'Items',
      'Updated',
      'Status',
      'Action',
    ]);
    const row = screen.getAllByRole('row')[1];
    expect(within(row).getByText('5')).toBeInTheDocument();
    expect(within(row).getByText('Emergency')).toBeInTheDocument();
    expect(within(row).getByText('Pending approval')).toBeInTheDocument();
    expect(screen.getByText('1 results')).toBeInTheDocument();
  });

  it('shows cost and stage for finance and opens a request', async () => {
    const onViewRequest = vi.fn();
    render(
      <RequestListTable
        title="Request list"
        look="finance"
        requests={[
          request(),
          request({
            id: 13,
            estimated_total: null,
            items: [{ quantity: 1, unit_price: null }] as never,
          }),
        ]}
        loading={false}
        emptyMessage="None"
        onViewRequest={onViewRequest}
      />,
    );
    expect(headers()).toEqual([
      'Requisition #',
      'Title / Description',
      'Estimated Cost',
      'Department',
      'Status',
      'Date',
      'Action',
    ]);
    expect(screen.getByText('UGX 250,000')).toBeInTheDocument();
    expect(screen.getByText('Pricing incomplete')).toBeInTheDocument();
    expect(screen.getAllByText('Stage: Finance')).toHaveLength(2);
    await userEvent.click(screen.getAllByRole('button', { name: /^View request/ })[1]);
    expect(onViewRequest).toHaveBeenCalledWith(13);
  });

  it('explains an empty or failed list', () => {
    const { rerender } = render(
      <RequestListTable
        title="Request list"
        requests={[]}
        loading={false}
        emptyMessage="No requests match these filters."
        onViewRequest={() => {}}
      />,
    );
    expect(screen.getByText('No requests match these filters.')).toBeInTheDocument();
    rerender(
      <RequestListTable
        title="Request list"
        requests={[]}
        loading={false}
        error="Requests could not be loaded."
        emptyMessage="No requests match these filters."
        onViewRequest={() => {}}
      />,
    );
    expect(screen.getByText('Requests could not be loaded.')).toBeInTheDocument();
  });
});
