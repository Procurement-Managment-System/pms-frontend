import { useEffect, useState, type FormEvent } from 'react';
import { LuMessageSquare, LuRefreshCw, LuX } from 'react-icons/lu';
import { solicitationsApi, type SolicitationClarificationRecord } from '../../api/procurement/solicitations.ts';
import { Checkbox, Textarea } from '../../design-system/ui/index.ts';
import { formatDateTime } from '../../lib/format/index.ts';

/** Supplier questions on one RFQ or tender, and the officer's published answers. */
export function RfqClarificationsPanel({ solicitationId, reference, onClose }: { solicitationId: number; reference: string; onClose: () => void }) {
  const [items, setItems] = useState<SolicitationClarificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [shared, setShared] = useState<Record<number, boolean>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [fieldError, setFieldError] = useState<{ id: number; message: string } | null>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    void solicitationsApi.clarifications(solicitationId, controller.signal)
      .then((records) => { if (!controller.signal.aborted) setItems([...records].sort((a, b) => Number(Boolean(a.answered_at)) - Number(Boolean(b.answered_at)) || a.asked_at.localeCompare(b.asked_at))); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Supplier questions could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [solicitationId, reloadKey]);

  async function answer(event: FormEvent<HTMLFormElement>, item: SolicitationClarificationRecord) {
    event.preventDefault();
    const text = (answers[item.id] ?? '').trim();
    if (!text) { setFieldError({ id: item.id, message: 'Write an answer before publishing it.' }); return; }
    setFieldError(null); setSavingId(item.id); setError(''); setNotice('');
    try {
      const saved = await solicitationsApi.respondToClarification(solicitationId, item.id, text, Boolean(shared[item.id]));
      setItems((current) => current.map((record) => record.id === saved.id ? saved : record));
      setNotice(saved.shared_with_all_invitees ? 'Answer published to every invited supplier.' : 'Answer sent to the supplier who asked.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The answer could not be published.');
    } finally {
      setSavingId(null);
    }
  }

  const unanswered = items.filter((item) => !item.answered_at).length;

  return <article className="space-y-3 rounded-xl border border-line bg-panel p-4" aria-label={`Supplier questions for ${reference}`}>
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3"><span className="rounded-lg bg-accent/10 p-2 text-accent"><LuMessageSquare size={18} aria-hidden="true"/></span><div><h3 className="m-0 text-base font-bold">Supplier questions · {reference}</h3><p className="mb-0 mt-1 text-xs text-muted">{loading ? 'Loading…' : `${items.length} question${items.length === 1 ? '' : 's'} · ${unanswered} awaiting an answer`}. Suppliers are not named, to keep the competition fair.</p></div></div>
      <div className="flex gap-2">
        <button type="button" onClick={() => setReloadKey((value) => value + 1)} disabled={loading} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-semibold hover:bg-surface disabled:opacity-60"><LuRefreshCw size={13} aria-hidden="true"/>Refresh</button>
        <button type="button" onClick={onClose} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-semibold hover:bg-surface"><LuX size={13} aria-hidden="true"/>Close questions</button>
      </div>
    </header>
    {error && <p role="alert" className="m-0 rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">{error}</p>}
    {notice && <p role="status" className="m-0 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">{notice}</p>}
    {!loading && items.length === 0 && !error && <p className="m-0 rounded-lg bg-surface p-4 text-sm text-muted">No supplier has asked a question about this document.</p>}
    <ol className="m-0 grid list-none gap-3 p-0">{items.map((item, index) => <li key={item.id} className="rounded-lg border border-line bg-surface p-3">
      <p className="m-0 text-[10px] font-semibold uppercase tracking-wide text-muted">Question {index + 1} · asked {formatDateTime(item.asked_at)}</p>
      <p className="mb-0 mt-1 whitespace-pre-wrap text-sm text-content">{item.question}</p>
      {item.answered_at ? <div className="mt-3 border-l-2 border-accent pl-3">
        <p className="m-0 text-[10px] font-semibold uppercase tracking-wide text-muted">Answered {formatDateTime(item.answered_at)} · {item.shared_with_all_invitees ? 'shared with all invited suppliers' : 'sent to this supplier only'}</p>
        <p className="mb-0 mt-1 whitespace-pre-wrap text-sm">{item.answer}</p>
      </div> : <form className="mt-3 space-y-2" onSubmit={(event) => void answer(event, item)} noValidate>
        <label className="block text-xs font-semibold" htmlFor={`clarification-answer-${item.id}`}>Your answer</label>
        <Textarea id={`clarification-answer-${item.id}`} rows={3} maxLength={2000} value={answers[item.id] ?? ''} onChange={(event) => setAnswers((current) => ({ ...current, [item.id]: event.target.value }))} className="w-full" aria-invalid={fieldError?.id === item.id ? true : undefined} />
        {fieldError?.id === item.id && <p role="alert" className="m-0 text-xs text-rose-700 dark:text-rose-300">{fieldError.message}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Checkbox label="Share the question and answer with every invited supplier" checked={Boolean(shared[item.id])} onChange={(event) => setShared((current) => ({ ...current, [item.id]: event.target.checked }))} />
          <button type="submit" disabled={savingId === item.id} className="rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60">{savingId === item.id ? 'Publishing…' : 'Publish answer'}</button>
        </div>
      </form>}
    </li>)}</ol>
  </article>;
}
