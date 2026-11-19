import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type Key } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DataTable, type DataTableColumn } from './DataTable.tsx';
import { pageWindow } from './pageWindow.ts';

type Row = { id: number; name: string; amount: string };
const rows: Row[] = [
  { id: 1, name: 'Paper', amount: '10' },
  { id: 2, name: 'Toner', amount: '20' },
];
const columns: DataTableColumn<Row>[] = [
  { key: 'name', header: 'Name', cell: (row) => row.name },
  { key: 'amount', header: 'Amount', align: 'end', cell: (row) => row.amount },
];

describe('DataTable', () => {
  it('draws a labelled table with headers and rows', () => {
    render(
      <DataTable
        label="Orders"
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        summary="Showing 2 of 2"
      />,
    );
    const table = screen.getByRole('region', { name: 'Orders' });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((th) => th.textContent),
    ).toEqual(['Name', 'Amount']);
    expect(within(table).getAllByRole('row')).toHaveLength(3);
    expect(screen.getByText('Showing 2 of 2')).toBeInTheDocument();
  });

  it('shows the empty state when there are no rows', () => {
    render(
      <DataTable
        label="Orders"
        columns={columns}
        rows={[]}
        rowKey={(row) => row.id}
        empty={{ title: 'No orders yet' }}
      />,
    );
    expect(screen.getByRole('heading', { name: 'No orders yet' })).toBeInTheDocument();
  });

  it('shows an error with a retry button', async () => {
    const onRetry = vi.fn();
    render(
      <DataTable
        label="Orders"
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        error="Server unavailable"
        onRetry={onRetry}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Server unavailable');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('marks the table busy while loading', () => {
    render(
      <DataTable label="Orders" columns={columns} rows={rows} rowKey={(row) => row.id} loading />,
    );
    expect(screen.getByRole('region', { name: 'Orders' })).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText('Paper')).not.toBeInTheDocument();
  });

  it('selects rows one by one or all at once', async () => {
    function Harness() {
      const [selected, setSelected] = useState<Key[]>([]);
      return (
        <DataTable
          label="Orders"
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          selection={{ selected, onChange: setSelected, rowLabel: (row) => `Select ${row.name}` }}
        />
      );
    }
    render(<Harness />);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Paper' }));
    expect(screen.getByRole('checkbox', { name: 'Select all rows on this page' })).toHaveProperty(
      'indeterminate',
      true,
    );
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select all rows on this page' }));
    expect(screen.getByRole('checkbox', { name: 'Select Toner' })).toBeChecked();
  });

  it('moves between pages', async () => {
    const onPageChange = vi.fn();
    render(
      <DataTable
        label="Orders"
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        pagination={{ page: 2, pageCount: 3, onPageChange }}
      />,
    );
    expect(screen.getByRole('button', { name: '2' })).toHaveAttribute('aria-current', 'page');
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(onPageChange).toHaveBeenCalledWith(3);
  });
});

describe('pageWindow', () => {
  it('keeps the current page near the middle of at most five pages', () => {
    expect(pageWindow(1, 3)).toEqual([1, 2, 3]);
    expect(pageWindow(6, 10)).toEqual([4, 5, 6, 7, 8]);
    expect(pageWindow(10, 10)).toEqual([6, 7, 8, 9, 10]);
  });
});
