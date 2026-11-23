import { useEffect, useRef, useState } from 'react';
import { storesReportingApi, type ConsumptionFilters, type ConsumptionReport, type SageDetail, type SageRecord, type SageStatus } from '../../api/stores/reporting.ts';
import { Dialog, Input, Select, Textarea } from '../../design-system/ui/index.ts';
import { formatDate, formatDateTime, formatMoney, todayInKampala } from '../../lib/format/index.ts';
import { DataTable } from '../data/index.ts';

const statusLabels: Record<SageStatus, string> = { PENDING: 'Pending', IN_PROGRESS: 'In progress', SYNCED: 'Synced', FAILED: 'Failed' };

export function StoresReportsWorkspace() {
  const [tab, setTab] = useState<'consumption' | 'sage'>('consumption');
  const [rows, setRows] = useState<SageRecord[]>([]);
  const [selected, setSelected] = useState<SageDetail | null>(null);
  const [report, setReport] = useState<ConsumptionReport | null>(null);
  const [status, setStatus] = useState<SageStatus>('PENDING');
  const [markOpen, setMarkOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const pending = useRef(false);

  useEffect(() => {
    if (tab !== 'sage') return;
    const controller = new AbortController();
    void storesReportingApi.sageQueue(controller.signal)
      .then(result => { if (!controller.signal.aborted) setRows(result); })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Could not load the Sage queue.');
      }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [tab]);

  async function run(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true); setError(''); setNotice('');
    try { await action(); }
    catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not complete this action. Try again.';
      setError(/SAGE integration is not configured/i.test(message) ? 'Sage is not connected yet. Export the receipt or record a manual sync.' : message);
    } finally { pending.current = false; setBusy(false); }
  }

  function updateRecord(record: SageDetail) {
    setRows(current => current.map(row => row.id === record.id ? record : row));
    setSelected(record);
  }

  return <div className="grid min-w-0 gap-4">
    <nav aria-label="Store reports" className="flex flex-wrap gap-2">
      {(['consumption', 'sage'] as const).map(value => <button key={value} type="button" className="secondary-button" aria-pressed={tab === value}
        disabled={busy} onClick={() => { if (tab !== value) { setTab(value); setLoading(true); setError(''); setNotice(''); } }}>
        {value === 'consumption' ? 'Stock consumption' : 'Sage queue'}
      </button>)}
    </nav>
    {!markOpen && error && <p className="break-words text-rose-700" role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {tab === 'consumption' ? <>
      <form className="grid gap-3 rounded-lg border border-line bg-panel p-4 sm:grid-cols-2" onSubmit={event => {
        event.preventDefault();
        const filters = Object.fromEntries([...new FormData(event.currentTarget)].filter(([, value]) => value !== '')) as ConsumptionFilters;
        if (filters.date_from && filters.date_to && filters.date_from > filters.date_to) { setError('Choose an end date on or after the start date.'); return; }
        void run(async () => { setReport(await storesReportingApi.consumption(filters)); });
      }}>
        <label>From date<Input name="date_from" type="date" disabled={busy}/></label>
        <label>To date<Input name="date_to" type="date" defaultValue={todayInKampala()} disabled={busy}/></label>
        <label>Department ID (optional)<Input name="department" type="number" min={1} step={1} disabled={busy}/></label>
        <label>Stock item ID (optional)<Input name="stock_item" type="number" min={1} step={1} disabled={busy}/></label>
        <button className="primary-button justify-self-start" disabled={busy}>{busy ? 'Loading…' : 'Run report'}</button>
      </form>
      {report && <section className="grid gap-3 rounded-lg border border-line bg-panel p-4">
        <h3 className="font-semibold">{formatDate(report.period.date_from)} to {formatDate(report.period.date_to)}</h3>
        <p>Total issued: {report.total.quantity} · {formatMoney(report.total.value)}</p>
        <h4 className="font-semibold">By department</h4>
        {report.by_department.length ? <ul>{report.by_department.map(row => <li key={row.department_id}>{row.department} · {row.quantity} · {formatMoney(row.value)}</li>)}</ul> : <p>No stock was issued in this period.</p>}
        <h4 className="font-semibold">By item</h4>
        {report.by_item.length ? <ul>{report.by_item.map(row => <li key={row.stock_item}>{row.item_name} · {row.quantity} {row.unit} · {formatMoney(row.value)}</li>)}</ul> : <p>No items match these filters.</p>}
      </section>}
    </> : <>
      <DataTable label="Sage queue" rows={rows} rowKey={row => row.id} loading={loading} minWidthClass="min-w-[520px]"
        empty={{ title: 'No receipts are in the Sage queue.' }}
        toolbar={<div className="flex flex-wrap items-end gap-2">
          <label>Export status<Select value={status} onChange={event => setStatus(event.target.value as SageStatus)}>
            {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select></label>
          {(['csv', 'json'] as const).map(format => <button key={format} type="button" className="secondary-button" disabled={busy}
            onClick={() => void run(() => storesReportingApi.exportSage(format, status))}>Download {format.toUpperCase()}</button>)}
        </div>}
        columns={[
          { key: 'number', header: 'Receipt', cell: row => row.receipt_number },
          { key: 'status', header: 'Status', cell: row => statusLabels[row.status] },
          { key: 'attempts', header: 'Attempts', cell: row => row.attempts },
          { key: 'date', header: 'Last attempt', cell: row => formatDateTime(row.last_attempt_at) },
          { key: 'action', header: 'Action', cell: row => <button type="button" className="secondary-button" disabled={busy}
            onClick={() => void run(async () => { setSelected(await storesReportingApi.sageDetail(row.id)); })}>View sync details</button> },
        ]}/>
      {selected && <section className="grid gap-2 rounded-lg border border-line bg-panel p-4">
        <h3 className="font-semibold">Receipt {selected.receipt_number}</h3>
        <p>{statusLabels[selected.status]}{selected.external_reference && ' · ' + selected.external_reference}</p>
        {(selected.last_error || selected.last_message) && <p className="break-words">{selected.last_error || selected.last_message}</p>}
        <div className="flex flex-wrap gap-2">
          {(selected.status === 'PENDING' || selected.status === 'FAILED') && <>
            <button type="button" className="secondary-button" disabled={busy} onClick={() => void run(async () => {
              updateRecord(await storesReportingApi.retrySage(selected.receipt)); setNotice('Sage sync attempt completed. Check the status.');
            })}>Try Sage sync again</button>
            <button type="button" className="secondary-button" disabled={busy} onClick={() => { setError(''); setMarkOpen(true); }}>Record a manual sync</button>
          </>}
          <button type="button" className="secondary-button" onClick={() => setSelected(null)} disabled={busy}>Close details</button>
        </div>
      </section>}
    </>}
    {markOpen && selected && <Dialog open title="Record a manual sync" onClose={() => { if (!pending.current) setMarkOpen(false); }}>
      <form className="grid gap-3" onSubmit={event => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const reference = String(fields.get('reference') ?? '').trim();
        if (!reference) { setError('Enter the Sage reference.'); return; }
        void run(async () => {
          updateRecord(await storesReportingApi.markSynced(selected.id, reference, String(fields.get('note') ?? '').trim()));
          setMarkOpen(false); setNotice('Receipt marked as synced.');
        });
      }}>
        <label>Sage reference<Input name="reference" required maxLength={255} disabled={busy}/></label>
        <label>Note<Textarea name="note" rows={3} disabled={busy}/></label>
        {error && <p role="alert" className="text-rose-700">{error}</p>}
        <button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Confirm manual sync'}</button>
      </form>
    </Dialog>}
  </div>;
}
