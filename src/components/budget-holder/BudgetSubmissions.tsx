import { useEffect, useState } from 'react';
import { LuUpload, LuFileText, LuPlus, LuX, LuCheck, LuRefreshCw } from 'react-icons/lu';
import {
  budgetSubmissionsApi,
  type BudgetSubmission,
  type BudgetUploadOptions,
  type BudgetUploadRow,
} from '../../api/budgets/submissions.ts';
import '../../styles/budget-holder/submissions.css';
import { FinanceAlert } from '../finance/FinanceAlert.tsx';
import { FinanceStatusBadge } from '../finance/FinanceStatusBadge.tsx';

const emptyRow = (): BudgetUploadRow => ({ cost_center_code: '', name: '', amount: '' });
const money = (amount: string | number) =>
  `UGX ${Number(amount).toLocaleString('en-UG', { maximumFractionDigits: 2 })}`;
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
  const [rows, setRows] = useState<BudgetUploadRow[]>([]);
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
    setFile(null);
    if (selected.size > 10 * 1024 * 1024) {
      setError('Choose a document smaller than 10 MB.');
      return;
    }
    setBusy(true);
    try {
      const result = await budgetSubmissionsApi.extract(selected);
      setRows(result.rows);
      setFile(selected);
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
      await budgetSubmissionsApi.submit(title.trim(), year, rows, file);
      setOpen(false);
      setRows([]);
      setFile(null);
      setTitle('');
      setYear('');
      setStep(1);
      setNotice('Budget sent to Finance. CFO approval follows Finance review.');
      setRevision((value) => value + 1);
      onChanged?.();
    } catch (reason) {
      setError(message(reason));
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

  function template() {
    const csv = 'Cost centre code,Budget line,Amount,Code,GL code\r\n';
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'budget-upload-template.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  const total = rows.reduce((sum, row) => sum + (Number(row.amount.replaceAll(',', '')) || 0), 0);
  const valid =
    title.trim() &&
    year &&
    rows.length &&
    rows.every(
      (row) =>
        row.cost_center_code && row.name.trim() && Number(row.amount.replaceAll(',', '')) > 0,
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
                    placeholder="e.g. Department annual budget"
                  />
                </label>
                <label>
                  Financial year
                  <select required value={year} onChange={(e) => setYear(e.target.value)}>
                    <option value="">Select financial year</option>
                    {options.financial_years.map((y) => (
                      <option key={y.id} value={y.id}>
                        {y.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="budget-upload-drop">
                <LuUpload size={26} />
                <strong>Upload your budget document</strong>
                <p>
                  Excel (.xlsx), CSV, Word (.docx) or a PDF with selectable text. Maximum 10 MB.
                </p>
                <label className="budget-upload-file">
                  Choose document
                  <input
                    type="file"
                    accept=".xlsx,.csv,.docx,.pdf"
                    disabled={busy}
                    onChange={(e) => void readFile(e.target.files?.[0])}
                  />
                </label>
                <small>
                  {busy
                    ? 'Reading document…'
                    : file?.name ||
                      'Use columns: Cost centre code, Budget line, Amount. Amounts are in UGX.'}
                </small>
                <button type="button" onClick={template}>
                  Download column template
                </button>
              </div>
              {!options.cost_centers.length && (
                <p className="budget-submission-notice">
                  No active cost centres are assigned to your account. Ask your administrator to
                  assign them before adding a budget.
                </p>
              )}
              <div className="budget-submissions-heading">
                <h3>Budget lines</h3>
                <button
                  type="button"
                  disabled={busy || rows.length >= 2000 || !options.cost_centers.length}
                  onClick={() => setRows((r) => [...r, emptyRow()])}
                >
                  <LuPlus /> Add line manually
                </button>
              </div>
              {rows.length > 0 && (
                <div className="budget-upload-table">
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
                      {rows.map((row, index) => (
                        <tr key={index}>
                          <td>
                            <select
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
                              {options.cost_centers.map((c) => (
                                <option key={c.id} value={c.code}>
                                  {c.code} · {c.name} / {c.department__name}
                                </option>
                              ))}
                            </select>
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
                                    i === index ? { ...v, amount: e.target.value } : v,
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
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          ) : (
            <>
              <h3>{title}</h3>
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
          <footer>
            <strong>Total: {money(total)}</strong>
            <div className="budget-submissions-actions">
              {step === 2 && (
                <button type="button" disabled={busy} onClick={() => setStep(1)}>
                  Back
                </button>
              )}
              <button type="button" disabled={busy} onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="primary-button" disabled={busy || !valid}>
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
                <small>
                  {item.financial_year_name} · Added by {item.submitted_by}
                </small>
              </span>
              <span className="budget-submission-summary">
                <strong>{money(item.total)}</strong>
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
                        {d.stage.replace('Pending ', '')} · {new Date(d.at).toLocaleString()}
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

function BudgetRows({ rows }: { rows: BudgetUploadRow[] }) {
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
          {rows.map((row, i) => (
            <tr key={i}>
              <td>
                {row.department && <small>{row.department}</small>}
                {row.cost_center_code}
              </td>
              <td>
                {row.name}
                <small>{row.code}</small>
              </td>
              <td>{money(row.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
