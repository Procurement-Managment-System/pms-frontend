import { useState } from 'react';
import type { IconType } from 'react-icons';
import {
  LuBanknote,
  LuFileChartColumn,
  LuFileDown,
  LuHistory,
  LuListChecks,
  LuSettings,
  LuUsers,
} from 'react-icons/lu';
import { auditUnavailableMessage } from '../../api/audit/auditor.ts';
import { reportsApi, type ReportHistoryItem, type ReportType } from '../../api/reports/reports.ts';
import {
  Button,
  DashboardPanel,
  DatePicker,
  FormField,
  RadioGroup,
} from '../../design-system/index.ts';
import { formatCount, financialYearRange, useAuditResource } from './auditorHelpers.ts';
import { formatDate, formatDateTime } from '../../lib/format/index.ts';
import { AuditNotice, AuditorFrame, ServerListTable } from './auditorShared.tsx';

type ExportFormat = 'pdf' | 'excel' | 'csv';

const FORMATS: { value: ExportFormat; label: string; description: string }[] = [
  { value: 'pdf', label: 'PDF', description: 'To share or print' },
  { value: 'excel', label: 'Excel', description: 'Spreadsheet' },
  { value: 'csv', label: 'CSV', description: 'Data only' },
];

const PAGE_SIZE = 20;

/** Department reports are built for one department, so they are left to Department Heads. */
const forAuditors = (type: ReportType) => type.audience !== 'department_head';

function reportIcon(type: string): IconType {
  if (type.startsWith('finance')) return LuBanknote;
  if (type === 'system_activity') return LuHistory;
  if (type === 'approval_workflows' || type === 'procurement_rules') return LuListChecks;
  if (type === 'user_accounts') return LuUsers;
  if (type === 'system_configuration') return LuSettings;
  return LuFileChartColumn;
}

const periodOf = (filters: Record<string, string>) =>
  filters.date_from || filters.date_to
    ? `${formatDate(filters.date_from)} – ${formatDate(filters.date_to)}`
    : 'All dates';

/**
 * Generates and exports reports through the shared reports module (`/api/reports/`). Every
 * report an auditor can open is listed, whoever generated it.
 */
export function AuditReportsPage({ onNotify }: { onNotify: (message: string) => void }) {
  const defaults = financialYearRange();
  const [chosen, setChosen] = useState('');
  const [dateFrom, setDateFrom] = useState(defaults.date_from);
  const [dateTo, setDateTo] = useState(defaults.date_to);
  const [format, setFormat] = useState<ExportFormat>('pdf');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const types = useAuditResource(
    async () => (await reportsApi.types()).filter(forAuditors),
    [],
    'report types',
  );
  const history = useAuditResource(
    () => reportsApi.history(page),
    [page, revision],
    'generated reports',
  );
  const available = types.data ?? [];
  const selected = available.find((item) => item.report_type === chosen) ?? available[0] ?? null;
  const usesDates = Boolean(selected?.filters.includes('date_from'));
  const count = history.data?.count ?? 0;

  const exportReport = async (id: number, as: ExportFormat) => {
    setBusy(`${id}-${as}`);
    try {
      await reportsApi.download(id, as);
    } catch (reason) {
      setError(auditUnavailableMessage(reason, 'this report'));
    } finally {
      setBusy(null);
    }
  };

  const generate = async () => {
    if (!selected) return;
    if (usesDates && (!dateFrom || !dateTo || dateFrom > dateTo)) {
      setError('Choose a period whose start is on or before its end.');
      return;
    }
    setError('');
    setBusy('generate');
    try {
      const report = await reportsApi.generate({
        report_type: selected.report_type,
        ...(usesDates ? { date_from: dateFrom, date_to: dateTo } : {}),
      });
      setPage(1);
      setRevision((value) => value + 1);
      onNotify(`${report.title || selected.name} generated`);
      await reportsApi.download(report.id, format);
    } catch (reason) {
      setError(auditUnavailableMessage(reason, 'report generation'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <AuditorFrame
      title="Audit reports"
      description="Generate and export reports to share with management and the board."
    >
      <div className="auditor-grid auditor-grid--list-preview">
        <DashboardPanel title="Report type">
          {types.error && <p className="auditor-empty">{types.error}</p>}
          {types.loading && !types.data && (
            <p className="auditor-empty" role="status">
              Loading report types…
            </p>
          )}
          {available.map((item) => {
            const Icon = reportIcon(item.report_type);
            return (
              <button
                key={item.report_type}
                type="button"
                className="auditor-template"
                aria-pressed={selected?.report_type === item.report_type}
                onClick={() => {
                  setChosen(item.report_type);
                  setError('');
                }}
              >
                <span className="auditor-icon">
                  <Icon aria-hidden="true" />
                </span>
                <span>
                  <strong>{item.name}</strong>
                  <small>{item.description}</small>
                </span>
              </button>
            );
          })}
        </DashboardPanel>

        <DashboardPanel title={selected?.name ?? 'Report'}>
          <div className="flex flex-col gap-4">
            {usesDates && (
              <div className="auditor-form-grid">
                <FormField label="From" required>
                  <div>
                    <DatePicker
                      value={dateFrom}
                      max={dateTo}
                      onChange={(event) => setDateFrom(event.target.value)}
                    />
                  </div>
                </FormField>
                <FormField label="To" required>
                  <div>
                    <DatePicker
                      value={dateTo}
                      min={dateFrom}
                      onChange={(event) => setDateTo(event.target.value)}
                    />
                  </div>
                </FormField>
              </div>
            )}
            <RadioGroup
              legend="Format"
              orientation="horizontal"
              value={format}
              onValueChange={(value) => setFormat(value as ExportFormat)}
              options={FORMATS}
            />
            {error && <AuditNotice tone="danger">{error}</AuditNotice>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                iconStart={<LuFileDown aria-hidden="true" />}
                loading={busy === 'generate'}
                disabled={!selected || busy !== null}
                onClick={() => void generate()}
              >
                Generate report
              </Button>
            </div>
          </div>
        </DashboardPanel>
      </div>

      <ServerListTable<ReportHistoryItem>
        title="Generated reports"
        countLabel={`${formatCount(count)} ${count === 1 ? 'report' : 'reports'}`}
        label="Generated reports"
        rows={history.data?.results ?? []}
        rowKey={(row) => row.id}
        loading={history.loading}
        error={history.error}
        onRetry={history.reload}
        page={page}
        pageSize={PAGE_SIZE}
        count={count}
        onPageChange={setPage}
        empty={{ title: 'No reports generated yet.' }}
        minWidthClass="min-w-[820px]"
        columns={[
          {
            key: 'report',
            header: 'Report',
            cell: (row) => (
              <>
                <strong>{row.title}</strong>
                {row.report_type_label !== row.title && (
                  <span className="auditor-sub">{row.report_type_label}</span>
                )}
              </>
            ),
          },
          {
            key: 'period',
            header: 'Period',
            cell: (row) => periodOf(row.filters),
            className: 'whitespace-nowrap',
          },
          {
            key: 'rows',
            header: 'Rows',
            align: 'end',
            cell: (row) => formatCount(row.record_count),
            className: 'tabular-nums',
          },
          { key: 'by', header: 'Generated by', cell: (row) => row.generated_by_username ?? '—' },
          {
            key: 'at',
            header: 'Generated',
            cell: (row) => formatDateTime(row.generated_at),
            className: 'whitespace-nowrap',
          },
          {
            key: 'export',
            header: 'Export',
            cell: (row) => (
              <span className="flex gap-1">
                {FORMATS.map((item) => (
                  <Button
                    key={item.value}
                    size="sm"
                    variant="outline"
                    aria-label={`Export ${row.title} as ${item.label}`}
                    loading={busy === `${row.id}-${item.value}`}
                    disabled={busy !== null}
                    onClick={() => void exportReport(row.id, item.value)}
                  >
                    {item.label}
                  </Button>
                ))}
              </span>
            ),
          },
        ]}
      />
    </AuditorFrame>
  );
}
