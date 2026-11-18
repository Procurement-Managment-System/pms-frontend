import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  LuCalendarDays,
  LuDownload,
  LuFileText,
  LuListFilter,
  LuRefreshCw,
  LuSearch,
  LuX,
} from 'react-icons/lu';
import { DepartmentHeadSidebar, type DepartmentHeadNavPage } from '../../components/layout/DepartmentHeadSidebar.tsx';
import { DepartmentHeadHeader } from '../../components/layout/DepartmentHeadHeader.tsx';
import { orderedReportResults, reportsApi, type ReportHistoryItem, type ReportRun, type ReportType } from '../../api/reports/reports.ts';
import { getDepartmentDashboard, type DepartmentDashboardResponse } from '../../api/department/departmentDashboardApi.ts';
import { useDepartmentBudget } from '../../hooks/department-head/budgets/useDepartmentBudget.ts';
import type { SavedRequisition } from '../../api/requisitions/RequisitionService.ts';
import '../../styles/department-head/createPurchaseRequest.css';
import '../../styles/department-head/compactWorkspaceTypography.css';

export type ReportsNavigationTarget =
  | 'dashboard'
  | 'requests'
  | 'approvals'
  | 'budgets'
  | 'delegated'
  | 'reports'
  | 'purchase-orders'
  | 'help-support'
  | 'profile';
type RequisitionStatus = SavedRequisition['status'];
type ReportKind = 'requests' | 'spending' | 'procurement_activity';
type ReportFilters = { reportType: ReportKind | ''; dateFrom: string; dateTo: string; status: 'ALL' | RequisitionStatus };
type ValidationErrors = Partial<Record<'reportType' | 'dateFrom' | 'dateTo', string>>;
type ReportPeriod = 'all' | '30' | '90' | 'year';
type ExportFormat = 'pdf' | 'excel';

const reportKinds: { id: ReportKind; label: string; matches: (type: ReportType) => boolean }[] = [
  { id: 'requests', label: 'Requests', matches: (type) => type.report_type === 'department_requests' || /request|requisition/i.test(`${type.report_type} ${type.name}`) },
  { id: 'spending', label: 'Spending', matches: (type) => type.report_type === 'department_spending' || /spend|budget|expenditure/i.test(`${type.report_type} ${type.name}`) },
  { id: 'procurement_activity', label: 'Procurement Activity', matches: (type) => type.report_type === 'department_procurement' || /procurement.*activ|activity.*procurement/i.test(`${type.report_type} ${type.name}`) },
];

const requisitionStatuses: { value: RequisitionStatus; label: string }[] = [
  { value: 'DRAFT', label: 'Draft' },
  { value: 'RETURNED_FOR_REVISION', label: 'Returned' },
  { value: 'SUBMITTED', label: 'Submitted' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'RECEIVED', label: 'Received' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'VERIFIED', label: 'Verified' },
  { value: 'DISPUTED', label: 'Disputed' },
];

function reportKindFor(type: ReportType): ReportKind | null {
  return reportKinds.find((kind) => kind.matches(type))?.id ?? null;
}

function formatDate(value: string | undefined) {
  if (!value) return '—';
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}

function reportPeriod(item: ReportHistoryItem) {
  const from = item.filters.date_from;
  const to = item.filters.date_to;
  if (from && to) return `${formatDate(from)} – ${formatDate(to)}`;
  if (from || to) return `${from ? `From ${formatDate(from)}` : `Until ${formatDate(to)}`}`;
  return 'All available dates';
}

function matchesPeriod(item: ReportHistoryItem, period: ReportPeriod) {
  if (period === 'all') return true;
  const endValue = item.filters.date_to ?? item.generated_at;
  const end = new Date(endValue.length === 10 ? `${endValue}T23:59:59` : endValue);
  if (Number.isNaN(end.getTime())) return false;
  const days = period === 'year' ? 365 : Number(period);
  const start = new Date();
  start.setDate(start.getDate() - days);
  return end >= start && end <= new Date();
}

function reportScope(item: ReportHistoryItem) {
  return item.filters.department_name || item.filters.department || 'Authorized records';
}

function displayValue(value: unknown) {
  if (value == null || value === '') return '—';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export function DepartmentHeadReportsPage({ dark, toggleTheme, onNavigate }: {
  dark: boolean;
  toggleTheme: () => void;
  onNavigate: (view: ReportsNavigationTarget) => void;
}) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [workspaceSearch, setWorkspaceSearch] = useState('');
  const [types, setTypes] = useState<ReportType[]>([]);
  const [history, setHistory] = useState<ReportHistoryItem[]>([]);
  const [departmentSummary, setDepartmentSummary] = useState<DepartmentDashboardResponse | null>(null);
  const [summaryError, setSummaryError] = useState('');
  const [historyCount, setHistoryCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [typesError, setTypesError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [notice, setNotice] = useState('');
  const [reportSearch, setReportSearch] = useState('');
  const [period, setPeriod] = useState<ReportPeriod>('all');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [filters, setFilters] = useState<ReportFilters>({ reportType: '', dateFrom: '', dateTo: '', status: 'ALL' });
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [showGenerator, setShowGenerator] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const [showExportOptions, setShowExportOptions] = useState(false);
  const [reportMessage, setReportMessage] = useState('');
  const [reportMessageKind, setReportMessageKind] = useState<'success' | 'error' | 'info'>('info');
  const [selectedReport, setSelectedReport] = useState<ReportRun | null>(null);
  const [openingReport, setOpeningReport] = useState(false);
  const [historyPage, setHistoryPage] = useState(1);
  const departmentBudget = useDepartmentBudget();
  const departmentName = departmentBudget.data?.department.name;
  const currentReportingPeriod = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(new Date());
  const typeForKind = (kind: ReportKind | '') => types.find((type) => reportKindFor(type) === kind);
  const selectedTypeDefinition = types.find((type) => type.report_type === typeForKind(filters.reportType)?.report_type);
  const selectedReportResults = selectedReport ? orderedReportResults(selectedReport) : [];

  async function loadReports(showSpinner = false) {
    if (showSpinner) setRefreshing(true);
    setTypesError('');
    setHistoryError('');
    const [typesResult, historyResult, dashboardResult] = await Promise.allSettled([
      reportsApi.types('department_head'),
      reportsApi.history(historyPage),
      getDepartmentDashboard(),
    ]);
    if (dashboardResult.status === 'fulfilled') {
      setDepartmentSummary(dashboardResult.value);
      setSummaryError('');
    } else {
      setDepartmentSummary(null);
      setSummaryError(dashboardResult.reason instanceof Error ? dashboardResult.reason.message : 'Department analytics could not be loaded.');
    }
    if (typesResult.status === 'fulfilled') setTypes(typesResult.value);
    else setTypesError(typesResult.reason instanceof Error ? typesResult.reason.message : 'Report types could not be loaded.');
    if (historyResult.status === 'fulfilled') {
      setHistory(historyResult.value.results);
      setHistoryCount(historyResult.value.count);
    } else setHistoryError(historyResult.reason instanceof Error ? historyResult.reason.message : 'Report history could not be loaded.');
    setLoading(false);
    setRefreshing(false);
  }

  useEffect(() => { void loadReports(); }, [historyPage, departmentBudget.data?.department.id]);

  const statusFilterSupported = filters.reportType === 'requests' && Boolean(selectedTypeDefinition?.filters.includes('status'));
  const categories = useMemo(() => [...new Set(history.map((item) => item.filters.category).filter((value): value is string => Boolean(value)))], [history]);
  const availableDepartments = useMemo(() => [...new Set(history.map((item) => item.filters.department_name || item.filters.department).filter((value): value is string => Boolean(value)))], [history]);
  const visibleReports = useMemo(() => {
    const query = reportSearch.trim().toLowerCase();
    return history.filter((item) => {
      const scope = reportScope(item);
      const matchesSearch = !query || 
      [item.title, 
        item.report_type_label, 
        item.status, scope,
         ...Object.values(item.filters)].some((value) => String(value).toLowerCase().includes(query));
      const reportDepartment = 
      item.filters.department_name || item.filters.department || '';
      const matchesDepartment = departmentFilter === 'all' || reportDepartment === departmentFilter;
      const matchesCategory = categoryFilter === 'all' || item.filters.category === categoryFilter;
      return matchesSearch && matchesDepartment && matchesCategory && matchesPeriod(item, period);
    });
  }, [categoryFilter, departmentFilter, departmentName, history, period, reportSearch]);
  const pageCount = Math.max(1, Math.ceil(historyCount / 20));

  function navigate(page: DepartmentHeadNavPage) {
    setMobileNavOpen(false);
    if (page === 'overview') onNavigate('dashboard');
    else if (page === 'requests') onNavigate('requests');
    else if (page === 'approvals') onNavigate('approvals');
    else if (page === 'budgets') onNavigate('budgets');
    else if (page === 'reports') onNavigate('reports');
    else if (page === 'purchase-orders') onNavigate('purchase-orders');
    else if (page === 'help') onNavigate('help-support');
    else if (page === 'profile') onNavigate('profile');
  }

  function changeForm<K extends keyof ReportFilters>(key: K, value: ReportFilters[K]) {
    setFilters((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      const next = { ...current };
      if (value && key === 'reportType') delete next.reportType;
      if (value && key === 'dateFrom') delete next.dateFrom;
      if (value && key === 'dateTo') delete next.dateTo;
      if (key === 'dateFrom') {
        const start = String(value);
        next.dateTo = start && filters.dateTo && filters.dateTo < start
          ? 'End date must be the same as or later than the start date.'
          : filters.dateTo ? undefined : next.dateTo;
      }
      if (key === 'dateTo' && value) {
        next.dateTo = filters.dateFrom && String(value) < filters.dateFrom
          ? 'End date must be the same as or later than the start date.'
          : undefined;
      }
      return next;
    });
    setReportMessage('');
    setReportMessageKind('info');
  }

  async function generateReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: ValidationErrors = {};
    if (!filters.reportType) nextErrors.reportType = 'Choose a report type.';
    else if (!typeForKind(filters.reportType)) nextErrors.reportType = 'This report type is not available from the reporting service.';
    if (!filters.dateFrom) nextErrors.dateFrom = 'Choose a start date.';
    if (!filters.dateTo) nextErrors.dateTo = 'Choose an end date.';
    else if (filters.dateFrom && filters.dateTo < filters.dateFrom) nextErrors.dateTo = 'End date must be the same as or later than the start date.';
    setErrors(nextErrors);
    setReportMessage('');
    if (Object.keys(nextErrors).length) return;

    const apiType = typeForKind(filters.reportType);
    if (!apiType) return;
    const payload: Record<string, string> = { report_type: apiType.report_type, date_from: filters.dateFrom, date_to: filters.dateTo };
    if (filters.reportType === 'spending') {
      const financialYear = departmentBudget.data?.financialYear?.id;
      if (financialYear) payload.financial_year = String(financialYear);
    } else if (statusFilterSupported && filters.status !== 'ALL') {
      payload.status = filters.status;
    }
    setGenerating(true);
    try {
      const created = await reportsApi.generate(payload);
      setSelectedReport(created);
      setReportMessage(`Report “${created.title}” was generated from the reporting service (${created.record_count.toLocaleString()} records).`);
      setReportMessageKind('success');
      setHistoryPage(1);
      const historyResult = await reportsApi.history(1);
      setHistory(historyResult.results);
      setHistoryCount(historyResult.count);
    } catch (reason) {
      setReportMessage(reason instanceof Error ? reason.message : 'The report could not be generated.');
      setReportMessageKind('error');
    } finally { setGenerating(false); }
  }

  async function openReport(item: ReportHistoryItem) {
    setOpeningReport(true);
    setReportMessage('');
    setReportMessageKind('info');
    try { setSelectedReport(await reportsApi.get(item.id,)); }
    catch (reason) { setReportMessage(reason instanceof Error ? reason.message : 'This report could not be opened.'); setReportMessageKind('error'); }
    finally { setOpeningReport(false); }
  }

  async function exportReport(format: ExportFormat) {
    const reportId = selectedReport?.id ?? history[0]?.id;
    if (!reportId) {
      setShowExportOptions(false);
      setReportMessage('Generate or open a report before exporting.');
      setReportMessageKind('info');
      return;
    }
    setExporting(format);
    setShowExportOptions(false);
    setReportMessage('');
    setReportMessageKind('info');
    try {
      await reportsApi.download(reportId, format);
      setReportMessage(`${format.toUpperCase()} export downloaded.`);
      setReportMessageKind('success');
    } catch (reason) {
      setReportMessage(reason instanceof Error ? reason.message : 'The report export could not be downloaded.');
      setReportMessageKind('error');
    } finally { setExporting(null); }
  }

  const exportAvailable = Boolean(selectedReport || history.length);
  const requestStatusRows = departmentSummary
    ? Object.entries(departmentSummary.requests_by_status)
    : [];
  const maxStatusCount = Math.max(1, ...requestStatusRows.map(([, count]) => count));

  return <div className={`purchase-screen department-head-screen dh-reports-screen ${dark ? 'theme-dark dark' : 'theme-light'}`}>
    <DepartmentHeadSidebar activePage="reports" dark={dark} mobileOpen={mobileNavOpen} onCloseMobile={() => setMobileNavOpen(false)} toggleTheme={toggleTheme} onNavigate={navigate} />
    <div className="purchase-content min-w-0">
      <DepartmentHeadHeader onOpenMenu={() => setMobileNavOpen((open) => !open)} onNotice={(message) => { setReportMessage(message); setReportMessageKind('info'); }} onOpenProfile={() => navigate('profile')} searchValue={workspaceSearch} onSearch={setWorkspaceSearch} />
      <main className="purchase-main department-head-requests flex min-w-0 flex-col gap-4 dh-reports-main">
        <section className="dh-reports-page-heading" aria-labelledby="department-reports-title">
          <div className="min-w-0">
            <p className="department-head-breadcrumb">Department Head / Reports</p>
            <h1 id="department-reports-title">Reports</h1>
            <p>{departmentName ? `${departmentName} department` : 'Department'} · {currentReportingPeriod} reporting period</p>
          </div>
          <div className="dh-reports-export-actions" aria-label="Report actions">
            <button type="button" className="dh-reports-generate-toggle" onClick={() => setShowGenerator((shown) => !shown)} aria-expanded={showGenerator}>Generate Report</button>
            <button type="button" className="dh-reports-placeholder-button" onClick={() => setShowExportOptions(true)} disabled={exporting !== null} title="Choose an export format"><LuDownload size={13} aria-hidden="true" />{exporting ? 'Exporting…' : 'Export'}</button>
          </div>
        </section>

        <section className="dh-reports-toolbar" aria-label="Report filters">
          <label className="dh-reports-search"><LuSearch size={14} aria-hidden="true" /><span className="sr-only">Search reports</span><input type="search" value={reportSearch} onChange={(event) => setReportSearch(event.target.value)} placeholder="Search report name or record..." /></label>
          <label className="sr-only" htmlFor="reports-period">Reporting period</label>
          <div className="dh-reports-select-wrap"><LuCalendarDays size={13} aria-hidden="true" /><select id="reports-period" value={period} onChange={(event) => setPeriod(event.target.value as ReportPeriod)}><option value="all">All periods</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="year">Last year</option></select></div>
          <label className="sr-only" htmlFor="reports-department">Department</label>
          <select id="reports-department" className="dh-reports-select" value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)}><option value="all">All departments</option>{availableDepartments.map((department) => <option key={department} value={department}>{department}</option>)}</select>
          <label className="sr-only" htmlFor="reports-category">Category</label>
          <select id="reports-category" className="dh-reports-select" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option value="all">All categories</option>{categories.map((category) => <option key={category} value={category}>{category}</option>)}</select>
          <button type="button" className="dh-reports-filter-button" onClick={() => { setHistoryPage(1); setNotice(`Showing ${visibleReports.length} matching available reports.`); }}><LuListFilter size={14} aria-hidden="true" />Filter</button>
        </section>

        {showGenerator && <section className="dh-report-generator" aria-labelledby="dh-report-generator-title">
          <div className="dh-report-generator-heading"><div><h2 id="dh-report-generator-title">Generate a report</h2><p>Build a report using the reporting service’s available report types.</p></div><button type="button" aria-label="Close report form" onClick={() => setShowGenerator(false)}><LuX size={16} /></button></div>
          <form noValidate onSubmit={(event) => void generateReport(event)} className="dh-report-generator-form">
            <div className="dh-report-field"><label htmlFor="dh-report-type">Report type <span aria-hidden="true">*</span></label><select id="dh-report-type" value={filters.reportType} onChange={(event) => changeForm('reportType', event.target.value as ReportKind | '')} aria-invalid={Boolean(errors.reportType)} aria-describedby={errors.reportType ? 'dh-report-type-error' : undefined}><option value="">Select report type</option>{reportKinds.map((kind) => <option key={kind.id} value={kind.id} disabled={!types.some((type) => kind.matches(type))}>{kind.label}{types.length && !types.some((type) => kind.matches(type)) ? ' — unavailable' : ''}</option>)}</select>{errors.reportType && <small id="dh-report-type-error" role="alert">{errors.reportType}</small>}{!types.length && !typesError && <small>{loading ? 'Loading available report types…' : 'No report types are available.'}</small>}</div>
            <div className="dh-report-field"><label htmlFor="dh-report-date-from">Start date <span aria-hidden="true">*</span></label><input id="dh-report-date-from" type="date" value={filters.dateFrom} onChange={(event) => changeForm('dateFrom', event.target.value)} aria-invalid={Boolean(errors.dateFrom)} aria-describedby={errors.dateFrom ? 'dh-report-date-from-error' : undefined} />{errors.dateFrom && <small id="dh-report-date-from-error" role="alert">{errors.dateFrom}</small>}</div>
            <div className="dh-report-field"><label htmlFor="dh-report-date-to">End date <span aria-hidden="true">*</span></label><input id="dh-report-date-to" type="date" min={filters.dateFrom || undefined} value={filters.dateTo} onChange={(event) => changeForm('dateTo', event.target.value)} aria-invalid={Boolean(errors.dateTo)} aria-describedby={errors.dateTo ? 'dh-report-date-to-error' : undefined} />{errors.dateTo && <small id="dh-report-date-to-error" role="alert">{errors.dateTo}</small>}</div>
            <div className="dh-report-field"><label htmlFor="dh-report-status">Status</label><select id="dh-report-status" value={filters.status} disabled={!statusFilterSupported} onChange={(event) => changeForm('status', event.target.value as ReportFilters['status'])}><option value="ALL">All statuses</option>{requisitionStatuses.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}</select><small>{statusFilterSupported ? 'Optional request status filter.' : 'Status filtering is available for Requests only.'}</small></div>
            <button type="submit" className="dh-reports-generate-submit" disabled={generating || loading}>{generating ? 'Generating…' : 'Generate Report'}</button>
          </form>
        </section>}

        {(reportMessage || notice || typesError) && <div className={`dh-reports-message ${typesError || reportMessageKind === 'error' ? 'is-error' : reportMessage && reportMessageKind === 'success' ? 'is-success' : ''}`} role={typesError || reportMessageKind === 'error' ? 'alert' : 'status'}>{typesError || reportMessage || notice}</div>}

        <div className="dh-reports-summary-grid">
          <section className="dh-reports-card" aria-labelledby="dh-request-status-title"><div className="dh-reports-card-heading"><div><h2 id="dh-request-status-title">Request status</h2><p>Live totals across all requests in your department</p></div><span>{departmentSummary ? departmentSummary.total_requests.toLocaleString() : '—'} total</span></div>
            {departmentSummary ? requestStatusRows.length ? <div className="space-y-2" aria-live="polite">{requestStatusRows.map(([status, count]) => <div className="grid grid-cols-[minmax(90px,1fr)_2fr_32px] items-center gap-2 text-[10px]" key={status}><span>{status.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (character) => character.toUpperCase())}</span><span className="h-2 overflow-hidden rounded bg-slate-200"><span className="block h-full rounded bg-[#203468]" style={{ width: `${count ? count / maxStatusCount * 100 : 0}%` }} /></span><strong className="text-right">{count.toLocaleString()}</strong></div>)}</div> : <div className="dh-reports-unavailable"><span>0</span><p>No request status data is available.</p></div> : <div className="dh-reports-unavailable"><span>—</span><p>{summaryError || 'Loading live department totals…'}</p></div>}
          </section>
          <section className="dh-reports-card" aria-labelledby="dh-activity-title"><div className="dh-reports-card-heading"><div><h2 id="dh-activity-title">Recent department activity</h2><p>Latest activity recorded for your department</p></div></div>
            {departmentSummary ? departmentSummary.recent_activity.length ? <div className="space-y-2" aria-live="polite">{departmentSummary.recent_activity.slice(0, 5).map((item) => <div className="flex items-start justify-between gap-3 border-b border-line pb-2 text-xs last:border-0" key={item.id}><div className="min-w-0"><strong className="block truncate text-content">{item.action.replaceAll('_', ' ')}</strong>{item.details && <span className="block truncate text-muted">{item.details}</span>}</div><time className="shrink-0 text-muted">{formatDate(item.created_at)}</time></div>)}</div> : <div className="dh-reports-unavailable"><span>—</span><p>No recent activity is recorded.</p></div> : <div className="dh-reports-unavailable"><span>—</span><p>{summaryError || 'Loading department activity…'}</p></div>}
          </section>
        </div>

        <section className="dh-reports-table-section" aria-labelledby="dh-available-reports-title">
          <div className="dh-reports-table-heading"><div><h2 id="dh-available-reports-title">Available reports</h2><p>Generated report records available to your account</p></div><button type="button" className="dh-reports-refresh" onClick={() => void loadReports(true)} disabled={refreshing}><LuRefreshCw size={13} aria-hidden="true" />{refreshing ? 'Refreshing…' : 'Refresh'}</button></div>
          <div className="dh-reports-table-scroll"><table className="dh-reports-table"><thead><tr><th scope="col">Report</th><th scope="col">Scope</th><th scope="col">Period</th><th scope="col">Format</th><th scope="col">Prepared</th><th scope="col">Action</th></tr></thead><tbody>
            {loading ? <tr><td colSpan={6} className="dh-reports-table-state">Loading available reports…</td></tr> : historyError ? <tr><td colSpan={6} className="dh-reports-table-state is-error">{historyError}</td></tr> : visibleReports.length ? visibleReports.map((item) => {
              const formats = types.find((type) => type.report_type === item.report_type)?.export_formats ?? [];
              return <tr key={item.id}><td><strong>{item.title}</strong><small>{item.record_count.toLocaleString()} records · {item.status}</small></td><td>{reportScope(item)}</td><td>{reportPeriod(item)}</td><td>{formats.length ? formats.map((format) => format.toUpperCase()).join(' / ') : '—'}</td><td>{formatDate(item.generated_at)}</td><td><button type="button" className="dh-reports-open-link" onClick={() => void openReport(item)} disabled={openingReport}>{openingReport ? 'Opening…' : 'Open report'}</button></td></tr>;
            }) : <tr><td colSpan={6} className="dh-reports-table-state"><LuFileText size={18} aria-hidden="true" /><strong>{historyError ? 'Reports unavailable' : 'No available reports'}</strong><span>{historyError ? 'Report history could not be retrieved for this account.' : 'Reports generated and authorized for this account will appear here.'}</span></td></tr>}
          </tbody></table></div>
          {!loading && !historyError && historyCount > 0 && <div className="dh-reports-pagination"><span>Showing {visibleReports.length} of {historyCount} reports</span><div><button type="button" onClick={() => setHistoryPage((page) => Math.max(1, page - 1))} disabled={historyPage <= 1}>Previous</button><span>{historyPage} / {pageCount}</span><button type="button" onClick={() => setHistoryPage((page) => Math.min(pageCount, page + 1))} disabled={historyPage >= pageCount}>Next</button></div></div>}
        </section>

      </main>
    </div>

    {selectedReport && <div className="dh-report-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedReport(null); }}><section className="dh-report-dialog" role="dialog" aria-modal="true" aria-labelledby="dh-report-dialog-title"><div className="dh-report-dialog-heading"><div><h2 id="dh-report-dialog-title">{selectedReport.title}</h2><p>{selectedReport.record_count.toLocaleString()} records · Generated {formatDate(selectedReport.generated_at)}</p></div><button type="button" aria-label="Close report" onClick={() => setSelectedReport(null)}><LuX size={17} /></button></div><div className="dh-report-dialog-body">{selectedReport.is_truncated && <p className="dh-reports-truncated-note">This report reached the reporting service’s record limit. Narrow the date range for a more complete result.</p>}<div className="dh-report-results-scroll"><table className="dh-reports-table"><thead><tr>{(selectedReport.columns.length ? selectedReport.columns : ['message']).map((column) => <th scope="col" key={column}>{column.replaceAll('_', ' ')}</th>)}</tr></thead><tbody>{selectedReportResults.length ? selectedReportResults.map((row, index) => <tr key={`${selectedReport.id}-${index}`}>{(selectedReport.columns.length ? selectedReport.columns : ['message']).map((column) => <td key={column}>{displayValue(row[column])}</td>)}</tr>) : <tr><td colSpan={Math.max(selectedReport.columns.length, 1)} className="dh-reports-table-state">No records matched this report’s filters.</td></tr>}</tbody></table></div></div><div className="dh-report-dialog-actions"><button type="button" onClick={() => setShowExportOptions(true)} disabled={exporting !== null}><LuDownload size={13} /> Export</button></div></section></div>}
    {showExportOptions && <div className="dh-report-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowExportOptions(false); }}><section className="dh-report-dialog dh-export-options-dialog" role="dialog" aria-modal="true" aria-labelledby="dh-export-options-title"><div className="dh-report-dialog-heading"><div><h2 id="dh-export-options-title">Export report</h2><p>{selectedReport?.title ?? history[0]?.title ?? 'Choose a format for the latest report.'}</p></div><button type="button" aria-label="Close export options" onClick={() => setShowExportOptions(false)}><LuX size={17} /></button></div>{!exportAvailable && <p className="dh-export-options-note">There are no generated reports to export yet. Generate a report first, then return here to download it.</p>}<div className="dh-export-options-list"><button type="button" onClick={() => void exportReport('pdf')} disabled={exporting !== null}><LuFileText size={17} /><span><strong>PDF</strong><small>Print ready document</small></span></button><button type="button" onClick={() => void exportReport('excel')} disabled={exporting !== null}><LuFileText size={17} /><span><strong>Excel</strong><small>Spreadsheet workbook</small></span></button></div></section></div>}
  </div>;
}
