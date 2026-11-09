import { useCallback, useEffect, useMemo, useState } from 'react';
import { LuActivity, LuArrowUpRight, LuCheck, LuDownload, LuFileChartColumn, LuRefreshCw, LuShieldCheck } from 'react-icons/lu';
import { activityApi, type AuditActivityRecord } from '../api/activity.ts';
import type { BidEvaluationRecord, ConflictDeclarationRecord } from '../api/procurement/evaluations.ts';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { downloadReportPdf } from '../api/reports/reportPdf.ts';
import type { ReportRun } from '../api/reports/reports.ts';

type View = 'overview' | 'audit';
type ReportKind = 'requisitions' | 'evaluations' | 'declarations';
type ExportFormat = 'pdf' | 'csv' | 'json';
type Props = { onOpenRequest: (id: number) => void };
const PAGE_SIZE = 20;
const today = () => new Date().toISOString().slice(0, 10);
const dateText = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Kampala' }).format(date);
};
const csvCell = (value: unknown) => `"${String(value ?? '').replaceAll('"', '""')}"`;

function downloadCsv(name: string, headings: string[], rows: unknown[][]) {
  const content = [headings, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = name; anchor.click();
  URL.revokeObjectURL(url);
}

export function ProcurementReportsPage({ onOpenRequest }: Props) {
  const [view, setView] = useState<View>('overview');
  const [reportKind, setReportKind] = useState<ReportKind>('requisitions');
  const [format, setFormat] = useState<ExportFormat>('pdf');
  const [requisitions, setRequisitions] = useState<RequisitionRecord[]>([]);
  const [evaluations, setEvaluations] = useState<BidEvaluationRecord[]>([]);
  const [declarations, setDeclarations] = useState<ConflictDeclarationRecord[]>([]);
  const [audit, setAudit] = useState<AuditActivityRecord[]>([]);
  const [auditCount, setAuditCount] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [action, setAction] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState(today());
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      setRequisitions(await requisitionsApi.listAll());
      setEvaluations([]);
      setDeclarations([]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Requisitions could not be loaded.');
    }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const loadAudit = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const result = await activityApi.auditLogs({
        page, page_size: PAGE_SIZE, module: 'requisitions', action: action || undefined,
        search: search.trim() || undefined, date_from: dateFrom || undefined, date_to: dateTo || undefined,
      });
      setAudit(result.results); setAuditCount(result.count);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Procurement audit history could not be loaded.');
      setAudit([]); setAuditCount(0);
    } finally { setLoading(false); }
  }, [action, dateFrom, dateTo, page, search]);

  useEffect(() => { if (view === 'audit') void loadAudit(); }, [view, loadAudit]);

  const filteredRows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const inRange = (date: string) => (!dateFrom || date.slice(0, 10) >= dateFrom) && (!dateTo || date.slice(0, 10) <= dateTo);
    if (reportKind === 'requisitions') return requisitions.filter((row) => (!status || row.status === status) && inRange(row.updated_at) && (!needle || `${row.id} ${row.title} ${row.department_name} ${row.status}`.toLowerCase().includes(needle)));
    if (reportKind === 'evaluations') return evaluations.filter((row) => (!status || row.recommendation === status) && inRange(row.evaluation_date) && (!needle || `${row.requisition} ${row.requisition_title} ${row.evaluator_name} ${row.criteria}`.toLowerCase().includes(needle)));
    return declarations.filter((row) => (!status || row.status === status) && inRange(row.declaration_date) && (!needle || `${row.requisition} ${row.requisition_title} ${row.declarer_name} ${row.details}`.toLowerCase().includes(needle)));
  }, [dateFrom, dateTo, declarations, evaluations, requisitions, reportKind, search, status]);

  const summaryRows = reportKind === 'requisitions' ? requisitions : reportKind === 'evaluations' ? evaluations : declarations;

  const counts = useMemo(() => ({
    requisitions: requisitions.length,
    evaluations: evaluations.length,
    declarations: declarations.length,
    coiComplete: declarations.filter((item) => item.status !== 'none').length,
  }), [declarations, evaluations, requisitions]);

  async function exportCurrent() {
    setExporting(true); setError(''); setNotice(`Preparing filtered ${format.toUpperCase()} export…`);
    try {
      let title = 'Procurement report';
      let rows: Record<string, unknown>[];
      if (view === 'audit') {
        const all = await activityApi.auditLogsAll({ module: 'requisitions', action: action || undefined, search: search.trim() || undefined, date_from: dateFrom || undefined, date_to: dateTo || undefined });
        title = 'Procurement audit history';
        rows = all.map((item) => ({ date_time: item.created_at, actor: item.actor_name, action: item.action, module: item.module, record: item.object_repr || item.object_id, status: item.status, details: item.details }));
      } else if (reportKind === 'requisitions') {
        title = 'Procurement requisitions';
        rows = (filteredRows as RequisitionRecord[]).map((item) => ({ request_id: item.id, title: item.title, department: item.department_name, status: item.status, updated: item.updated_at }));
      } else if (reportKind === 'evaluations') {
        title = 'Bid evaluations';
        rows = (filteredRows as BidEvaluationRecord[]).map((item) => ({ requisition_id: item.requisition, requisition: item.requisition_title, evaluator: item.evaluator_name, date: item.evaluation_date, criteria: item.criteria, score: item.score, recommendation: item.recommendation, notes: item.notes }));
      } else {
        title = 'Conflict declarations';
        rows = (filteredRows as ConflictDeclarationRecord[]).map((item) => ({ requisition_id: item.requisition, requisition: item.requisition_title, declarer: item.declarer_name, date: item.declaration_date, status: item.status, details: item.details }));
      }
      const columns = rows[0]
        ? Object.keys(rows[0])
        : view === 'audit'
          ? ['date_time', 'actor', 'action', 'module', 'record', 'status', 'details']
          : reportKind === 'requisitions'
            ? ['request_id', 'title', 'department', 'status', 'updated']
            : reportKind === 'evaluations'
              ? ['requisition_id', 'requisition', 'evaluator', 'date', 'criteria', 'score', 'recommendation', 'notes']
              : ['requisition_id', 'requisition', 'declarer', 'date', 'status', 'details'];
      if (format === 'csv') {
        downloadCsv(`${title.toLowerCase().replaceAll(' ', '-')}.csv`, columns, rows.map((row) => columns.map((column) => row[column])));
      } else if (format === 'json') {
        const payload = { title, generated_at: new Date().toISOString(), filters: { search, status, action, date_from: dateFrom, date_to: dateTo }, record_count: rows.length, results: rows };
        const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
        const anchor = document.createElement('a'); anchor.href = url; anchor.download = `${title.toLowerCase().replaceAll(' ', '-')}.json`; anchor.click(); URL.revokeObjectURL(url);
      } else {
        const report: ReportRun = { id: 0, report_type: `procurement_${view}`, report_type_label: title, title, status: 'ready', filters: { search, status, action, date_from: dateFrom, date_to: dateTo }, columns, results: rows, record_count: rows.length, is_truncated: false, generated_by: null, generated_at: new Date().toISOString() };
        downloadReportPdf(report);
      }
      setNotice(`${format.toUpperCase()} export is ready.`);
    } catch (reason) { setNotice(''); setError(reason instanceof Error ? reason.message : 'Export failed. Please try again.'); }
    finally { setExporting(false); }
  }

  const heading = view === 'audit' ? 'Procurement audit history' : 'Procurement report results';
  const statusOptions = reportKind === 'requisitions' ? ['DRAFT', 'SUBMITTED', 'APPROVED', 'RETURNED', 'REJECTED', 'DELIVERED', 'RECEIVED'] : reportKind === 'evaluations' ? ['award', 'reject', 'rebid'] : ['none', 'declared', 'recused'];

  return <DashboardPageLayout eyebrow="Procurement / Reports" title="Procurement reports" description="Review procurement activity, bid evaluations, conflict declarations, and the audit trail." className="procurement-reports-page" controls={<button type="button" onClick={() => { setSearch(''); setStatus(''); setAction(''); setDateFrom(''); setDateTo(today()); setPage(1); setNotice(''); }} className="inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-xs font-semibold text-content"><LuRefreshCw size={14}/>Reset filters</button>}>
    {view === 'overview' && reportKind !== 'requisitions' && <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">{reportKind === 'evaluations' ? 'Bid evaluation reports are unavailable because the backend has no evaluation endpoint.' : 'Conflict declaration reports are unavailable because the backend has no declaration endpoint.'}</div>}
    {error && <div role="alert" className="rounded-lg border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">{error} <button type="button" className="ml-2 font-semibold underline" onClick={() => view === 'audit' ? void loadAudit() : void load()}>Try again</button></div>}
    {notice && <div role="status" className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-300">{notice}</div>}

    <section className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Procurement activity summary">
      {[
        ['Requisitions', counts.requisitions, 'Available records', <LuFileChartColumn size={18}/>],
        ['Bid evaluations', counts.evaluations, 'Recorded evaluations', <LuCheck size={18}/>],
        ['COI declarations', counts.declarations, 'Completed declarations', <LuShieldCheck size={18}/>],
        ['COI coverage', counts.requisitions ? `${Math.round(counts.coiComplete / counts.requisitions * 100)}%` : '—', `${counts.coiComplete} declarations on file`, <LuActivity size={18}/>],
      ].map(([label, value, note, icon]) => <article key={String(label)} className="card flex min-w-0 items-center gap-3 p-3"><span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent">{icon}</span><div className="min-w-0 flex-1"><p className="m-0 truncate text-xs text-muted" title={String(label)}>{label}</p><strong className="block text-xl font-bold leading-tight text-content">{value}</strong><small className="block truncate text-xs text-muted" title={String(note)}>{note}</small></div></article>)}
      </section>

    <section className="card report-builder">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Report filters</h2><p className="mt-1 text-xs text-muted">Filter live procurement records by date, status, or reference.</p></div><div className="inline-flex rounded-lg border border-line bg-surface p-1"><button type="button" className={`rounded-md px-3 py-2 text-xs font-semibold ${view === 'overview' ? 'bg-accent text-white' : 'text-muted'}`} onClick={() => { setView('overview'); setPage(1); }}>Reports</button><button type="button" className={`rounded-md px-3 py-2 text-xs font-semibold ${view === 'audit' ? 'bg-accent text-white' : 'text-muted'}`} onClick={() => { setView('audit'); setPage(1); }}>Audit history</button></div></div>
      <div className="mt-4 space-y-3">
        <div className="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {view === 'overview' && <label className="report-label min-w-0">Report type<select value={reportKind} onChange={(event) => { setReportKind(event.target.value as ReportKind); setStatus(''); setPage(1); }}><option value="requisitions">Requisitions</option><option value="evaluations">Bid evaluations</option><option value="declarations">Conflict declarations</option></select></label>}
          <label className="report-label min-w-0">Search<input className="report-input min-w-0 w-full" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Reference, supplier, details…" /></label>
          {view === 'overview' ? <label className="report-label min-w-0">Status<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option>{statusOptions.map((item) => <option key={item} value={item}>{item.replaceAll('_', ' ')}</option>)}</select></label> : <label className="report-label min-w-0">Action<select value={action} onChange={(event) => { setAction(event.target.value); setPage(1); }}><option value="">All actions</option>{['create', 'update', 'delete', 'view', 'approve', 'reject', 'return', 'other'].map((item) => <option key={item}>{item}</option>)}</select></label>}
        </div>
        <div className="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-3">
          <label className="report-label min-w-0">From<input className="report-input min-w-0 w-full" type="date" value={dateFrom} onChange={(event) => { setDateFrom(event.target.value); setPage(1); }} /></label>
          <label className="report-label min-w-0">To<input className="report-input min-w-0 w-full" type="date" value={dateTo} onChange={(event) => { setDateTo(event.target.value); setPage(1); }} /></label>
          <label className="report-label min-w-0">Format<select value={format} onChange={(event) => setFormat(event.target.value as ExportFormat)}><option value="pdf">PDF · print-ready</option><option value="csv">CSV · spreadsheet</option><option value="json">JSON · data</option></select></label>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3"><p className="text-xs text-muted">{view === 'audit' ? 'Read-only audit events for procurement requisitions and evaluations.' : 'Results reflect the current data returned by the procurement APIs.'} No saved report snapshot is created.</p><button type="button" className="primary-button inline-flex items-center gap-2" disabled={exporting || loading} onClick={() => void exportCurrent()}>{exporting ? <><LuRefreshCw className="animate-spin" size={14}/>Preparing…</> : <><LuDownload size={14}/>Export {format.toUpperCase()}</>}</button></div>
    </section>

    {view === 'overview' && <section className="card"><div className="flex items-center justify-between gap-3"><div><h2 className="text-base font-semibold">{reportKind === 'requisitions' ? 'Requisition status overview' : reportKind === 'evaluations' ? 'Evaluation recommendations' : 'Conflict declaration overview'}</h2><p className="text-xs text-muted">Status counts across all loaded {reportKind === 'requisitions' ? 'requisitions' : reportKind === 'evaluations' ? 'evaluations' : 'declarations'}; filters below only change the results and export.</p></div><span className="text-xs text-muted">{loading ? 'Refreshing…' : `${summaryRows.length} total records`}</span></div><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{statusOptions.map((item) => { const n = summaryRows.filter((row) => ('status' in row ? row.status : row.recommendation) === item).length; const max = Math.max(1, summaryRows.length); return <div key={item} className="rounded-lg bg-surface p-3"><div className="flex justify-between gap-2 text-xs"><span className="capitalize text-muted">{item.replaceAll('_', ' ')}</span><strong>{n}</strong></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-panel"><div className="h-full rounded-full bg-accent" style={{ width: `${n / max * 100}%` }}/></div></div>; })}</div></section>}

    <section className="card overflow-hidden"><div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">{heading}</h2><p className="mt-1 text-xs text-muted">{view === 'audit' ? `${auditCount.toLocaleString()} matching audit events` : 'Select a requisition to open its procurement record.'}</p></div><span className="text-xs text-muted">{loading ? 'Loading…' : 'Updated live'}</span></div>
      {view === 'audit' ? <div className="mt-4 divide-y divide-line">{audit.map((record) => <article key={record.id} className="flex gap-3 py-3"><span className="mt-1 grid size-8 shrink-0 place-items-center rounded-full bg-accent/10 text-accent"><LuActivity size={15}/></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-x-2 gap-y-1"><strong className="text-sm capitalize">{record.action}</strong><span className="text-xs text-muted">{record.object_repr || record.object_type || 'Procurement record'}</span><span className="ml-auto text-xs text-muted">{dateText(record.created_at)}</span></div><p className="mt-1 text-xs text-muted">{record.details || `${record.actor_name || 'System'} · ${record.module}`}</p>{record.object_id && /^\d+$/.test(record.object_id) && <button type="button" className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline" onClick={() => onOpenRequest(Number(record.object_id))}>Open record <LuArrowUpRight size={12}/></button>}</div></article>)}{!loading && !audit.length && <p className="py-10 text-center text-sm text-muted">No audit events match these filters.</p>}</div> : <div className="mt-4 overflow-x-auto"><table className="report-table w-full"><thead><tr>{(reportKind === 'requisitions' ? ['Reference', 'Request', 'Department', 'Status', 'Last updated', ''] : reportKind === 'evaluations' ? ['Reference', 'Bid evaluation', 'Evaluator', 'Score', 'Recommendation', 'Date', ''] : ['Reference', 'Declaration', 'Declarer', 'Status', 'Date', '']).map((item) => <th key={item}>{item}</th>)}</tr></thead><tbody>{reportKind === 'requisitions' ? (filteredRows as RequisitionRecord[]).map((item) => <tr key={item.id}><td>REQ-{String(item.id).padStart(4, '0')}</td><td><strong>{item.title || 'Requisition'}</strong></td><td>{item.department_name || '—'}</td><td>{item.status}</td><td>{dateText(item.updated_at)}</td><td><button type="button" className="report-link" onClick={() => onOpenRequest(item.id)}>Open <LuArrowUpRight size={12}/></button></td></tr>) : reportKind === 'evaluations' ? (filteredRows as BidEvaluationRecord[]).map((item) => <tr key={item.id}><td>REQ-{String(item.requisition).padStart(4, '0')}</td><td><strong>{item.requisition_title}</strong><small>{item.criteria}</small></td><td>{item.evaluator_name}</td><td>{item.score}</td><td>{item.recommendation}</td><td>{dateText(item.evaluation_date)}</td><td><button type="button" className="report-link" onClick={() => onOpenRequest(item.requisition)}>Open <LuArrowUpRight size={12}/></button></td></tr>) : (filteredRows as ConflictDeclarationRecord[]).map((item) => <tr key={item.id}><td>REQ-{String(item.requisition).padStart(4, '0')}</td><td><strong>{item.requisition_title}</strong><small>{item.details}</small></td><td>{item.declarer_name}</td><td>{item.status}</td><td>{dateText(item.declaration_date)}</td><td><button type="button" className="report-link" onClick={() => onOpenRequest(item.requisition)}>Open <LuArrowUpRight size={12}/></button></td></tr>)}{!loading && !filteredRows.length && <tr><td colSpan={7} className="py-8 text-center text-muted">No records match these filters.</td></tr>}</tbody></table></div>}
      {view === 'audit' && <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-xs text-muted"><span>Page {page} · {auditCount.toLocaleString()} events</span><div className="flex gap-2"><button type="button" className="report-link" disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</button><button type="button" className="report-link" disabled={page * PAGE_SIZE >= auditCount || loading} onClick={() => setPage((value) => value + 1)}>Next</button></div></div>}
    </section>
  </DashboardPageLayout>;
}
