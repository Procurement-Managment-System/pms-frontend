import { LuCheck, LuTriangleAlert } from 'react-icons/lu';
import type { AuditRecordDetail } from '../../api/audit/auditor.ts';
import { DataTable } from '../../components/data/index.ts';
import { Badge, DashboardPanel } from '../../design-system/index.ts';
import { formatAmount, formatDate, formatMoney } from '../../lib/format/index.ts';
import { AuditNotice } from './auditorShared.tsx';

/** Budget, commitment, receipt, invoice and payment for one record, with a three-way match. */
export function FinancialTab({ record }: { record: AuditRecordDetail }) {
  const money = record.financial;
  if (!money) {
    return (
      <DashboardPanel title="Financial">
        <p className="auditor-empty">No financial records are linked to this record yet.</p>
      </DashboardPanel>
    );
  }
  const receivedShort = Number(money.received_value) < Number(money.paid ?? money.invoiced);
  const stats: [string, string | null, boolean][] = [
    [
      money.budget_line ? `Budget line ${money.budget_line}` : 'Budget line',
      money.budget_available_before,
      false,
    ],
    ['Committed', money.committed, false],
    ['Received value', money.received_value, receivedShort],
    ['Invoiced', money.invoiced, false],
    ['Paid', money.paid, false],
  ];
  return (
    <>
      <section className="auditor-stats" aria-label="Financial summary">
        {stats.map(([label, value, alert]) => (
          <div key={label} className={`auditor-stat ${alert ? 'auditor-stat--alert' : ''}`}>
            <span>{label}</span>
            <strong>{formatMoney(value)}</strong>
          </div>
        ))}
      </section>
      <div className="auditor-grid auditor-grid--side">
        <div className="auditor-stack">
          <DashboardPanel title="Three-way match" description="Order · receipt · invoice">
            <DataTable
              framed={false}
              label="Three-way match"
              rows={money.lines}
              rowKey={(row) => row.item}
              empty={{ title: 'No order lines to match.' }}
              minWidthClass="min-w-[720px]"
              columns={[
                {
                  key: 'item',
                  header: 'Item',
                  cell: (row) => (
                    <>
                      <strong>{row.item}</strong>
                      {row.description && <span className="auditor-sub">{row.description}</span>}
                    </>
                  ),
                },
                {
                  key: 'ordered',
                  header: 'Ordered',
                  align: 'end',
                  cell: (row) => row.ordered_quantity,
                },
                {
                  key: 'price',
                  header: 'Unit price',
                  align: 'end',
                  cell: (row) => formatAmount(row.unit_price),
                  className: 'tabular-nums',
                },
                {
                  key: 'received',
                  header: 'Received',
                  align: 'end',
                  cell: (row) => (
                    <span
                      className={
                        row.received_quantity !== row.invoiced_quantity
                          ? 'auditor-text-danger'
                          : undefined
                      }
                    >
                      {row.received_quantity}
                    </span>
                  ),
                },
                {
                  key: 'invoiced',
                  header: 'Invoiced',
                  align: 'end',
                  cell: (row) => row.invoiced_quantity,
                },
                {
                  key: 'variance',
                  header: 'Variance (UGX)',
                  align: 'end',
                  cell: (row) => (
                    <span
                      className={
                        Number(row.variance) ? 'auditor-text-danger' : 'auditor-text-muted'
                      }
                    >
                      {formatAmount(row.variance)}
                    </span>
                  ),
                  className: 'tabular-nums',
                },
                {
                  key: 'match',
                  header: 'Match',
                  cell: (row) => (
                    <Badge
                      tone={
                        row.match === 'matched'
                          ? 'success'
                          : row.match === 'variance'
                            ? 'danger'
                            : 'warning'
                      }
                      icon={
                        row.match === 'matched' ? (
                          <LuCheck aria-hidden="true" />
                        ) : (
                          <LuTriangleAlert aria-hidden="true" />
                        )
                      }
                    >
                      {row.match_label}
                    </Badge>
                  ),
                },
              ]}
            />
          </DashboardPanel>
          <DashboardPanel title="Financial postings">
            <DataTable
              framed={false}
              label="Financial postings"
              rows={money.postings}
              rowKey={(row) => `${row.reference}-${row.entry}`}
              empty={{ title: 'No postings recorded.' }}
              minWidthClass="min-w-[560px]"
              columns={[
                {
                  key: 'date',
                  header: 'Date',
                  cell: (row) => formatDate(row.date),
                  className: 'whitespace-nowrap',
                },
                { key: 'entry', header: 'Entry', cell: (row) => <strong>{row.entry}</strong> },
                { key: 'reference', header: 'Reference', cell: (row) => row.reference },
                {
                  key: 'amount',
                  header: 'Amount (UGX)',
                  align: 'end',
                  cell: (row) => formatAmount(row.amount),
                  className: 'tabular-nums',
                },
                { key: 'by', header: 'Recorded by', cell: (row) => row.recorded_by ?? '—' },
              ]}
            />
          </DashboardPanel>
        </div>
        <DashboardPanel title="Payment record">
          {money.payment ? (
            <dl className="auditor-kv">
              <dt>Payment</dt>
              <dd>{money.payment.reference}</dd>
              <dt>Paid on</dt>
              <dd>{formatDate(money.payment.paid_at)}</dd>
              <dt>Method</dt>
              <dd>{money.payment.method ?? '—'}</dd>
              <dt>Payee</dt>
              <dd>{money.payment.payee ?? '—'}</dd>
              <dt>Prepared by</dt>
              <dd>{money.payment.prepared_by ?? '—'}</dd>
              <dt>Authorised by</dt>
              <dd>{money.payment.authorised_by ?? '—'}</dd>
              <dt>Sage reference</dt>
              <dd>{money.payment.external_reference ?? '—'}</dd>
            </dl>
          ) : (
            <p className="auditor-empty">No payment has been made.</p>
          )}
          {money.alerts.length > 0 && (
            <div className="mt-4 flex flex-col gap-2">
              {money.alerts.map((alert) => (
                <AuditNotice key={alert} tone="danger">
                  {alert}
                </AuditNotice>
              ))}
            </div>
          )}
        </DashboardPanel>
      </div>
    </>
  );
}
