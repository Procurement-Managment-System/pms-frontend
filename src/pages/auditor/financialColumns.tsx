import type { ReactNode } from 'react';
import {
  type AuditBudgetRow,
  type AuditInvoiceRow,
  type AuditOrderMatch,
  type AuditPaymentRow,
  type AuditRecordRef,
  type FinancialView,
} from '../../api/audit/auditor.ts';
import type { DataTableColumn } from '../../components/data/index.ts';
import { Badge } from '../../design-system/index.ts';
import { formatAmount, formatDate } from '../../lib/format/index.ts';
import { statusTone } from './auditorHelpers.ts';

export type FinancialRow = AuditOrderMatch | AuditInvoiceRow | AuditPaymentRow | AuditBudgetRow;
type Row = FinancialRow;

const amountCell = (value: string | null) => formatAmount(value);
const varianceCell = (value: string | null) => (
  <span className={Number(value) ? 'auditor-text-danger' : 'auditor-text-muted'}>
    {formatAmount(value)}
  </span>
);

/** Columns for each financial view. `viewButton` opens the underlying record. */
export function financialColumns(
  viewButton: (record: AuditRecordRef | null, reference: string) => ReactNode,
): Record<FinancialView, DataTableColumn<Row>[]> {
  return {
    orders: [
      {
        key: 'order',
        header: 'Order',
        cell: (row) => <strong>{(row as AuditOrderMatch).reference}</strong>,
        className: 'whitespace-nowrap',
      },
      {
        key: 'supplier',
        header: 'Supplier',
        cell: (row) => (
          <>
            <strong>{(row as AuditOrderMatch).supplier ?? '—'}</strong>
            <span className="auditor-sub">{(row as AuditOrderMatch).school}</span>
          </>
        ),
      },
      {
        key: 'value',
        header: 'Order value',
        align: 'end',
        cell: (row) => amountCell((row as AuditOrderMatch).order_value),
        className: 'tabular-nums',
      },
      {
        key: 'received',
        header: 'Received',
        align: 'end',
        cell: (row) => amountCell((row as AuditOrderMatch).received_value),
        className: 'tabular-nums',
      },
      {
        key: 'invoiced',
        header: 'Invoiced',
        align: 'end',
        cell: (row) => amountCell((row as AuditOrderMatch).invoiced_value),
        className: 'tabular-nums',
      },
      {
        key: 'paid',
        header: 'Paid',
        align: 'end',
        cell: (row) => amountCell((row as AuditOrderMatch).paid_value),
        className: 'tabular-nums',
      },
      {
        key: 'variance',
        header: 'Variance',
        align: 'end',
        cell: (row) => varianceCell((row as AuditOrderMatch).variance),
        className: 'tabular-nums',
      },
      {
        key: 'match',
        header: 'Match',
        cell: (row) => (
          <Badge tone={statusTone((row as AuditOrderMatch).match_status)}>
            {(row as AuditOrderMatch).match_label}
          </Badge>
        ),
      },
      {
        key: 'action',
        header: 'Action',
        cell: (row) =>
          viewButton((row as AuditOrderMatch).record, (row as AuditOrderMatch).reference),
      },
    ],
    invoices: [
      {
        key: 'invoice',
        header: 'Invoice',
        cell: (row) => <strong>{(row as AuditInvoiceRow).reference}</strong>,
      },
      {
        key: 'supplier',
        header: 'Supplier',
        cell: (row) => (row as AuditInvoiceRow).supplier ?? '—',
      },
      {
        key: 'order',
        header: 'Order',
        cell: (row) => (row as AuditInvoiceRow).purchase_order_reference ?? '—',
      },
      {
        key: 'date',
        header: 'Invoice date',
        cell: (row) => formatDate((row as AuditInvoiceRow).invoice_date),
        className: 'whitespace-nowrap',
      },
      {
        key: 'amount',
        header: 'Amount',
        align: 'end',
        cell: (row) => amountCell((row as AuditInvoiceRow).amount),
        className: 'tabular-nums',
      },
      {
        key: 'status',
        header: 'Status',
        cell: (row) => (
          <Badge tone={statusTone((row as AuditInvoiceRow).status)}>
            {(row as AuditInvoiceRow).status_label}
          </Badge>
        ),
      },
      {
        key: 'action',
        header: 'Action',
        cell: (row) =>
          viewButton((row as AuditInvoiceRow).record, (row as AuditInvoiceRow).reference),
      },
    ],
    payments: [
      {
        key: 'payment',
        header: 'Payment',
        cell: (row) => <strong>{(row as AuditPaymentRow).reference}</strong>,
      },
      { key: 'payee', header: 'Payee', cell: (row) => (row as AuditPaymentRow).payee ?? '—' },
      {
        key: 'invoice',
        header: 'Invoice',
        cell: (row) => (row as AuditPaymentRow).invoice_reference ?? '—',
      },
      {
        key: 'date',
        header: 'Paid on',
        cell: (row) => formatDate((row as AuditPaymentRow).paid_at),
        className: 'whitespace-nowrap',
      },
      { key: 'method', header: 'Method', cell: (row) => (row as AuditPaymentRow).method ?? '—' },
      {
        key: 'authorised',
        header: 'Authorised by',
        cell: (row) => (row as AuditPaymentRow).authorised_by ?? '—',
      },
      {
        key: 'amount',
        header: 'Amount',
        align: 'end',
        cell: (row) => amountCell((row as AuditPaymentRow).amount),
        className: 'tabular-nums',
      },
      {
        key: 'action',
        header: 'Action',
        cell: (row) =>
          viewButton((row as AuditPaymentRow).record, (row as AuditPaymentRow).reference),
      },
    ],
    budgets: [
      {
        key: 'line',
        header: 'Budget line',
        cell: (row) => <strong>{(row as AuditBudgetRow).budget_line}</strong>,
      },
      {
        key: 'school',
        header: 'School / department',
        cell: (row) => (
          <>
            {(row as AuditBudgetRow).school ?? '—'}
            <span className="auditor-sub">{(row as AuditBudgetRow).department}</span>
          </>
        ),
      },
      {
        key: 'approved',
        header: 'Approved',
        align: 'end',
        cell: (row) => amountCell((row as AuditBudgetRow).approved),
        className: 'tabular-nums',
      },
      {
        key: 'committed',
        header: 'Committed',
        align: 'end',
        cell: (row) => amountCell((row as AuditBudgetRow).committed),
        className: 'tabular-nums',
      },
      {
        key: 'available',
        header: 'Available',
        align: 'end',
        cell: (row) => {
          const value = (row as AuditBudgetRow).available;
          return (
            <span className={Number(value) < 0 ? 'auditor-text-danger' : undefined}>
              {formatAmount(value)}
            </span>
          );
        },
        className: 'tabular-nums',
      },
    ],
  };
}

/** CSV headings and cells for each financial view. */
export const FINANCIAL_SHEETS: Record<FinancialView, [string[], (row: FinancialRow) => unknown[]]> =
  {
    orders: [
      [
        'Order',
        'Supplier',
        'School',
        'Order value',
        'Received',
        'Invoiced',
        'Paid',
        'Variance',
        'Match',
      ],
      (row) => {
        const item = row as AuditOrderMatch;
        return [
          item.reference,
          item.supplier,
          item.school,
          item.order_value,
          item.received_value,
          item.invoiced_value,
          item.paid_value,
          item.variance,
          item.match_label,
        ];
      },
    ],
    invoices: [
      ['Invoice', 'Supplier', 'Order', 'Invoice date', 'Amount', 'Status'],
      (row) => {
        const item = row as AuditInvoiceRow;
        return [
          item.reference,
          item.supplier,
          item.purchase_order_reference,
          item.invoice_date,
          item.amount,
          item.status_label,
        ];
      },
    ],
    payments: [
      ['Payment', 'Payee', 'Invoice', 'Paid on', 'Method', 'Authorised by', 'Amount'],
      (row) => {
        const item = row as AuditPaymentRow;
        return [
          item.reference,
          item.payee,
          item.invoice_reference,
          item.paid_at,
          item.method,
          item.authorised_by,
          item.amount,
        ];
      },
    ],
    budgets: [
      ['Budget line', 'School', 'Department', 'Approved', 'Committed', 'Available'],
      (row) => {
        const item = row as AuditBudgetRow;
        return [
          item.budget_line,
          item.school,
          item.department,
          item.approved,
          item.committed,
          item.available,
        ];
      },
    ],
  };
