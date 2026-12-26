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

  it('says a short line when there are no rows', () => {
    render(
      <DataTable
        label="Orders"
        columns={columns}
        rows={[]}
        rowKey={(row) => row.id}
        empty={{ title: 'No orders match these filters.' }}
      />,
    );
    expect(screen.getByText('No orders match these filters.')).toBeInTheDocument();
    expect(screen.queryByRole('heading')).toBeNull();
  });

  it('shows the full empty state when there is a next step', () => {
    render(
      <DataTable
        label="Orders"
        columns={columns}
        rows={[]}
        rowKey={(row) => row.id}
        empty={{
          title: 'No orders yet',
          description: 'Orders appear once a requisition is approved.',
        }}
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

  it('opens a row by click or keyboard and highlights the active one', async () => {
    function Harness() {
      const [active, setActive] = useState<number | null>(null);
      return (
        <DataTable
          label="Orders"
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          activeRow={{ activeKey: active, onActivate: (row) => setActive(row.id) }}
        />
      );
    }
    render(<Harness />);
    const [, paper, toner] = screen.getAllByRole('row');
    await userEvent.click(within(paper).getByText('Paper'));
    expect(paper).toHaveAttribute('aria-selected', 'true');
    expect(toner).toHaveAttribute('aria-selected', 'false');
    toner.focus();
    await userEvent.keyboard('{Enter}');
    expect(toner).toHaveAttribute('aria-selected', 'true');
    expect(paper).toHaveAttribute('aria-selected', 'false');
  });

  it('adds total lines under the rows', () => {
    render(
      <DataTable
        label="Orders"
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        totals={[{ key: 'all', label: 'Total', values: { amount: '30' } }]}
      />,
    );
    const total = screen.getByRole('rowheader', { name: 'Total' }).closest('tr')!;
    expect(within(total).getByText('30')).toHaveClass('text-left');
    expect(within(total).getByText('30')).not.toHaveClass('text-right');
  });

  it('leaves out total lines when there are no rows', () => {
    render(
      <DataTable
        label="Orders"
        columns={columns}
        rows={[]}
        rowKey={(row) => row.id}
        totals={[{ key: 'all', label: 'Total', values: { amount: '0' } }]}
      />,
    );
    expect(screen.queryByRole('rowheader', { name: 'Total' })).toBeNull();
  });

  it('can hide a column on narrow screens', () => {
    render(
      <DataTable
        label="Orders"
        columns={[columns[0], { ...columns[1], hideBelow: 'xl' }]}
        rows={rows}
        rowKey={(row) => row.id}
      />,
    );
    expect(screen.getByRole('columnheader', { name: 'Amount' })).toHaveClass(
      'hidden',
      'xl:table-cell',
    );
    expect(screen.getByText('20')).toHaveClass('hidden', 'xl:table-cell');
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
