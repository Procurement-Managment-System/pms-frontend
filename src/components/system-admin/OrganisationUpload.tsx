import { useEffect, useRef, useState } from 'react';
import { LuDownload, LuTrash2, LuUpload } from 'react-icons/lu';
import { request } from '../../api/client.ts';

type Kind = 'departments' | 'cost-centres';
interface Options {
  schools: { id: number; name: string }[];
  departments: { id: number; name: string; campus: string; school_ids: number[] }[];
  owners: { id: number; username: string; name: string }[];
}
interface Row {
  department: string;
  cost_centre: string;
  owner: string;
  head: string;
  description: string;
  school: string;
  skip_reason: string;
}
const endpoint = '/api/configuration/organisation-import/';
const field =
  'mt-1.5 w-full min-w-0 rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-content disabled:opacity-50';

export function OrganisationUpload({ onSubmitted }: { onSubmitted: () => void }) {
  const [options, setOptions] = useState<Options>({ schools: [], departments: [], owners: [] });
  const [kind, setKind] = useState<Kind>('departments');
  const [schoolId, setSchoolId] = useState('');
  const [department, setDepartment] = useState('');
  const [owner, setOwner] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const pending = useRef(false);
  const school = options.schools.find((item) => String(item.id) === schoolId);
  const departments = options.departments.filter(
    (item) =>
      school &&
      (item.school_ids.length ? item.school_ids.includes(school.id) : item.campus === school.name),
  );
  const ready = rows.filter((row) => !row.skip_reason).length;
  useEffect(() => {
    const controller = new AbortController();
    request<Options>(`${endpoint}preview/`, { signal: controller.signal })
      .then(setOptions)
      .catch(() => {
        if (!controller.signal.aborted)
          setError('Could not load schools and Budget Holders. Reopen this page to try again.');
      });
    return () => controller.abort();
  }, []);
  function reset() {
    setRows([]);
    setError('');
    setNotice('');
  }
  async function read(file: File) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    reset();
    try {
      const body = new FormData();
      body.set('file', file);
      body.set('kind', kind);
      body.set('school', schoolId);
      body.set('department', department);
      body.set('owner', owner);
      const preview = await request<{ rows: Row[] }>(`${endpoint}preview/`, {
        method: 'POST',
        body,
      });
      setRows(preview.rows);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not read this document.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  async function submit() {
    if (pending.current || !ready) return;
    pending.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await request<{ sent: number; skipped: number }>(`${endpoint}submit/`, {
        method: 'POST',
        body: JSON.stringify({ kind, school: Number(schoolId), rows }),
      });
      setRows([]);
      setNotice(
        `${result.sent} sent for approval. ${result.skipped} existing or repeated rows skipped.`,
      );
      onSubmitted();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : 'Could not send these rows. Please try again.',
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  function example() {
    const csv =
      kind === 'departments'
        ? 'Department,Department Head,Description\r\n'
        : 'Cost centre,Department,Budget Holder\r\n';
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${kind}-upload-template.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }
  return (
    <details open className="min-w-0 rounded-xl border border-line bg-panel p-4 sm:p-5">
      <summary className="cursor-pointer text-sm font-semibold text-content">
        <LuUpload className="mr-2 inline text-accent" aria-hidden="true" />
        Upload departments &amp; cost centres
      </summary>
      <p className="mt-3 text-sm text-muted">
        Add many records from one document. Review the rows before sending them for approval.
        Existing records are kept.
      </p>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-500">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mt-3 text-sm text-emerald-600 dark:text-emerald-400">
          {notice}
        </p>
      )}
      <fieldset
        disabled={busy}
        className="mt-4 grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <label className="min-w-0 text-sm text-content">
          Upload type
          <select
            className={field}
            value={kind}
            onChange={(event) => {
              setKind(event.target.value as Kind);
              reset();
            }}
          >
            <option value="departments">Departments</option>
            <option value="cost-centres">Cost centres</option>
          </select>
        </label>
        <label className="min-w-0 text-sm text-content">
          School
          <select
            className={field}
            value={schoolId}
            onChange={(event) => {
              setSchoolId(event.target.value);
              setDepartment('');
              reset();
            }}
          >
            <option value="">Select school</option>
            {options.schools.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        {kind === 'cost-centres' && (
          <>
            <label className="min-w-0 text-sm text-content">
              Default department (optional)
              <select
                className={field}
                value={department}
                onChange={(event) => {
                  setDepartment(event.target.value);
                  reset();
                }}
              >
                <option value="">Use Department column</option>
                {departments.map((item) => (
                  <option key={item.id} value={item.name}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="min-w-0 text-sm text-content">
              Default Budget Holder (optional)
              <select
                className={field}
                value={owner}
                onChange={(event) => {
                  setOwner(event.target.value);
                  reset();
                }}
              >
                <option value="">Use Budget Holder column</option>
                {options.owners.map((item) => (
                  <option key={item.id} value={item.username}>
                    {item.name} ({item.username})
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        <div className="col-span-full flex flex-col gap-3 sm:flex-row sm:items-center">
          <button type="button" className="sa-button" onClick={example}>
            <LuDownload />
            Download template
          </button>
          <label className={`sa-button ${!schoolId ? 'opacity-50' : 'cursor-pointer'}`}>
            <LuUpload />
            {busy ? 'Please wait…' : 'Choose document'}
            <input
              className="sr-only"
              type="file"
              accept=".xlsx,.csv,.docx,.pdf"
              disabled={!schoolId}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) void read(file);
              }}
            />
          </label>
          <small className="text-muted">
            Excel, CSV, Word table or selectable-text PDF · Maximum 10 MB / 500 rows
          </small>
        </div>
      </fieldset>
      <p className="mt-3 text-xs leading-5 text-muted">
        {kind === 'departments'
          ? 'Required column: Department. Optional: Department Head (username), Description. The school’s head approves new departments.'
          : 'Required column: Cost centre. Include Department and Budget Holder (username), or select defaults above. Departments must be approved first. Each Budget Holder approves their cost centres.'}{' '}
        Codes are assigned automatically. Budget amounts are uploaded separately by the Budget
        Holder.
      </p>
      {rows.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 text-sm font-semibold text-content">
            Review {rows.length} rows · {ready} new
          </p>
          <div className="max-h-80 overflow-auto rounded-lg border border-line">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-surface text-content">
                <tr>
                  <th className="p-3">Name</th>
                  <th className="p-3">Department / reviewer</th>
                  <th className="p-3">Result</th>
                  <th className="p-3">Remove</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={index} className="border-t border-line">
                    <td className="p-3 text-content">
                      {kind === 'departments' ? row.department : row.cost_centre}
                    </td>
                    <td className="p-3 text-muted">
                      {kind === 'departments'
                        ? row.head || 'School head reviews'
                        : `${row.department} / ${row.owner}`}
                    </td>
                    <td className="p-3 text-muted">{row.skip_reason || 'Ready for approval'}</td>
                    <td className="p-3">
                      <button
                        type="button"
                        disabled={busy}
                        className="inline-flex items-center gap-1 font-semibold text-red-500"
                        onClick={() =>
                          setRows((current) => {
                            const seen = new Set<string>();
                            return current
                              .filter((_, i) => i !== index)
                              .map((entry) => {
                                const key =
                                  `${entry.department}/${entry.cost_centre}`.toLowerCase();
                                const duplicate = seen.has(key);
                                seen.add(key);
                                return entry.skip_reason === 'Repeated in this document'
                                  ? { ...entry, skip_reason: duplicate ? entry.skip_reason : '' }
                                  : entry;
                              });
                          })
                        }
                        aria-label={`Remove ${row.cost_centre || row.department} from upload`}
                      >
                        <LuTrash2 />
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            type="button"
            className="primary-button mt-4"
            disabled={busy || !ready}
            onClick={() => void submit()}
          >
            {busy ? 'Sending…' : `Send ${ready} for approval`}
          </button>
        </div>
      )}
    </details>
  );
}
