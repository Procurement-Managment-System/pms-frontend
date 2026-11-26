import { useCallback, useEffect, useRef, useState } from 'react';
import { budgetSubmissionsApi } from '../api/budgets/submissions.ts';
import {
  LuActivity,
  LuArrowLeft,
  LuArrowRight,
  LuDownload,
  LuChevronDown,
  LuEye,
  LuFileChartColumn,
  LuPencil,
  LuRefreshCw,
  LuX,
} from 'react-icons/lu';
import {
  orderedReportResults,
  reportsApi,
  serverExportFormats,
  type ReportHistoryItem,
  type ReportOverview,
  type ReportRun,
  type ReportType,
  type ServerExportFormat,
} from '../api/reports/reports.ts';
import { SearchableSelect } from '../design-system/ui/index.ts';

type ExportFormat = 'csv' | 'excel' | 'pdf' | ServerExportFormat;
type ModalState = 'details' | 'activity' | 'saved' | null;

const timezone = 'Africa/Kampala';
const historyPageSize = 20;
const serverFormatLabels: Record<ServerExportFormat, string> = { csv: 'CSV spreadsheet', json: 'JSON data' };

function localDate(date: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const part = (kind: string) => parts.find((item) => item.type === kind)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function formatDate(value: string, options: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short' }) {
  const date = new Date(`${value.slice(0, 10)}T12:00:00+03:00`);
  return new Intl.DateTimeFormat('en-GB', { ...options, timeZone: timezone }).format(date);
}

function display(value: unknown) {
  if (value == null || value === '') return '—';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function reportDateRange(filters: Record<string, string>) {
  if (!filters.date_from && !filters.date_to) return 'All available dates';
  if (filters.date_from && filters.date_to)
    return `${formatDate(filters.date_from, { day: '2-digit', month: 'short', year: 'numeric' })} – ${formatDate(filters.date_to, { day: '2-digit', month: 'short', year: 'numeric' })}`;
  return filters.date_from ? `From ${formatDate(filters.date_from)}` : `Until ${formatDate(filters.date_to ?? '')}`;
}

export function ReportsPage({ audience, budgetHolder = false }: { audience?: ReportType['audience']; budgetHolder?: boolean } = {}) {
  const reportTypeSelectRef = useRef<HTMLSelectElement>(null);
  const dateRangeSelectRef = useRef<HTMLSelectElement>(null);
  const scopeSelectRef = useRef<HTMLSelectElement>(null);
  const formatSelectRef = useRef<HTMLSelectElement>(null);
  const [types, setTypes] = useState<ReportType[]>([]);
  const [overview, setOverview] = useState<ReportOverview | null>(null);
  const [history, setHistory] = useState<ReportHistoryItem[]>([]);
  const [historyCount, setHistoryCount] = useState(0);
  const [page, setPage] = useState(1);
  const [selectedType, setSelectedType] = useState(budgetHolder ? 'department_spending' : 'system_activity');
  const [range, setRange] = useState(budgetHolder ? 'all' : '30');
  const [dateFrom, setDateFrom] = useState(() => budgetHolder ? '' : localDate(new Date(Date.now() - 29 * 86400000)));
  const [dateTo, setDateTo] = useState(() => budgetHolder ? '' : localDate(new Date()));
  const [activityModule, setActivityModule] = useState('');
  const [activityAction, setActivityAction] = useState('');
  const [scopeIds, setScopeIds] = useState({ department: '', campus: '' });
  const [assignedDepartments, setAssignedDepartments] = useState<{ id: number; name: string }[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!budgetHolder) return;
    const controller = new AbortController();
    void budgetSubmissionsApi.options(controller.signal).then(options => {
      if (controller.signal.aborted) return;
      const departments = [...new Map(options.cost_centers.map(c => [c.department_id, { id: c.department_id, name: c.department__name }])).values()];
      setAssignedDepartments(departments);
      setScopeIds(current => ({ ...current, department: departments[0] ? String(departments[0].id) : '' }));
    }).catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Assigned departments could not be loaded.'); });
    return () => controller.abort();
  }, [budgetHolder]);
  const [format, setFormat] = useState<ExportFormat>(budgetHolder ? 'csv' : 'excel');
  const [report, setReport] = useState<ReportRun | null>(null);
  const [modal, setModal] = useState<ModalState>(null);
  const [busy, setBusy] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [reportGenerated, setReportGenerated] = useState('');
  const [showBudgetAdvanced, setShowBudgetAdvanced] = useState(false);

  const reportResults = report ? orderedReportResults(report) : [];
  const selected = types.find((item) => item.report_type === selectedType);
  // Budget Holders use the Finance report layout and download through the server export.
  const financeLayout = audience === 'finance' || budgetHolder;
  const serverFormats = serverExportFormats(selected);
  const formatValue = budgetHolder && !serverFormats.includes(format as ServerExportFormat) ? serverFormats[0] : format;
  const pageCount = Math.max(1, Math.ceil(historyCount / historyPageSize));
  const activityPoints = overview?.activity_points ?? [];
  const activityMaximum = Math.max(1, ...activityPoints.map((point) => point.count));
  const activityCoordinates = activityPoints.map((point, index) => ({
    ...point,
    x: activityPoints.length < 2 ? 310 : 30 + (index / (activityPoints.length - 1)) * 560,
    y: 190 - (point.count / activityMaximum) * 160,
  }));
  const activityLine = activityCoordinates.map((point, index) => `${index ? 'L' : 'M'}${point.x} ${point.y}`).join(' ');
  const firstActivityPoint = activityCoordinates[0];
  const lastActivityPoint = activityCoordinates.at(-1);
  const loadOverview = useCallback(async () => {
    // Keep report generation available even when the optional analytics endpoint
    // is missing or temporarily unavailable on the deployed backend.
    const available = await reportsApi.types(audience);
    setTypes(available);
    setSelectedType((current) => available.some((item) => item.report_type === current) ? current : available[0]?.report_type ?? '');
    if (audience && audience !== 'administrator') { setOverview(null); return; }
    try {
      setOverview(await reportsApi.overview());
    } catch (reason) {
      setOverview(null);
      setError(reason instanceof Error ? `Report types loaded, but analytics could not be loaded: ${reason.message}` : 'Report types loaded, but analytics could not be loaded.');
    }
  }, [audience]);

  const loadHistory = useCallback(async () => {
    const result = await reportsApi.history(page);
    setHistory(result.results);
    setHistoryCount(result.count);
  }, [page]);

  useEffect(() => {
    let active = true;
    async function load() {
      try { await Promise.all([loadOverview(), loadHistory()]); }
      catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to load reports.'); }
      finally { if (active) setLoading(false); }
    }
    void load();
    return () => { active = false; };
  }, [loadHistory, loadOverview, refreshVersion]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try { await Promise.all([loadOverview(), loadHistory()]); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to load reports.'); }
    finally { setLoading(false); }
  }, [loadHistory, loadOverview]);

  function chooseRange(value: string) {
    setRange(value);
    if (value === 'custom') return;
    if (value === 'all') { setDateFrom(''); setDateTo(''); return; }
    const end = new Date();
    const start = new Date(end);
    start.setDate(start.getDate() - (Number(value) - 1));
    setDateFrom(localDate(start));
    setDateTo(localDate(end));
  }

  function editHistory(item: ReportHistoryItem) {
    setSelectedType(item.report_type);
    if (budgetHolder && item.filters.department) {
      setScopeIds((current) => ({ ...current, department: item.filters.department }));
    }
    setDateFrom(item.filters.date_from ?? '');
    setDateTo(item.filters.date_to ?? '');
    setFormat(budgetHolder ? 'csv' : 'excel');
    setActivityModule(item.filters.module ?? '');
    setActivityAction(budgetHolder ? item.filters.status ?? '' : item.filters.action ?? '');
    setRange(item.filters.date_from || item.filters.date_to ? 'custom' : 'all');
    setModal(null);
    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function generate(filtersOverride?: Record<string, string>) {
    setBusy(true);
    setError('');
    setReportGenerated('');
    try {
      const filters: Record<string, string> = filtersOverride ?? { report_type: selectedType };
      if (!filtersOverride) {
        const supportedFilters = selected?.filters ?? [];
        if (audience !== 'finance' && supportedFilters.includes('date_from') && dateFrom) filters.date_from = dateFrom;
        if (audience !== 'finance' && supportedFilters.includes('date_to') && dateTo) filters.date_to = dateTo;
        if (selectedType === 'system_activity' && activityModule) filters.module = activityModule;
        if (selectedType === 'system_activity' && activityAction) filters.action = activityAction;
        if (budgetHolder && supportedFilters.includes('status') && activityAction) filters.status = activityAction;
        if (supportedFilters.includes('department') && scopeIds.department) filters.department = scopeIds.department;
        if (supportedFilters.includes('campus') && scopeIds.campus) filters.campus = scopeIds.campus;
      }
      const created = await reportsApi.generate(filters);
      setReport(created);
      setReportGenerated('Report generated successfully.');
      setModal('details');
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to generate this report.');
    } finally { setBusy(false); }
  }

  async function viewReport(item: ReportHistoryItem) {
    setBusy(true);
    setError('');
    try { setReport(await reportsApi.get(item.id)); setModal('details'); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to open this report.'); }
    finally { setBusy(false); }
  }

  async function download(item: Pick<ReportRun, 'id' | 'title' | 'report_type'>, exportFormat: ExportFormat = formatValue) {
    try {
      if (budgetHolder) {
        // Only formats the server advertises for this report type; it renders and audits the file.
        const formats = serverExportFormats(types.find((type) => type.report_type === item.report_type));
        await reportsApi.exportFile(item.id, formats.includes(exportFormat as ServerExportFormat) ? exportFormat as ServerExportFormat : formats[0], item.title);
      } else if (exportFormat !== 'json') await reportsApi.download(item.id, exportFormat);
    }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to download this report.'); }
  }

  function budgetHolderReportLabel(reportType: string) {
    if (reportType === 'department_spending') return 'Budget utilization';
    if (reportType === 'department_requests') return 'Approval history';
    if (reportType === 'department_procurement') return 'Procurement activity';
    return types.find((type) => type.report_type === reportType)?.name ?? reportType;
  }

  async function rerunReport(item: ReportHistoryItem) {
    if (!budgetHolder) {
      await generate(item.filters);
      return;
    }
    const supported = types.find((type) => type.report_type === item.report_type)?.filters ?? [];
    const filters: Record<string, string> = { report_type: item.report_type };
    for (const key of ['department', 'date_from', 'date_to', 'financial_year', 'status']) {
      const value = item.filters[key];
      if (supported.includes(key) && value) filters[key] = value;
    }
    await generate(filters);
  }


  if (budgetHolder) {
    const budgetDate = new Intl.DateTimeFormat('en-GB', {
      day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: timezone,
    }).format(new Date());

    return (
      <div className="reports-page budget-holder-reports-page space-y-4">
        <div className="budget-report-heading">
          <div>
            <h2>Reports</h2>
            <p>Generate and export budget and approval reports for your departments.</p>
          </div>
          <div className="budget-report-clock">
            <span>{budgetDate} EAT</span>
            <button type="button" className="refresh-action-button" onClick={() => { setError(''); setReportGenerated(''); setRefreshVersion((version) => version + 1); }} disabled={loading}>
              <LuRefreshCw size={12} /> Refresh
            </button>
          </div>
        </div>

        {error && <div className="budget-report-message is-error" role="alert">{error}</div>}
        {reportGenerated && <div className="budget-report-message is-success" role="status">{reportGenerated}</div>}

        <section className="card budget-report-builder">
          <div className="budget-report-section-heading">
            <h2>Generate a report</h2>
            <button type="button" className="report-link" onClick={() => setModal('saved')}>Saved configurations <LuArrowRight size={13} /></button>
          </div>
          <div className="budget-report-form">
            <label className="report-label">Report type
              <SearchableSelect searchThreshold={0} className="report-input" aria-label="Report type" value={selectedType} disabled={!types.length} onChange={(event) => setSelectedType(event.target.value)}>
                {!types.length && <option value="">{loading ? 'Loading report types…' : 'No report types available'}</option>}
                {types.map((item) => <option key={item.report_type} value={item.report_type}>{budgetHolderReportLabel(item.report_type)}</option>)}
              </SearchableSelect>
            </label>
            {assignedDepartments.length > 0 && <label className="report-label">Department
              <SearchableSelect searchThreshold={0} className="report-input" aria-label="Report department" value={scopeIds.department} onChange={(event) => setScopeIds((current) => ({ ...current, department: event.target.value }))}>
                {assignedDepartments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
              </SearchableSelect>
            </label>}
            <label className="report-label">Format
              <SearchableSelect searchThreshold={0} className="report-input" aria-label="Report format" value={format} onChange={(event) => setFormat(event.target.value as ExportFormat)}>
                <option value="csv">Excel-compatible CSV</option>
                <option value="pdf">PDF document</option>
              </SearchableSelect>
            </label>
            <button type="button" className="primary-button budget-report-generate" onClick={() => void generate()} disabled={busy || !selectedType || (selected?.filters.includes('department') && !scopeIds.department)}>
              {busy ? 'Generating…' : 'Generate report'}
            </button>
          </div>
          <details className="budget-report-advanced" open={showBudgetAdvanced} onToggle={(event) => setShowBudgetAdvanced(event.currentTarget.open)}>
            <summary>Edit filters</summary>
            <div className="budget-report-advanced-fields">
              {selected?.filters.includes('date_from') && <label className="report-label">From<input className="report-input" type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} /></label>}
              {selected?.filters.includes('date_to') && <label className="report-label">To<input className="report-input" type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} /></label>}
              {selected?.filters.includes('status') && <label className="report-label">Status<SearchableSelect searchThreshold={0} className="report-input" value={activityAction} onChange={(event) => setActivityAction(event.target.value)}><option value="">All statuses</option>{['DRAFT', 'RETURNED_FOR_REVISION', 'SUBMITTED', 'APPROVED', 'REJECTED', 'RECEIVED', 'DELIVERED', 'VERIFIED', 'DISPUTED'].map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}</SearchableSelect></label>}
            </div>
          </details>
          <p className="budget-report-description">{selected?.description ?? 'Choose a report type to see its description.'}{assignedDepartments.length > 0 ? ` For departments assigned to you${scopeIds.department ? `, including ${assignedDepartments.find((department) => String(department.id) === scopeIds.department)?.name ?? ''}` : ''}.` : ''}</p>
        </section>

        <section className="card budget-report-history report-history">
          <div className="budget-report-section-heading"><h2>Report history</h2><p>Newest reports appear first.</p></div>
          <div className="overflow-x-auto">
            <table className="report-table"><thead><tr><th>Report</th><th>Date range</th><th>Generated</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>{history.map((item) => <tr key={item.id}>
                <td><strong>{budgetHolderReportLabel(item.report_type)}</strong><small>RPT-{String(item.id).padStart(3, '0')} · {item.record_count.toLocaleString()} records</small></td>
                <td>{reportDateRange(item.filters)}</td>
                <td>{new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: timezone }).format(new Date(item.generated_at))}<small>{item.generated_by_username ?? 'System'}</small></td>
                <td><span className="budget-report-ready">{item.status}</span><small>{item.is_truncated ? 'Partial · row limit reached' : 'Ready to download'}</small></td>
                <td><div className="budget-report-row-actions"><button type="button" className="report-row-action" aria-label="View report" title="View report" disabled={busy} onClick={() => void viewReport(item)}><LuEye size={15} aria-hidden="true" /></button><button type="button" className="report-row-action" aria-label="Download report" title="Download report" disabled={busy} onClick={() => void download(item)}><LuDownload size={15} aria-hidden="true" /></button><button type="button" className="report-row-action" aria-label="Edit report filters" title="Edit filters" onClick={() => editHistory(item)}><LuPencil size={15} aria-hidden="true" /></button><button type="button" className="report-row-action" aria-label="Rerun report" title="Rerun report" disabled={busy} onClick={() => void rerunReport(item)}><LuRefreshCw size={15} aria-hidden="true" /></button></div></td>
              </tr>)}
              {!history.length && <tr><td colSpan={5} className="py-8 text-center text-muted">{loading ? 'Loading report history…' : 'No reports have been generated yet.'}</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="budget-report-pagination">
            <span>Showing {historyCount ? (page - 1) * historyPageSize + 1 : 0}–{Math.min(page * historyPageSize, historyCount)} of {historyCount} · Generated report snapshots are saved in the system.</span>
            <div><button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>‹</button><span>{page} / {pageCount}</span><button type="button" aria-label="Next page" disabled={page >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}>›</button></div>
          </div>
        </section>

        {modal && <div className="report-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}>
          <section className="report-modal" role="dialog" aria-modal="true" aria-label={modal === 'details' ? 'Report details' : modal === 'activity' ? 'Recent system activity' : 'Saved configurations'}>
            <div className="flex items-start justify-between gap-4 border-b border-line pb-4"><div><h2 className="text-lg">{modal === 'details' ? report?.title ?? 'Report details' : modal === 'activity' ? 'Recent system activity' : 'Saved configurations'}</h2><p className="mt-1">{modal === 'details' && report ? `${report.record_count.toLocaleString()} records · ${reportDateRange(report.filters)}` : 'Saved configurations are not available yet.'}</p></div><button type="button" className="report-icon-button" aria-label="Close dialog" onClick={() => setModal(null)}><LuX size={18} /></button></div>
            {modal === 'details' && report && <>
              <div className="my-4 flex flex-wrap gap-2"><button className="primary-button" type="button" onClick={() => void download(report, format)}>Download {format === 'csv' ? 'CSV' : 'PDF'}</button></div>
              {report.is_truncated && <p className="mb-3 text-amber-300">This snapshot is limited to 10,000 rows. Narrow the date range for a more complete report.</p>}
              <div className="max-h-[60vh] overflow-auto rounded-lg border border-line"><table className="report-table"><thead><tr>{report.columns.map((column) => <th key={column}>{column.replaceAll('_', ' ')}</th>)}</tr></thead><tbody>{reportResults.map((row, index) => <tr key={String(row.id ?? index)}>{report.columns.map((column) => <td key={column}>{display(row[column])}</td>)}</tr>)}{!reportResults.length && <tr><td colSpan={report.columns.length || 1}>No records matched the selected filters.</td></tr>}</tbody></table></div>
            </>}
          </section>
        </div>}
      </div>
    );
  }

  return (
    <div className={`reports-page ${financeLayout ? 'space-y-3' : 'space-y-5'}`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        {!financeLayout && <>
        <div>
          <h2 className="text-xl font-bold">Reports &amp; analytics</h2>
          <p className="mt-1">Generate reports, review system activity and monitor report history.</p>
        </div>
        <div className="text-right text-xs text-muted">
          <button type="button" className="refresh-action-button" onClick={() => { setError(''); setRefreshVersion((version) => version + 1); }} disabled={loading}><LuRefreshCw size={16} aria-hidden="true" /> Refresh</button>
        </div>
        </>}
      </div>

      {error && <div className="rounded-lg border border-rose-400/30 bg-rose-500/10 p-3 text-sm text-rose-200" role="alert">{error}</div>}

      <section className="card report-builder">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg">Generate a report</h2>
          <button type="button" className="report-link" onClick={() => setModal('saved')}>Saved configurations <LuArrowRight size={14} /></button>
        </div>
        <div className={`mt-4 grid gap-3 ${audience === 'finance' ? 'xl:grid-cols-[1fr_1fr_auto]' : 'xl:grid-cols-[1.1fr_1.2fr_1fr_.7fr_auto]'}`}>
          <label className="report-label">Report type
            <SearchableSelect searchThreshold={0} className="report-input" ref={reportTypeSelectRef} aria-label="Report type" value={selectedType} disabled={!types.length} onChange={(event) => setSelectedType(event.target.value)}>
              {!types.length && <option value="">{loading ? 'Loading report types…' : 'No report types available'}</option>}
              {types.map((item) => <option key={item.report_type} value={item.report_type}>{budgetHolder ? budgetHolderReportLabel(item.report_type) : item.name}</option>)}
            </SearchableSelect>
          </label>
          {audience !== 'finance' && <label className="report-label">Date range
            <SearchableSelect searchThreshold={0} className="report-input" ref={dateRangeSelectRef} aria-label="Date range" value={range} onChange={(event) => chooseRange(event.target.value)}>
              <option value="all">All available dates</option><option value="30">Last 30 days</option><option value="7">Last 7 days</option><option value="90">Last 90 days</option><option value="custom">Custom dates</option>
            </SearchableSelect>
          </label>}
          {audience !== 'finance' && <label className="report-label">Scope
            {budgetHolder ? <SearchableSelect searchThreshold={0} className="report-input" ref={scopeSelectRef} aria-label="Report department" value={scopeIds.department} onChange={e => setScopeIds(current => ({ ...current, department: e.target.value }))}><option value="">Select assigned department</option>{assignedDepartments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</SearchableSelect> : <SearchableSelect searchThreshold={0} className="report-input" ref={scopeSelectRef} value="all" aria-label="Report scope"><option value="all">All records</option><option value="campus" disabled>Campus scope · coming soon</option><option value="department" disabled>Department scope · coming soon</option></SearchableSelect>}
          </label>}
          <label className="report-label">Format

            <span className="report-input cursor-pointer" onClick={(event) => { if (event.target !== formatSelectRef.current) formatSelectRef.current?.showPicker(); }}><SearchableSelect ref={formatSelectRef} aria-label="Report format" value={formatValue} onChange={(event) => setFormat(event.target.value as ExportFormat)}>{budgetHolder ? serverFormats.map((value) => <option key={value} value={value}>{serverFormatLabels[value]}</option>) : <><option value="pdf">PDF · print-ready</option><option value="excel">Excel workbook</option><option value="csv">CSV spreadsheet</option></>}</SearchableSelect><LuChevronDown size={14} /></span>
          </label>
          <div className="flex items-end"><button type="button" className="primary-button w-full xl:w-auto" onClick={() => void generate()} disabled={busy || !selectedType || (audience === 'finance' && selected?.audience !== 'finance') || (budgetHolder && !!selected?.filters.includes('department') && !scopeIds.department)}>{busy ? 'Generating…' : 'Generate report'}</button></div>
        </div>
        {audience !== 'finance' && range === 'custom' && <div className="mt-3 flex flex-wrap gap-3">
          <label className="report-label">From <input className="report-input" type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} /></label>
          <label className="report-label">To <input className="report-input" type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} /></label>
        </div>}
        {audience === 'finance' && <div className="mt-3 flex flex-wrap gap-3">{selected?.filters.includes('department') && <label className="report-label">Department ID<input className="report-input" inputMode="numeric" value={scopeIds.department} onChange={(event) => setScopeIds((current) => ({ ...current, department: event.target.value.replace(/\D/g, '') }))} placeholder="Any department" /></label>}{selected?.filters.includes('campus') && <label className="report-label">Campus ID<input className="report-input" inputMode="numeric" value={scopeIds.campus} onChange={(event) => setScopeIds((current) => ({ ...current, campus: event.target.value.replace(/\D/g, '') }))} placeholder="Any campus" /></label>}</div>}
        {budgetHolder && selected?.filters.includes('status') && <div className="mt-3 flex flex-wrap gap-3">
          <label className="report-label">Request status<SearchableSelect className="report-input" value={activityAction} onChange={(event) => setActivityAction(event.target.value)}><option value="">All statuses</option>{['DRAFT', 'RETURNED_FOR_REVISION', 'SUBMITTED', 'APPROVED', 'REJECTED', 'RECEIVED', 'DELIVERED', 'VERIFIED', 'DISPUTED'].map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ').toLowerCase()}</option>)}</SearchableSelect></label>
        </div>}
        {selectedType === 'system_activity' && <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="report-label">Activity module (optional)<input className="report-input" value={activityModule} onChange={(event) => setActivityModule(event.target.value)} placeholder="For example, suppliers" /></label>
          <label className="report-label">Activity action (optional)<SearchableSelect searchThreshold={0} className="report-input" value={activityAction} onChange={(event) => setActivityAction(event.target.value)}><option value="">All actions</option>{['create', 'update', 'delete', 'view', 'approve', 'reject', 'return', 'login', 'logout', 'configure', 'other'].map((value) => <option value={value} key={value}>{value}</option>)}</SearchableSelect></label>
        </div>}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className={audience === 'finance' ? 'w-full rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-800' : undefined} role={audience === 'finance' ? 'status' : undefined}>{selected?.description ?? (audience === 'finance' ? 'Finance reports are not available yet.' : 'Choose a report type to see its description.')}{audience !== 'finance' ? ' Times shown in EAT.' : ''}</p>
        </div>
      </section>


      {!financeLayout && <div className="system-admin-activity-grid">
        <section className="card min-w-0">
          <div className="flex items-center justify-between gap-2"><h2 className="text-base">System activity</h2><span className="text-xs text-muted">Last 30 days</span></div>
          <div className="mt-3 grid grid-cols-[110px_minmax(0,1fr)] items-center gap-3">
            <div><strong className="block text-3xl">{overview?.activity_total.toLocaleString() ?? '—'}</strong><span className="text-xs text-muted">Recorded actions</span>
              {overview?.activity_change_percent != null && <div className={`mt-2 text-xs font-semibold ${overview.activity_change_percent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{overview.activity_change_percent >= 0 ? '+' : ''}{overview.activity_change_percent}% <span className="font-normal text-muted">vs previous 30 days</span></div>}
            </div>
            <div className="chart min-w-0 flex-1" aria-label="System activity over the last 30 days">
              {activityCoordinates.length ? <>
                <svg viewBox="0 0 600 220" preserveAspectRatio="none" role="img" aria-label="Daily system activity for the last 30 days">
                  <g className="grid-lines">{[30, 110, 190].map((y) => <line key={y} x1="30" y1={y} x2="590" y2={y} />)}</g>
                  {firstActivityPoint && lastActivityPoint && <path className="chart-area" d={`${activityLine} L${lastActivityPoint.x} 190 L${firstActivityPoint.x} 190 Z`} />}
                  <path className="chart-line" vectorEffect="non-scaling-stroke" d={activityLine} />
                  {activityCoordinates.map((point) => <circle key={point.date} cx={point.x} cy={point.y} r="3" className="fill-accent"><title>{`${formatDate(point.date, { day: '2-digit', month: 'short', year: 'numeric' })}: ${point.count} actions`}</title></circle>)}
                </svg>
                <div className="chart-labels">{activityCoordinates.filter((_, index) => index === 0 || index === activityCoordinates.length - 1 || index % 7 === 0).map((point) => <span key={point.date}>{formatDate(point.date)}</span>)}</div>
              </> : <p className="flex h-32 items-center justify-center">{loading ? 'Loading activity…' : 'No activity recorded.'}</p>}
            </div>
          </div>
        </section>

        <section className="card">
          <div className="flex items-center justify-between gap-2"><h2 className="text-base">Recent activity</h2><button type="button" className="report-link" onClick={() => setModal('activity')}>View recent <LuArrowRight size={13} /></button></div>
          <div className="mt-3 space-y-3">
            {(overview?.recent_activity ?? []).slice(0, 3).map((item) => <div key={item.id} className="border-b border-line pb-2 last:border-0"><strong className="block text-xs capitalize">{item.details || `${item.action} · ${item.module}`}</strong><span className="text-[10px] text-muted">{item.actor} · {new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: timezone }).format(new Date(item.created_at))} · {item.module}</span></div>)}
            {!overview?.recent_activity.length && <p>No recent activity records.</p>}
          </div>
        </section>
      </div>}

      <section className="card report-history overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-3">
            <h2 className="text-lg">Report history</h2>
            <span className="text-xs text-muted">{historyCount} {historyCount === 1 ? 'report' : 'reports'}</span>
          </div>
          <p className="text-xs text-muted">Newest reports appear first.</p>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="report-table"><thead><tr><th>Report</th><th>Date range</th><th>Generated</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{history.map((item) => <tr key={item.id}>
              <td><strong>{item.title}</strong><small>RPT-{String(item.id).padStart(3, '0')} · {item.record_count.toLocaleString()} records</small></td>
              <td>{reportDateRange(item.filters)}</td>
              <td>{new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: timezone }).format(new Date(item.generated_at))}<small>{item.generated_by_username ?? 'System admin'}</small></td>
              <td><span className="font-semibold text-emerald-400">{item.status}</span><small>{item.is_truncated ? 'Partial · row limit reached' : 'Ready to download'}</small></td>

              <td><div className="flex flex-wrap items-center gap-1"><button type="button" className="report-link report-row-action" aria-label="View report" title="View report" disabled={busy} onClick={() => void viewReport(item)}><LuEye size={15} aria-hidden="true" /></button><button type="button" className="report-link report-row-action" aria-label="Download report" title="Download report" onClick={() => void download(item)}><LuDownload size={15} aria-hidden="true" /></button><button type="button" className="report-link report-row-action" aria-label="Edit report filters" title="Edit filters" onClick={() => editHistory(item)}><LuPencil size={15} aria-hidden="true" /></button><button type="button" className="report-link report-row-action" aria-label="Rerun report" title="Rerun report" disabled={busy} onClick={() => void generate(item.filters)}><LuRefreshCw size={15} aria-hidden="true" /></button></div></td>
            </tr>)}
            {!history.length && <tr><td colSpan={5} className="py-8 text-center text-muted">{loading ? 'Loading report history…' : 'No reports match these filters.'}</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
          <span>Showing {historyCount ? (page - 1) * historyPageSize + 1 : 0}–{Math.min(page * historyPageSize, historyCount)} of {historyCount} · Generated report snapshots are saved in the system.</span>
          <div className="flex items-center gap-3"><button className="report-link" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}><LuArrowLeft size={14} /></button><span>{page} / {pageCount}</span><button className="report-link" aria-label="Next page" disabled={page >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}><LuArrowRight size={14} /></button></div>
        </div>
      </section>

      {modal && <div className="report-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}>
        <section className="report-modal" role="dialog" aria-modal="true" aria-label={modal === 'details' ? 'Report details' : modal === 'activity' ? 'Recent system activity' : 'Saved configurations'}>
          <div className="flex items-start justify-between gap-4 border-b border-line pb-4"><div><h2 className="text-lg">{modal === 'details' ? report?.title ?? 'Report details' : modal === 'activity' ? 'Recent system activity' : 'Saved configurations'}</h2><p className="mt-1">{modal === 'details' && report ? `${report.record_count.toLocaleString()} records · ${reportDateRange(report.filters)}` : modal === 'activity' ? 'Latest 20 audit events.' : 'Saving report settings to your account is not available yet.'}</p></div><button type="button" className="report-icon-button" aria-label="Close dialog" onClick={() => setModal(null)}><LuX size={18} /></button></div>
          {modal === 'details' && report && <>
            <div className="my-4 flex flex-wrap gap-2">{budgetHolder ? serverFormats.map((value, index) => <button key={value} className={index ? 'report-secondary-button' : 'primary-button'} type="button" onClick={() => void download(report, value)}>Download {value.toUpperCase()}</button>) : <><button className="primary-button" type="button" onClick={() => void download(report, 'pdf')}>Download PDF</button><button className="report-secondary-button" type="button" onClick={() => void download(report, 'excel')}>Download Excel</button></>}</div>
            {report.is_truncated && <p className="mb-3 text-amber-300">This snapshot is limited to 10,000 rows. Narrow the date range for a more complete report.</p>}
            <div className="max-h-[60vh] overflow-auto rounded-lg border border-line"><table className="report-table"><thead><tr>{report.columns.map((column) => <th key={column}>{column.replaceAll('_', ' ')}</th>)}</tr></thead><tbody>{reportResults.map((row, index) => <tr key={String(row.id ?? index)}>{report.columns.map((column) => <td key={column}>{display(row[column])}</td>)}</tr>)}{!reportResults.length && <tr><td colSpan={report.columns.length || 1}>No records matched the selected filters.</td></tr>}</tbody></table></div>
          </>}
          {modal === 'activity' && <div className="mt-3 max-h-[65vh] divide-y divide-line overflow-auto">{(overview?.recent_activity ?? []).map((item) => <div key={item.id} className="flex gap-3 py-3"><span className="mt-0.5 rounded-full bg-table p-2 text-accent"><LuActivity size={15} /></span><div><strong className="text-sm">{item.details || `${item.action} · ${item.module}`}</strong><p>{item.actor} · {item.module} · {new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: timezone }).format(new Date(item.created_at))}</p></div></div>)}{!overview?.recent_activity.length && <p className="py-4">No recent activity records.</p>}</div>}
          {modal === 'saved' && <div className="mt-4 rounded-lg border border-dashed border-line bg-surface/40 p-5"><div className="flex items-start gap-3"><LuFileChartColumn className="mt-0.5 shrink-0 text-accent" size={19} /><div><strong className="text-sm">Saved configurations are coming soon</strong><p className="mt-1">You’ll be able to save a report type, its filters, and preferred format for reuse.</p></div></div></div>}
        </section>
      </div>}
    </div>
  );
}
