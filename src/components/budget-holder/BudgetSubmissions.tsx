import { useEffect, useState } from 'react';
import { LuUpload, LuFileText, LuPlus, LuX, LuCheck, LuRefreshCw } from 'react-icons/lu';
import {
  budgetSubmissionsApi,
  type BudgetSubmission,
  type BudgetUploadOptions,
  type BudgetUploadRow,
  type SkippedBudgetRow,
} from '../../api/budgets/submissions.ts';
import '../../styles/budget-holder/submissions.css';
import { FinanceAlert } from '../finance/FinanceAlert.tsx';
import { FinanceStatusBadge } from '../finance/FinanceStatusBadge.tsx';
import { ItemBudgetFields } from './ItemBudgetFields.tsx';
import { formatDateTime, formatMoney } from '../../lib/format/index.ts';
import { SearchableSelect } from '../../design-system/ui/index.ts';

const emptyRow = (): BudgetUploadRow => ({ cost_center_code: '', name: '', amount: '' });
const message = (reason: unknown) =>
  reason instanceof Error ? reason.message : 'The budget could not be saved. Please try again.';

export function BudgetSubmissions({
  author = false,
  financeVariant = false,
  onChanged,
}: {
  author?: boolean;
  financeVariant?: boolean;
  onChanged?: () => void;
}) {
  const [items, setItems] = useState<BudgetSubmission[]>([]);
  const [options, setOptions] = useState<BudgetUploadOptions>({
    cost_centers: [],
    financial_years: [],
  });
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [title, setTitle] = useState('');
  const [year, setYear] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [school, setSchool] = useState('');
  const [rows, setRows] = useState<BudgetUploadRow[]>([]);
  const [linePage, setLinePage] = useState(0);
  const linePageSize = 25;
  const linePages = Math.max(1, Math.ceil(rows.length / linePageSize));
  const currentLinePage = Math.min(linePage, linePages - 1);
  const [skipped, setSkipped] = useState<SkippedBudgetRow[]>([]);
  const [acknowledged, setAcknowledged] = useState(false);
  const [notes, setNotes] = useState<Record<number, string>>({});

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    void Promise.all([
      budgetSubmissionsApi.list(controller.signal),
      author ? budgetSubmissionsApi.options(controller.signal) : Promise.resolve(null),
    ])
      .then(([records, choices]) => {
        if (!controller.signal.aborted) {
          setItems(records);
          if (choices) setOptions(choices);
        }
      })
      .catch((reason) => {
        if (!controller.signal.aborted) setError(message(reason));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [revision, author]);

  async function readFile(selected: File | undefined) {
    if (!selected) return;
    setError('');
    setNotice('');
    setRows([]);
    setLinePage(0);
    setSkipped([]);
    setAcknowledged(false);
    setFile(null);
    if (selected.size > 10 * 1024 * 1024) {
      setError('Choose a document smaller than 10 MB.');
      return;
    }
    setBusy(true);
    try {
      const result = await budgetSubmissionsApi.extract(selected, '', school);
      setRows(result.rows);
      setSkipped(result.skipped || []);
      const schoolsInFile = [...new Set(result.rows.map((row) => row.school_code).filter(Boolean))];
      if (!school && schoolsInFile.length === 1) {
        const match = options.schools?.find((entry) => entry.code === schoolsInFile[0]);
        if (match) setSchool(String(match.id));
      }
      setFile(selected);
      if (!title.trim()) setTitle(selected.name.replace(/\.[^.]+$/, '').slice(0, 150));
    } catch (reason) {
      setError(message(reason));
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await budgetSubmissionsApi.submit(title.trim(), year, rows, file, school);
      setOpen(false);
      setRows([]);
      setFile(null);
      setSkipped([]);
      setAcknowledged(false);
      setTitle('');
      setYear('');
      setStep(1);
      setNotice('Budget sent to Finance. CFO approval follows Finance review.');
      setRevision((value) => value + 1);
      onChanged?.();
    } catch (reason) {
      const detail = message(reason);
      setError(detail.includes("Couldn't connect") ? "The server did not confirm the submission. Refresh and check the budget list before trying again to avoid a duplicate." : detail);
    } finally {
      setBusy(false);
    }
  }

  async function decide(item: BudgetSubmission, decision: 'approve' | 'reject') {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const updated = await budgetSubmissionsApi.review(item.id, decision, notes[item.id] || '');
      setNotice(`${updated.title}: ${updated.status}.`);
      setRevision((value) => value + 1);
      onChanged?.();
      if (updated.status === 'Approved')
        window.dispatchEvent(
          new CustomEvent('greenhill:records-changed', {
            detail: { path: '/api/budget-allocations/' },
          }),
        );
    } catch (reason) {
      setError(message(reason));
    } finally {
      setBusy(false);
    }
  }

  async function template() {
    try {
      await budgetSubmissionsApi.template();
    } catch (reason) {
      setError(message(reason));
    }
  }

  const total = rows.reduce((sum, row) => sum + (Number(row.amount.replaceAll(',', '')) || 0), 0);
  const selectedSchool = options.schools?.find((item) => String(item.id) === school);
  const costCenters = selectedSchool
    ? options.cost_centers.filter((center) => center.schools?.includes(selectedSchool.name))
    : options.cost_centers;
  const valid =
    title.trim() &&
    year &&
    rows.length &&
    rows.every(
      (row) =>
        row.cost_center_code && row.name.trim() && Number(row.amount.replaceAll(',', '')) > 0 &&
        (!['item_code', 'category_code', 'school_code', 'unit', 'start_date', 'end_date', 'unit_cost', 'maximum_quantity', 'section_id', 'shared_department'].some((key) => row[key as keyof BudgetUploadRow]) ||
          Boolean(row.item_code && row.category_code && row.school_code && row.unit && row.start_date && row.end_date && row.start_date <= row.end_date && Number(row.unit_cost) > 0 && Number(row.maximum_quantity) > 0)),
    );
  return (
    <section
      className={`budget-submissions ${financeVariant ? 'finance-budget-submissions' : ''}`}
      aria-label={author ? 'Submit a budget' : 'Budget submissions'}
    >
      <header className="budget-submissions-heading">
        <div>
          <h2>{author ? 'Budget submissions' : 'Budgets for review'}</h2>
          <p>
            {author
              ? 'Upload your department budget, check the figures and send it for approval.'
              : 'Review the budget document and allocations. Finance reviews first; the CFO gives final approval.'}
          </p>
        </div>
        <div className="budget-submissions-actions">
          <button
            type="button"
            disabled={loading || busy}
            onClick={() => setRevision((v) => v + 1)}
            aria-label="Refresh budget submissions"
          >
            <LuRefreshCw /> Refresh
          </button>
          {author && (
            <button
              type="button"
              className="primary-button"
              disabled={loading || busy}
              onClick={() => {
                setOpen(!open);
                setError('');
                setNotice('');
              }}
            >
              <LuPlus /> {open ? 'Close form' : 'Add budget'}
            </button>
          )}
        </div>
      </header>
      {error && financeVariant && <FinanceAlert tone="error">{error}</FinanceAlert>}
      {error && !financeVariant && (
        <p role="alert" className="budget-submission-error">
          {error}
        </p>
      )}
      {notice && financeVariant && <FinanceAlert tone="success">{notice}</FinanceAlert>}
      {notice && !financeVariant && (
        <p role="status" className="budget-submission-notice">
          {notice}
        </p>
      )}
      {loading && (financeVariant ? <FinanceAlert tone="info">Loading budget submissions…</FinanceAlert> : <p role="status">Loading budget submissions…</p>)}
      {open && (
        <form
          className="budget-upload-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!valid || busy) return;
            if (step === 1) setStep(2);
            else void submit();
          }}
        >
          <ol className="budget-upload-steps" aria-label="Budget submission steps">
            <li aria-current={step === 1 ? 'step' : undefined}>
              <span>{step > 1 ? <LuCheck /> : '1'}</span>Budget details
            </li>
            <li aria-current={step === 2 ? 'step' : undefined}>
              <span>2</span>Review &amp; send
            </li>
          </ol>
          {step === 1 ? (
            <>
              <div className="budget-upload-fields">
                <label>
                  Budget title
                  <input
                    required
                    maxLength={150}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Annual budget"
                  />
                </label>
                <label>
                  Financial year
                  <SearchableSelect required value={year} onChange={(e) => setYear(e.target.value)}>
                    <option value="">Select year</option>
                    {options.financial_years.map((y) => (
                      <option key={y.id} value={y.id}>
                        {y.name}
                      </option>
                    ))}
                  </SearchableSelect>
                </label>
              </div>
              <div className="budget-upload-drop">
                <LuUpload size={26} />
                <strong>Upload budget</strong>
                <p>
                  Excel, CSV, Word or text PDF · Up to 10 MB
                </p>
                <label>
                  School / campus (optional)
                  <SearchableSelect value={school} disabled={busy} onChange={(event) => { setSchool(event.target.value); setRows([]); setSkipped([]); setAcknowledged(false); setFile(null); }}>
                    <option value="">Department budget</option>
                    {(options.schools || []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </SearchableSelect>
                </label>
                <p>Cost centres and departments are read from your document.</p>
                <label className="budget-upload-file">
                  Choose file
                  <input
                    type="file"
                    accept=".xlsx,.csv,.docx,.pdf"
                    disabled={busy}
                    onChange={(e) => { const selected = e.target.files?.[0]; e.target.value = ''; void readFile(selected); }}
                  />
                </label>
                {(busy || file) && <small>
                  {busy
                    ? 'Reading document…'
                    : file?.name ||
                      'Monthly Excel budgets are supported. Simple tables can use Cost centre code, Budget line and Amount. Amounts are in UGX.'}
                </small>}
                <button type="button" onClick={() => void template()}>
                  Download template
                </button>
                <details>
                  <summary>Upload help</summary>
                  <p>Include the school, department and cost centre for each item. Use the optional Section and Shared department columns where applicable. Leave the school filter clear to upload several schools together.</p>
                  <p>Monthly Excel budgets are supported. Table columns: Cost centre code, Budget line, Amount (UGX). Use .xlsx, .csv, .docx or a PDF with selectable text.</p>
                </details>
              </div>
              {!costCenters.length && (
                <p className="budget-submission-notice">
                  No active cost centres found{selectedSchool ? ' for this school' : ''}. Ask your administrator to add them before submitting.
                </p>
              )}
              <div className="budget-submissions-heading">
                <h3>Budget lines</h3>
                <button
                  type="button"
                  disabled={busy || rows.length >= 2000 || !costCenters.length}
                  onClick={() => setRows((r) => [...r, emptyRow()])}
                >
                  <LuPlus /> Add line
                </button>
              </div>
              {rows.length > 0 && (
                <div className="budget-upload-table">
                  {rows.some((row) => row.source) && <p className="budget-submission-notice">Annual totals imported. Check cost centres, year and amounts before sending.</p>}
                  {rows.some((row) => !row.cost_center_code) && <p className="budget-submission-notice">Assign a cost centre to each section before sending.</p>}
                  {!valid && <p className="budget-submission-notice">Complete the budget details and, if using item limits, provide every item field with a valid date range and positive cost and quantity.</p>}
                  <table>
                    <thead>
                      <tr>
                        <th>Cost centre / department</th>
                        <th>Budget line</th>
                        <th>Amount (UGX)</th>
                        <th>Code (optional)</th>
                        <th>
                          <span className="sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.slice(currentLinePage * linePageSize, (currentLinePage + 1) * linePageSize).map((row, pageIndex) => {
                        const index = currentLinePage * linePageSize + pageIndex;
                        return <tr key={index}>
                          <td>
                            <SearchableSelect
                              required
                              aria-label={`Cost centre for line ${index + 1}`}
                              value={row.cost_center_code}
                              onChange={(e) =>
                                setRows((r) =>
                                  r.map((v, i) =>
                                    i === index ? { ...v, cost_center_code: e.target.value } : v,
                                  ),
                                )
                              }
                            >
                              <option value="">Select cost centre</option>
                              {costCenters.map((c) => (
                                <option key={c.id} value={c.code}>
                                  {c.code} · {c.name} / {c.department__name}
                                </option>
                              ))}
                            </SearchableSelect>
                          </td>
                          <td>
                            <input
                              aria-label={`Budget line ${index + 1}`}
                              required
                              maxLength={150}
                              value={row.name}
                              onChange={(e) =>
                                setRows((r) =>
                                  r.map((v, i) =>
                                    i === index ? { ...v, name: e.target.value } : v,
                                  ),
                                )
                              }
                            />
                            <ItemBudgetFields row={row} index={index} schools={options.schools || []} sections={options.sections} onChange={(value) => setRows((current) => current.map((entry, i) => i === index ? value : entry))} />
                            <label>GL code (optional)<input aria-label={`GL code for line ${index + 1}`} maxLength={50} value={row.gl_code || ''} onChange={(event) => setRows((current) => current.map((entry, i) => i === index ? { ...entry, gl_code: event.target.value } : entry))} /></label>
                          </td>
                          <td>
                            <input
                              aria-label={`Amount for line ${index + 1}`}
                              required
                              type="number"
                              min="0.01"
                              step="0.01"
                              value={row.amount}
                              onChange={(e) =>
                                setRows((r) =>
                                  r.map((v, i) =>
                                    i === index ? { ...v, amount: e.target.value, source: undefined } : v,
                                  ),
                                )
                              }
                            />
                          </td>
                          <td>
                            <input
                              aria-label={`Code for line ${index + 1}`}
                              maxLength={50}
                              value={row.code || ''}
                              onChange={(e) =>
                                setRows((r) =>
                                  r.map((v, i) =>
                                    i === index ? { ...v, code: e.target.value } : v,
                                  ),
                                )
                              }
                            />
                          </td>
                          <td>
                            <button
                              type="button"
                              aria-label={`Remove line ${index + 1}`}
                              onClick={() => setRows((r) => r.filter((_, i) => i !== index))}
                            >
                              <LuX />
                            </button>
                          </td>
                        </tr>;
                      })}
                    </tbody>
                  </table>
                  {linePages > 1 && <nav aria-label="Budget line pages" className="budget-submissions-actions">
                    <button type="button" disabled={currentLinePage === 0} onClick={() => setLinePage(currentLinePage - 1)}>Previous</button>
                    <span>Page {currentLinePage + 1} of {linePages} ? {rows.length} budget lines</span>
                    <button type="button" disabled={currentLinePage >= linePages - 1} onClick={() => setLinePage(currentLinePage + 1)}>Next</button>
                  </nav>}
                </div>
              )}
            </>
          ) : (
            <>
              <h3>{title}</h3>
              {selectedSchool && <p>School / campus: {selectedSchool.name}</p>}
              <p>
                {options.financial_years.find((y) => String(y.id) === year)?.name} ·{' '}
                {file?.name || 'Manual entry'}
              </p>
              <BudgetRows rows={rows} />
              <p className="budget-submission-notice">
                Finance → Chief Financial Officer → Approved allocations. These amounts become
                available only after final approval.
              </p>
            </>
          )}
          {skipped.length > 0 && (
            <div role="alert" className="budget-submission-error budget-excluded-notice">
              <strong>{skipped.length} budget lines excluded because their cost centres could not be found.</strong>
              <p>Excluded amount: {formatMoney(skipped.reduce((sum, row) => sum + Number(row.amount), 0))}. These amounts are not included in the budget total or approval.</p>
              <ul>{Array.from(new Set(skipped.map((row) => `${row.department} / ${row.cost_center}`))).map((name) => <li key={name}>{name}</li>)}</ul>
              {step === 2 && <label className="budget-excluded-acknowledgement"><input type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} /> <span>I understand these lines are excluded from this submission.</span></label>}
            </div>
          )}
          <footer>
            <strong>Total: {formatMoney(total)}</strong>
            <div className="budget-submissions-actions">
              {step === 2 && (
                <button type="button" disabled={busy} onClick={() => setStep(1)}>
                  Back
                </button>
              )}
              <button type="button" disabled={busy} onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="primary-button" disabled={busy || !valid || (step === 2 && skipped.length > 0 && !acknowledged)}>
                {busy ? 'Please wait…' : step === 1 ? 'Review budget' : 'Send for approval'}
              </button>
            </div>
          </footer>
        </form>
      )}
      <div className="budget-submission-list">
        {items.map((item) => (
          <details key={item.id} className="budget-submission-item">
            <summary>
              <LuFileText />
              <span>
                <strong>{item.title}</strong>
                {item.school_name && <small>School / campus: {item.school_name}</small>}
                <small>
                  {item.financial_year_name} · Added by {item.submitted_by}
                </small>
              </span>
              <span className="budget-submission-summary">
                <strong>{formatMoney(item.total)}</strong>
                {financeVariant ? <FinanceStatusBadge status={item.status}/> : <small>{item.status}</small>}
              </span>
            </summary>
            <div className="budget-submission-body">
              <BudgetRows rows={item.rows} />
              {item.has_document && (
                <button
                  type="button"
                  onClick={() =>
                    void budgetSubmissionsApi
                      .download(item)
                      .catch((reason) => setError(message(reason)))
                  }
                >
                  Download original document
                </button>
              )}
              {item.decisions.length > 0 && (
                <ol className="budget-decision-history">
                  {item.decisions.map((d, i) => (
                    <li key={i}>
                      <strong>
                        {d.name}: {d.decision}
                      </strong>
                      <small>
                        {d.stage.replace('Pending ', '')} · {formatDateTime(d.at)}
                      </small>
                      {d.note && <p>{d.note}</p>}
                    </li>
                  ))}
                </ol>
              )}
              {item.can_decide && (
                <div className="budget-decision-form">
                  <label>
                    Review note
                    <textarea
                      value={notes[item.id] || ''}
                      onChange={(e) => setNotes((v) => ({ ...v, [item.id]: e.target.value }))}
                      placeholder="A reason is required if you reject this budget."
                    />
                  </label>
                  <div className="budget-submissions-actions">
                    <button
                      type="button"
                      disabled={busy || !notes[item.id]?.trim()}
                      onClick={() => void decide(item, 'reject')}
                    >
                      Reject budget
                    </button>
                    <button
                      type="button"
                      className="primary-button"
                      disabled={busy}
                      onClick={() => void decide(item, 'approve')}
                    >
                      {item.status === 'Pending Finance'
                        ? 'Approve & send to CFO'
                        : 'Approve budget'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </details>
        ))}
      </div>
      {!loading && !items.length && !error && (financeVariant
        ? <FinanceAlert tone="info">No budget submissions to review.</FinanceAlert>
        : <p className="budget-submissions-empty">{author ? 'No budgets submitted yet. Add a budget to get started.' : 'No budget submissions to review.'}</p>)}
    </section>
  );
}

export function BudgetRows({ rows }: { rows: BudgetUploadRow[] }) {
  const [page, setPage] = useState(0);
  const pageSize = 25;
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const currentPage = Math.min(page, pageCount - 1);
  return (
    <div className="budget-upload-table">
      <table>
        <thead>
          <tr>
            <th>Department / cost centre</th>
            <th>Budget line</th>
            <th>Amount (UGX)</th>
          </tr>
        </thead>
        <tbody>
          {rows.slice(currentPage * pageSize, (currentPage + 1) * pageSize).map((row, i) => (
            <tr key={currentPage * pageSize + i}>
              <td>
                {row.department && <small>{row.department}</small>}
                {row.cost_center_code}
              </td>
              <td>
                {row.name}
                <small>{row.code}</small>
                {row.item_code && <details>
                  <summary>Item budget</summary>
                  <dl>
                    <div><dt>Item</dt><dd>{row.item_code}</dd></div>
                    <div><dt>School</dt><dd>{row.school_code}</dd></div>
                    {row.section_id && <div><dt>Section</dt><dd>{row.section_name || row.section_id}</dd></div>}
                    {row.shared_department && <div><dt>Scope</dt><dd>Shared department</dd></div>}
                    <div><dt>Category</dt><dd>{row.category_code}</dd></div>
                    <div><dt>Period</dt><dd>{row.start_date} – {row.end_date}</dd></div>
                    <div><dt>Unit cost</dt><dd>{formatMoney(row.unit_cost || '0')}</dd></div>
                    <div><dt>Quantity limit</dt><dd>{row.maximum_quantity} {row.unit}</dd></div>
                  </dl>
                </details>}
                {row.source && <details>
                  <summary>Monthly amounts</summary>
                  <small>{row.source.sheet}, row {row.source.row}</small>
                  <dl>{Object.entries(row.source.monthly_amounts).map(([period, amount]) => <div key={period}><dt>{new Date(`${period}T00:00:00`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}</dt><dd>{formatMoney(amount)}</dd></div>)}</dl>
                </details>}
              </td>
              <td>{formatMoney(row.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {pageCount > 1 && <nav aria-label="Review budget line pages" className="budget-submissions-actions">
        <button type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Previous</button>
        <span>Page {currentPage + 1} of {pageCount} - {rows.length} budget lines</span>
        <button type="button" disabled={currentPage >= pageCount - 1} onClick={() => setPage(currentPage + 1)}>Next</button>
      </nav>}
    </div>
  );
}
