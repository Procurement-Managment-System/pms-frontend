import { useState } from 'react';
import { request } from '../../api/client.ts';

type ImportRow = { school: string; department: string; cost_center: string; department_exists: boolean; cost_center_exists: boolean; skip_reason?: string };

export function OrganisationImport() {
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function send(action: 'preview' | 'import', selected: File) {
    setBusy(true); setError(''); setNotice('');
    try {
      const body = new FormData();
      body.set('file', selected); body.set('action', action);
      if (action === 'preview') {
        const result = await request<{ rows: ImportRow[] }>('/api/organisation-import/', { method: 'POST', body });
        setRows(result.rows); setFile(selected);
      } else {
        const result = await request<{ departments_created: number; cost_centers_created: number; skipped: ImportRow[] }>('/api/organisation-import/', { method: 'POST', body });
        setRows([]); setFile(null);
        setNotice(`Imported ${result.departments_created} departments and ${result.cost_centers_created} cost centres.${result.skipped.length ? ` Skipped ${result.skipped.length} rows: ${result.skipped.map((row) => `${row.department} (${row.skip_reason})`).join('; ')}.` : ''} Refresh to see the records.`);
        for (const path of ['/api/departments/', '/api/cost-centers/']) {
          window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path } }));
        }
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not import organisations.');
    } finally { setBusy(false); }
  }

  return <section className="mb-4 rounded-lg border border-line bg-panel p-4" aria-label="Import departments and cost centres">
    <h2>Import departments and cost centres</h2>
    <p>Upload an Excel or CSV table with School, Department and Cost centre columns. Existing records are retained; new records need owners assigned afterwards.</p>
    <label>Choose file <input type="file" accept=".xlsx,.csv" disabled={busy} onChange={(event) => { const selected = event.target.files?.[0]; event.target.value = ''; setRows([]); setFile(null); if (selected) void send('preview', selected); }} /></label>
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    {rows.length > 0 && <><p>{rows.length} school and cost centre assignments to review.</p><div className="max-h-80 overflow-auto"><table className="w-full text-left"><thead><tr><th>School</th><th>Department</th><th>Cost centre</th><th>Result</th></tr></thead><tbody>{rows.map((row) => <tr key={`${row.school}|${row.department}|${row.cost_center}`}><td>{row.school}</td><td>{row.department}{row.department_exists ? ' (existing)' : ' (new)'}</td><td>{row.cost_center}</td><td>{row.skip_reason ? `Skipped: ${row.skip_reason}` : row.cost_center_exists ? 'Existing' : 'New'}</td></tr>)}</tbody></table></div><button type="button" disabled={busy || !file} onClick={() => { if (file) void send('import', file); }}>Import reviewed records</button></>}
  </section>;
}
