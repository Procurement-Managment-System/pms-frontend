import { useEffect, useRef, useState } from 'react';
import {
  LuCheck,
  LuDownload,
  LuFileText,
  LuRefreshCw,
  LuShieldCheck,
  LuTrash2,
  LuTriangleAlert,
  LuUpload,
} from 'react-icons/lu';
import { request } from '../../api/client.ts';
import '../../styles/organisation-upload.css';
import { SearchableSelect } from '../../design-system/ui/index.ts';

type Kind = 'departments' | 'cost-centres';
interface Options {
  schools: { id: number; name: string }[];
  departments: { id: number; name: string; campus: string; school_ids: number[] }[];
  owners: { id: number; username: string; name: string; school_ids: number[] }[];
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
const submissionBatchSize = 5;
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
  const [optionsError, setOptionsError] = useState('');
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsRevision, setOptionsRevision] = useState(0);
  const [filename, setFilename] = useState('');
  const pending = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const school = options.schools.find((item) => String(item.id) === schoolId);
  const departments = options.departments.filter(
    (item) =>
      school &&
      (item.school_ids.length ? item.school_ids.includes(school.id) : item.campus === school.name),
  );
  const ready = rows.filter((row) => !row.skip_reason).length;
  useEffect(() => {
    const matches = options.owners.filter((item) => item.school_ids?.includes(Number(schoolId)));
    setOwner(matches.length === 1 ? matches[0].username : '');
  }, [schoolId, options.owners]);
  useEffect(() => {
    const controller = new AbortController();
    setOptionsLoading(true);
    setOptionsError('');
    request<Options>(`${endpoint}preview/`, { signal: controller.signal })
      .then((value) => {
        if (!controller.signal.aborted) setOptions(value);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setOptionsError(
            reason instanceof Error ? reason.message : 'Could not load schools. Please try again.',
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setOptionsLoading(false);
      });
    return () => controller.abort();
  }, [optionsRevision]);
  function reset() {
    setRows([]);
    setFilename('');
    setError('');
    setNotice('');
  }
  async function read(file: File) {
    if (pending.current || !schoolId || optionsLoading || optionsError) return;
    pending.current = true;
    setBusy(true);
    reset();
    setFilename(file.name);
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
    const queue = rows.filter((row) => !row.skip_reason);
    const skipped = rows.filter((row) => row.skip_reason);
    let sent = 0;
    let completed = 0;
    try {
      while (completed < queue.length) {
        const batch = queue.slice(completed, completed + submissionBatchSize);
        const result = await request<{ sent: number; skipped: number; skipped_rows: Row[] }>(`${endpoint}submit/`, {
          method: 'POST',
          body: JSON.stringify({ kind, school: Number(schoolId), rows: batch }),
        });
        sent += result.sent;
        completed += batch.length;
        skipped.push(...result.skipped_rows);
        setRows([...skipped, ...queue.slice(completed)]);
        setNotice(`Processed ${completed} of ${queue.length} rows; ${sent} sent for approval.`);
      }
      if (!skipped.length) setFilename('');
      setNotice(`${sent} sent for approval. ${skipped.length} rows skipped; review the results below.`);
    } catch (reason) {
      const detail = reason instanceof Error ? reason.message : 'Could not send this row.';
      setError(`${detail} ${sent} rows were confirmed sent. The current batch may have been sent; retrying checks for existing proposals.`);
    } finally {
      if (sent) onSubmitted();
      pending.current = false;
      setBusy(false);
    }
  }
  function example() {
    const csv =
      kind === 'departments'
        ? 'Department,Department Head,Description\r\n'
        : 'Cost centre,Department\r\n';
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${kind}-upload-template.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }
  return (
    <section
      className="org-upload rounded-xl border border-line bg-panel"
      aria-labelledby="organisation-upload-title"
    >
      <header className="org-upload__header border-b border-line">
        <div className="org-upload__heading">
          <span className="org-upload__icon bg-accent/10 text-accent">
            <LuUpload size={21} aria-hidden="true" />
          </span>
          <div>
            <h2 id="organisation-upload-title" className="text-content">
              Upload departments &amp; cost centres
            </h2>
            <p className="text-muted">
              Add several records from one document, then review and send for approval.
            </p>
          </div>
        </div>
        <button type="button" className="sa-button org-upload__template" onClick={example}>
          <LuDownload />
          Download template
        </button>
      </header>
      <div className="org-upload__content">
        {optionsError && (
          <div
            role="alert"
            className="org-upload__alert border border-red-500/20 bg-red-500/5 text-red-500"
          >
            <LuTriangleAlert size={18} aria-hidden="true" />
            <span>{optionsError}</span>
            <button
              type="button"
              className="sa-button"
              onClick={() => setOptionsRevision((value) => value + 1)}
              disabled={optionsLoading}
            >
              <LuRefreshCw />
              Try again
            </button>
          </div>
        )}
        {error && (
          <div
            role="alert"
            className="org-upload__alert border border-red-500/20 bg-red-500/5 text-red-500"
          >
            <LuTriangleAlert size={18} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
        {notice && (
          <p role="status" className="mt-3 text-sm text-emerald-600 dark:text-emerald-400">
            {notice}
          </p>
        )}
        <div className="org-upload__layout">
          <div className="org-upload__main">
            <fieldset
              disabled={busy || optionsLoading || Boolean(optionsError)}
              className="org-upload__fields"
            >
              <label className="min-w-0 text-sm text-content">
                Upload type
                <SearchableSelect
                  className={field}
                  value={kind}
                  onChange={(event) => {
                    setKind(event.target.value as Kind);
                    reset();
                  }}
                >
                  <option value="departments">Departments</option>
                  <option value="cost-centres">Cost centres</option>
                </SearchableSelect>
              </label>
              <label className="min-w-0 text-sm text-content">
                School
                <SearchableSelect
                  className={field}
                  value={schoolId}
                  onChange={(event) => {
                    setSchoolId(event.target.value);
                    setDepartment('');
                    reset();
                  }}
                >
                  <option value="">{optionsLoading ? 'Loading schools…' : 'Select school'}</option>
                  {options.schools.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </SearchableSelect>
              </label>
              {kind === 'cost-centres' && (
                <>
                  <label className="min-w-0 text-sm text-content">
                    Department for all rows (optional)
                    <SearchableSelect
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
                    </SearchableSelect>
                  </label>
                  <label className="org-upload__prefilled min-w-0 text-sm text-content">
                    Budget Holder for approval <span className="text-muted">(prefilled when assigned)</span>
                    <SearchableSelect
                      className={field}
                      value={owner}
                      onChange={(event) => {
                        setOwner(event.target.value);
                        reset();
                      }}
                    >
                      <option value="">Select Budget Holder</option>
                      {options.owners.map((item) => (
                        <option key={item.id} value={item.username}>
                          {item.name} ({item.username})
                        </option>
                      ))}
                    </SearchableSelect>
                  </label>
                </>
              )}
            </fieldset>
            <label
              className={`org-upload__dropzone border-2 border-dashed border-line bg-surface ${!schoolId || busy || optionsLoading || optionsError ? 'is-disabled' : ''}`}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                const file = event.dataTransfer.files[0];
                if (file && schoolId && !busy) void read(file);
              }}
            >
              <span className="org-upload__file-icon bg-panel text-accent">
                <LuFileText size={26} aria-hidden="true" />
              </span>
              <strong className="text-content">
                {busy ? 'Please wait…' : filename || 'Choose a document'}
              </strong>
              <span className="text-muted">
                {schoolId
                  ? 'Click to browse or drop your file here'
                  : 'Select a school above to begin'}
              </span>
              <input
                ref={fileInput}
                className="sr-only"
                type="file"
                aria-label="Choose departments or cost centres document"
                accept=".xlsx,.csv,.docx,.pdf"
                disabled={!schoolId || busy || optionsLoading || Boolean(optionsError)}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (file) void read(file);
                }}
              />
              <span className="org-upload__formats text-muted">
                <span>Excel</span>
                <span>CSV</span>
                <span>Word</span>
                <span>Text-based PDF</span>
              </span>
              <small className="text-muted">Up to 10 MB · 500 rows</small>
            </label>
            {filename && (
              <div className="org-upload__file-actions">
                <button type="button" disabled={busy} onClick={() => fileInput.current?.click()}>
                  Replace document
                </button>
                <button type="button" disabled={busy} onClick={reset}>
                  <LuTrash2 aria-hidden="true" /> Remove document
                </button>
              </div>
            )}
            <div className="org-upload__assurances text-muted">
              <span>
                <LuCheck aria-hidden="true" />
                Automatic codes
              </span>
              <span>
                <LuCheck aria-hidden="true" />
                Existing records kept
              </span>
            </div>
          </div>
          <aside
            className="org-upload__guide rounded-xl border border-line bg-surface"
            aria-label="Document guide"
          >
            <h3 className="text-content">Document guide</h3>
            <p className="text-muted">
              {kind === 'departments' ? 'Include this column' : 'Include these columns'}
            </p>
            <div className="org-upload__columns text-content">
              <span className="border border-line bg-panel">
                {kind === 'departments' ? 'Department' : 'Cost centre'}
              </span>
              {kind === 'cost-centres' && (
                <>
                  <span className="border border-line bg-panel">Department</span>

                </>
              )}
            </div>
            <p className="org-upload__hint text-muted">
              {kind === 'departments'
                ? 'Optional: Department Head (username) and Description.'
                : 'Leave department blank to use the department in each row; selecting one applies it to every row. The Budget Holder for the school is preselected when their assignment is unambiguous.'}
            </p>
            <div className="org-upload__approval border-t border-line">
              <LuShieldCheck size={19} className="text-accent" aria-hidden="true" />
              <div>
                <strong className="text-content">
                  {kind === 'departments' ? 'School head approval' : 'Budget Holder approval'}
                </strong>
                <p className="text-muted">
                  {kind === 'departments'
                    ? 'New departments go to the school’s designated head.'
                    : 'Approve departments before uploading their cost centres.'}
                </p>
              </div>
            </div>
            <small className="text-muted">
              Budget amounts are uploaded separately by the Budget Holder.
            </small>
          </aside>
        </div>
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
      </div>
    </section>
  );
}
