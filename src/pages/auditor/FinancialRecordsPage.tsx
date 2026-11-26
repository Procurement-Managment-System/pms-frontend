import { useState } from 'react';
import {
  LuArrowUpRight,
  LuBanknote,
  LuDownload,
  LuFileText,
  LuFilter,
  LuReceipt,
  LuWallet,
} from 'react-icons/lu';
import { auditorApi, type AuditRecordRef, type FinancialView } from '../../api/audit/auditor.ts';
import { downloadCsv } from '../../api/reports/tabularExport.ts';
import { Button, SearchInput, Select, TableToolbar } from '../../design-system/index.ts';
import { formatDate, formatMoneyCompact } from '../../lib/format/index.ts';
import {
  AuditMetrics,
  AuditNotice,
  AuditTabs,
  AuditorFrame,
  ServerListTable,
} from './auditorShared.tsx';
import {
  PERIOD_OPTIONS,
  metricValue,
  periodRange,
  useAuditResource,
  formatCount,
} from './auditorHelpers.ts';

import { financialColumns, FINANCIAL_SHEETS, type FinancialRow } from './financialColumns.tsx';
const PAGE_SIZE = 10;
type Row = FinancialRow;

export function FinancialRecordsPage({
  onOpenRecord,
}: {
  onOpenRecord: (record: Pick<AuditRecordRef, 'type' | 'id'>) => void;
}) {
  const [period, setPeriod] = useState('year');
  const [view, setView] = useState<FinancialView>('orders');
  const [search, setSearch] = useState('');
  const [school, setSchool] = useState('');
  const [variancesOnly, setVariancesOnly] = useState(false);
  const [page, setPage] = useState(1);
  const range = periodRange(period);
  const filters = {
    ...range,
    search: search.trim(),
    school,
    variances_only: view === 'orders' && variancesOnly,
    page,
  };
  const summary = useAuditResource(
    (signal) => auditorApi.financialSummary(range, signal),
    [range.date_from, range.date_to],
    'financial records',
  );
  const rows = useAuditResource(
    (signal) => auditorApi.financialRows<Row>(view, filters, signal),
    [view, JSON.stringify(filters)],
    'financial records',
  );
  const options = useAuditResource((signal) => auditorApi.formOptions(signal), [], 'audit options');
  const totals = summary.data;
  const resetPage =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value);
      setPage(1);
    };
  const viewButton = (record: AuditRecordRef | null, reference: string) =>
    record ? (
      <Button
        size="sm"
        variant="outline"
        iconEnd={<LuArrowUpRight aria-hidden="true" />}
        aria-label={`View ${reference}`}
        onClick={() => onOpenRecord(record)}
      >
        View
      </Button>
    ) : null;

  const columns = financialColumns(viewButton);
  const titles: Record<FinancialView, [string, string, number | null | undefined]> = {
    orders: ['Purchase orders', 'orders', totals?.purchase_orders],
    invoices: ['Invoices', 'invoices', totals?.invoices],
    payments: ['Payments', 'payments', totals?.payments],
    budgets: ['Budget commitments', 'budget lines', totals?.budget_lines],
  };
  const [title, noun] = titles[view];
  const count = rows.data?.count ?? 0;

  const exportRows = () => {
    const visible = rows.data?.results ?? [];
    const [headers, toCells] = FINANCIAL_SHEETS[view];
    downloadCsv(`financial-records-${view}-page-${page}`, headers, visible.map(toCells));
  };

  return (
    <AuditorFrame
      title="Financial records"
      description={`${formatDate(range.date_from)} – ${formatDate(range.date_to)} · All schools`}
      actions={
        <>
          <Select
            value={period}
            onChange={(event) => resetPage(setPeriod)(event.target.value)}
            options={PERIOD_OPTIONS}
            aria-label="Period"
          />
          <Button
            variant="outline"
            iconStart={<LuDownload aria-hidden="true" />}
            onClick={exportRows}
            disabled={!rows.data?.results.length}
          >
            Export page
          </Button>
        </>
      }
    >
      {summary.error && <AuditNotice>{summary.error}</AuditNotice>}
      <AuditMetrics
        label="Financial summary"
        items={[
          {
            label: 'Approved budget',
            value: summary.loading ? '…' : formatMoneyCompact(totals?.approved_budget),
            detail:
              totals?.budget_lines != null ? `${totals.budget_lines} budget lines` : undefined,
            icon: LuWallet,
          },
          {
            label: 'Committed',
            value: summary.loading ? '…' : formatMoneyCompact(totals?.committed),
            detail:
              totals?.purchase_orders != null
                ? `${totals.purchase_orders} purchase orders`
                : undefined,
            icon: LuReceipt,
          },
          {
            label: 'Invoiced',
            value: summary.loading ? '…' : formatMoneyCompact(totals?.invoiced),
            detail:
              totals?.invoices != null
                ? `${metricValue(false, totals.invoices)} invoices`
                : undefined,
            icon: LuFileText,
          },
          {
            label: 'Paid',
            value: summary.loading ? '…' : formatMoneyCompact(totals?.paid),
            detail:
              totals?.payments != null
                ? `${metricValue(false, totals.payments)} payments`
                : undefined,
            icon: LuBanknote,
          },
        ]}
      />
      <AuditTabs<FinancialView>
        label="Financial record types"
        value={view}
        onChange={resetPage(setView)}
        items={[
          { value: 'orders', label: 'Order matching', count: totals?.purchase_orders },
          { value: 'invoices', label: 'Invoices', count: totals?.invoices },
          { value: 'payments', label: 'Payments', count: totals?.payments },
          { value: 'budgets', label: 'Budget commitments', count: totals?.budget_lines },
        ]}
      />
      <ServerListTable<Row>
        key={view}
        title={title}
        countLabel={`${formatCount(count)} ${noun}${view === 'orders' && totals?.orders_with_variance ? ` · ${totals.orders_with_variance} with variances` : ''}`}
        label={title}
        rows={rows.data?.results ?? []}
        rowKey={(row) => row.id}
        loading={rows.loading}
        error={rows.error}
        onRetry={rows.reload}
        page={page}
        pageSize={PAGE_SIZE}
        count={count}
        onPageChange={setPage}
        minWidthClass="min-w-[960px]"
        empty={{ title: `No ${noun} match these filters.` }}
        footerNote={<span className="text-xs text-muted">All amounts in UGX.</span>}
        toolbar={
          <TableToolbar
            search={
              <SearchInput
                value={search}
                onValueChange={resetPage(setSearch)}
                placeholder="Search reference or supplier…"
                aria-label={`Search ${noun}`}
              />
            }
            filters={
              <>
                <Select
                  value={school}
                  onChange={(event) => resetPage(setSchool)(event.target.value)}
                  aria-label="School"
                  options={[
                    { value: '', label: 'All schools' },
                    ...(options.data?.schools ?? []).map((name) => ({ value: name, label: name })),
                  ]}
                />
                {view === 'orders' && (
                  <Button
                    variant="outline"
                    aria-pressed={variancesOnly}
                    iconStart={<LuFilter aria-hidden="true" />}
                    onClick={() => resetPage(setVariancesOnly)(!variancesOnly)}
                  >
                    {variancesOnly ? 'Variances only' : 'All orders'}
                  </Button>
                )}
              </>
            }
          />
        }
        columns={columns[view]}
      />
    </AuditorFrame>
  );
}
