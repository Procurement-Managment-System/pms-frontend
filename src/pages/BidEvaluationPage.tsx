import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { LuCheck, LuCircleAlert, LuClipboardCheck, LuRefreshCw, LuShieldCheck } from 'react-icons/lu';
import { evaluationsApi, type BidEvaluationRecord, type ConflictDeclarationRecord } from '../api/procurement/evaluations.ts';
import { request } from '../api/client.ts';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { requestCode } from '../utils/recordCodes.ts';

type WorkspaceTab = 'evaluation' | 'declaration';
type SessionResponse = { user: { id: string } | null };

const dateFormat = new Intl.DateTimeFormat('en-UG', { day: '2-digit', month: 'short', year: 'numeric' });

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : dateFormat.format(date);
}

function statusTone(status: string) {
  if (status === 'none' || status === 'award') return 'text-emerald-600 dark:text-emerald-400';
  if (status === 'recused' || status === 'rebid') return 'text-amber-600 dark:text-amber-400';
  return 'text-rose-600 dark:text-rose-400';
}

export function BidEvaluationPage() {
  const [requisitions, setRequisitions] = useState<RequisitionRecord[]>([]);
  const [evaluations, setEvaluations] = useState<BidEvaluationRecord[]>([]);
  const [declarations, setDeclarations] = useState<ConflictDeclarationRecord[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('evaluation');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [criteria, setCriteria] = useState('');
  const [score, setScore] = useState('');
  const [recommendation, setRecommendation] = useState<'award' | 'reject' | 'rebid'>('award');
  const [evaluationNotes, setEvaluationNotes] = useState('');
  const [declarationStatus, setDeclarationStatus] = useState<'none' | 'declared' | 'recused'>('none');
  const [declarationDetails, setDeclarationDetails] = useState('');

  const load = async (signal?: AbortSignal) => {
    setLoading(true);
    setError('');
    const [requisitionResult, evaluationResult, declarationResult, sessionResult] = await Promise.allSettled([
      requisitionsApi.listAll(signal),
      evaluationsApi.listEvaluations(signal),
      evaluationsApi.listDeclarations(signal),
      request<SessionResponse>('/auth/session/', { signal }),
    ]);
    if (signal?.aborted) return;
    const problems: string[] = [];
    if (requisitionResult.status === 'fulfilled') {
      const eligible = requisitionResult.value.filter((item) => item.status === 'APPROVED');
      setRequisitions(eligible);
      setSelectedId((current) => current && eligible.some((item) => item.id === current) ? current : eligible[0]?.id ?? null);
    } else problems.push('Requisitions could not be loaded.');
    if (evaluationResult.status === 'fulfilled') setEvaluations(evaluationResult.value);
    else problems.push('Evaluation history could not be loaded.');
    if (declarationResult.status === 'fulfilled') {
      const all = declarationResult.value;
      if (sessionResult.status === 'fulfilled' && sessionResult.value.user?.id) {
        const own = all.filter((item) => String(item.declared_by) === sessionResult.value.user?.id);
        setDeclarations(own);
      } else setDeclarations(all);
    } else problems.push('Conflict declarations could not be loaded.');
    setError(problems.join(' '));
    setLoading(false);
  };

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, []);

  const selected = requisitions.find((item) => item.id === selectedId) ?? null;
  const selectedDeclaration = declarations.find((item) => item.requisition === selectedId);
  const selectedEvaluations = useMemo(
    () => evaluations.filter((item) => item.requisition === selectedId),
    [evaluations, selectedId],
  );
  const averageScore = selectedEvaluations.length
    ? selectedEvaluations.reduce((total, item) => total + Number(item.score), 0) / selectedEvaluations.length
    : null;

  async function submitDeclaration(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    setSaving(true); setError(''); setNotice('');
    try {
      const saved = await evaluationsApi.createDeclaration({
        requisition: selected.id,
        status: declarationStatus,
        details: declarationDetails.trim(),
      });
      setDeclarations((current) => [saved, ...current.filter((item) => item.id !== saved.id)]);
      setNotice('Your conflict of interest declaration has been recorded.');
      setDeclarationDetails('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The declaration could not be saved.');
    } finally { setSaving(false); }
  }

  async function submitEvaluation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    setSaving(true); setError(''); setNotice('');
    try {
      const saved = await evaluationsApi.createEvaluation({
        requisition: selected.id,
        criteria: criteria.trim(),
        score,
        recommendation,
        notes: evaluationNotes.trim(),
      });
      setEvaluations((current) => [saved, ...current]);
      setNotice('The bid evaluation has been recorded.');
      setCriteria(''); setScore(''); setEvaluationNotes('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The bid evaluation could not be saved.');
    } finally { setSaving(false); }
  }

  return (
    <DashboardPageLayout
      eyebrow="Procurement · Evaluation"
      title="Bid evaluation"
      description="Review approved requisitions, record your conflict declaration, then document a scored evaluation and recommendation."
      controls={<button type="button" className="inline-flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-sm font-semibold text-content hover:bg-surface disabled:opacity-60" onClick={() => void load()} disabled={loading}><LuRefreshCw size={16} aria-hidden="true" />Refresh</button>}
    >
      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"><LuCircleAlert className="mt-0.5 shrink-0" size={17} />{error}</div>}
      {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"><LuCheck size={17} />{notice}</div>}

      <div className="grid gap-5 xl:grid-cols-[minmax(250px,0.8fr)_minmax(0,2fr)]">
        <aside className="rounded-xl border border-line bg-panel p-4" aria-label="Approved requisitions">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div><h2 className="m-0 text-base font-bold">Ready for evaluation</h2><p className="mb-0 mt-1 text-xs text-muted">Approved requisitions</p></div>
            <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-semibold text-muted">{requisitions.length}</span>
          </div>
          {loading ? <p className="py-8 text-center text-sm text-muted">Loading requisitions…</p> : requisitions.length === 0 ? (
            <div className="rounded-lg bg-surface px-4 py-8 text-center"><LuClipboardCheck className="mx-auto text-muted" size={24} /><p className="mb-0 mt-2 text-sm font-semibold">No approved requisitions</p><p className="mb-0 mt-1 text-xs text-muted">Approved requests will appear here when they are ready for sourcing evaluation.</p></div>
          ) : <ul className="m-0 space-y-2 p-0">
            {requisitions.map((item) => {
              const active = item.id === selectedId;
              const hasDeclaration = declarations.some((declaration) => declaration.requisition === item.id);
              const evaluated = evaluations.some((evaluation) => evaluation.requisition === item.id);
              return <li key={item.id}>
                <button type="button" onClick={() => { setSelectedId(item.id); setNotice(''); setError(''); }} aria-pressed={active} className={`w-full rounded-lg border p-3 text-left transition ${active ? 'border-accent bg-accent/10' : 'border-line bg-surface hover:border-accent/50'}`}>
                  <span className="flex items-center justify-between gap-2"><span className="text-xs font-bold text-accent">{requestCode(item.id)}</span><span className="rounded-full bg-panel px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">Approved</span></span>
                  <span className="mt-2 block text-sm font-semibold text-content">{item.title}</span>
                  <span className="mt-1 block text-xs text-muted">{item.department_name || 'Department not listed'}</span>
                  <span className="mt-3 flex flex-wrap gap-2 text-[10px] font-semibold"><span className={hasDeclaration ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted'}>{hasDeclaration ? '✓ Declaration recorded' : 'Declaration needed'}</span><span className={evaluated ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted'}>{evaluated ? '✓ Evaluation recorded' : 'No evaluation yet'}</span></span>
                </button>
              </li>;
            })}
          </ul>}
        </aside>

        <div className="min-w-0 space-y-4">
          {selected ? <>
            <section className="rounded-xl border border-line bg-panel p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="mb-1 text-xs font-semibold text-accent">{requestCode(selected.id)} · {selected.department_name || 'Department'}</p><h2 className="m-0 text-lg font-bold">{selected.title}</h2><p className="mb-0 mt-1 text-sm text-muted">Evaluation activity and compliance record</p></div>
                <div className="rounded-lg bg-surface px-3 py-2 text-right"><p className="m-0 text-[11px] font-semibold text-muted">Recorded evaluations</p><p className="m-0 mt-1 text-lg font-bold">{selectedEvaluations.length}</p></div>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg bg-surface p-3"><p className="m-0 text-xs text-muted">Conflict declaration</p><p className={`mb-0 mt-1 text-sm font-bold capitalize ${selectedDeclaration ? statusTone(selectedDeclaration.status) : 'text-amber-600 dark:text-amber-400'}`}>{selectedDeclaration?.status ?? 'Required'}</p></div>
                <div className="rounded-lg bg-surface p-3"><p className="m-0 text-xs text-muted">Latest recommendation</p><p className={`mb-0 mt-1 text-sm font-bold capitalize ${selectedEvaluations[0] ? statusTone(selectedEvaluations[0].recommendation) : 'text-muted'}`}>{selectedEvaluations[0]?.recommendation ?? 'Not recorded'}</p></div>
                <div className="rounded-lg bg-surface p-3"><p className="m-0 text-xs text-muted">Average score</p><p className="mb-0 mt-1 text-sm font-bold">{averageScore === null ? '—' : `${averageScore.toFixed(1)} / 100`}</p></div>
              </div>
            </section>

            <nav className="flex border-b border-line" aria-label="Evaluation workspace" role="tablist">
              {([['evaluation', 'Bid evaluation'], ['declaration', 'Conflict declaration']] as const).map(([tab, label]) => <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} onClick={() => setActiveTab(tab)} className={`border-b-2 px-4 py-3 text-sm font-semibold ${activeTab === tab ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-content'}`}>{label}</button>)}
            </nav>

            {activeTab === 'declaration' ? <section className="rounded-xl border border-line bg-panel p-4 sm:p-5">
              <div className="mb-4 flex items-start gap-3"><span className="rounded-lg bg-accent/10 p-2 text-accent"><LuShieldCheck size={20} /></span><div><h3 className="m-0 text-base font-bold">Conflict of interest declaration</h3><p className="mb-0 mt-1 text-sm text-muted">Declare your position for this requisition before participating in bid evaluation.</p></div></div>
              {selectedDeclaration ? <div className="rounded-lg border border-line bg-surface p-4"><p className="m-0 text-sm font-semibold">Declaration recorded · {formatDate(selectedDeclaration.declaration_date)}</p><p className={`mb-0 mt-1 text-sm font-bold capitalize ${statusTone(selectedDeclaration.status)}`}>{selectedDeclaration.status === 'none' ? 'No conflict declared' : selectedDeclaration.status === 'recused' ? 'Recused from evaluation' : 'Conflict declared'}</p>{selectedDeclaration.details && <p className="mb-0 mt-2 whitespace-pre-wrap text-sm text-muted">{selectedDeclaration.details}</p>}</div> : <form onSubmit={(event) => void submitDeclaration(event)} className="space-y-4">
                <fieldset className="m-0 grid gap-2 border-0 p-0 sm:grid-cols-3"><legend className="mb-2 text-sm font-semibold">Select your declaration</legend>{([['none', 'No conflict'], ['declared', 'Conflict declared'], ['recused', 'I am recusing myself']] as const).map(([value, label]) => <label key={value} className={`flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-sm ${declarationStatus === value ? 'border-accent bg-accent/5' : 'border-line bg-surface'}`}><input type="radio" name="coi-status" value={value} checked={declarationStatus === value} onChange={() => setDeclarationStatus(value)} className="mt-0.5 accent-[var(--accent)]" /><span className="font-medium">{label}</span></label>)}</fieldset>
                <label className="block text-sm font-semibold" htmlFor="coi-details">Details {declarationStatus === 'none' ? '(optional)' : '(required)'}<textarea id="coi-details" value={declarationDetails} onChange={(event) => setDeclarationDetails(event.target.value)} rows={4} required={declarationStatus !== 'none'} placeholder={declarationStatus === 'none' ? 'Add any context for your declaration.' : 'Describe the interest or reason for recusal.'} className="mt-1.5 block w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm font-normal text-content outline-none focus:border-accent focus:ring-2 focus:ring-accent/20" /></label>
                <div className="flex flex-wrap items-center justify-between gap-3"><p className="m-0 max-w-xl text-xs text-muted">Your declaration is attached to the requisition and recorded in the audit trail.</p><button type="submit" disabled={saving} className="rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-white hover:opacity-90 disabled:opacity-60">{saving ? 'Saving…' : 'Submit declaration'}</button></div>
              </form>}
            </section> : <div className="grid gap-4 2xl:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.8fr)]">
              <section className="rounded-xl border border-line bg-panel p-4 sm:p-5">
                <div className="mb-4"><h3 className="m-0 text-base font-bold">Record bid evaluation</h3><p className="mb-0 mt-1 text-sm text-muted">Score the submission against the published criteria and document your recommendation.</p></div>
                {selectedDeclaration && selectedDeclaration.status !== 'none' ? <div className="flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200"><LuCircleAlert className="mt-0.5 shrink-0" size={17} />Evaluation entry is unavailable while your declaration is “{selectedDeclaration.status}”. Update your conflict record with the procurement lead if your status needs review.</div> : !selectedDeclaration ? <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200"><span className="flex items-center gap-2"><LuCircleAlert size={17} />Complete your conflict declaration before evaluating.</span><button type="button" className="font-bold underline" onClick={() => setActiveTab('declaration')}>Declare now</button></div> : null}
                <form onSubmit={(event) => void submitEvaluation(event)} className="space-y-4">
                  <label className="block text-sm font-semibold" htmlFor="evaluation-criteria">Criteria applied<textarea id="evaluation-criteria" value={criteria} onChange={(event) => setCriteria(event.target.value)} rows={3} required placeholder="List the criteria used, such as technical compliance, delivery timeline, and price." className="mt-1.5 block w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm font-normal text-content outline-none focus:border-accent focus:ring-2 focus:ring-accent/20" /></label>
                  <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-semibold" htmlFor="evaluation-score">Weighted score<input id="evaluation-score" type="number" min="0" max="100" step="0.01" required value={score} onChange={(event) => setScore(event.target.value)} placeholder="0–100" className="mt-1.5 block w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm font-normal text-content outline-none focus:border-accent focus:ring-2 focus:ring-accent/20" /></label><label className="block text-sm font-semibold" htmlFor="evaluation-recommendation">Recommendation<select id="evaluation-recommendation" value={recommendation} onChange={(event) => setRecommendation(event.target.value as typeof recommendation)} className="mt-1.5 block w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm font-normal text-content outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"><option value="award">Recommend award</option><option value="reject">Recommend rejection</option><option value="rebid">Recommend rebid</option></select></label></div>
                  <label className="block text-sm font-semibold" htmlFor="evaluation-notes">Evaluation notes (optional)<textarea id="evaluation-notes" value={evaluationNotes} onChange={(event) => setEvaluationNotes(event.target.value)} rows={3} placeholder="Add supporting observations for the evaluation record." className="mt-1.5 block w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm font-normal text-content outline-none focus:border-accent focus:ring-2 focus:ring-accent/20" /></label>
                  <div className="flex justify-end"><button type="submit" disabled={saving || !selectedDeclaration || selectedDeclaration.status !== 'none'} className="rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">{saving ? 'Saving…' : 'Save evaluation'}</button></div>
                </form>
              </section>
              <section className="rounded-xl border border-line bg-panel p-4 sm:p-5"><div className="mb-3 flex items-center justify-between gap-2"><div><h3 className="m-0 text-base font-bold">Evaluation history</h3><p className="mb-0 mt-1 text-xs text-muted">Recorded recommendations for this requisition</p></div><span className="rounded-full bg-surface px-2.5 py-1 text-xs font-semibold text-muted">{selectedEvaluations.length}</span></div>
                {selectedEvaluations.length === 0 ? <p className="rounded-lg bg-surface px-3 py-8 text-center text-sm text-muted">No evaluation records yet.</p> : <ul className="m-0 divide-y divide-line p-0">{selectedEvaluations.map((record) => <li key={record.id} className="py-3 first:pt-1"><div className="flex items-start justify-between gap-3"><div><p className="m-0 text-sm font-semibold">{record.evaluator_name || 'Procurement Officer'}</p><p className="mb-0 mt-0.5 text-xs text-muted">{formatDate(record.evaluation_date)}</p></div><span className={`text-sm font-bold tabular-nums ${statusTone(record.recommendation)}`}>{Number(record.score).toFixed(1)} / 100</span></div><p className="mb-0 mt-2 text-xs font-semibold capitalize">{record.recommendation} recommendation</p><p className="mb-0 mt-1 whitespace-pre-wrap text-xs text-muted">{record.criteria}</p>{record.notes && <p className="mb-0 mt-1 whitespace-pre-wrap text-xs text-muted">{record.notes}</p>}</li>)}</ul>}
              </section>
            </div>}
          </> : <section className="rounded-xl border border-line bg-panel px-4 py-12 text-center"><LuClipboardCheck className="mx-auto text-muted" size={28} /><h2 className="mb-0 mt-3 text-base font-bold">Select a requisition to begin</h2><p className="mb-0 mt-1 text-sm text-muted">Choose an approved requisition from the list to view its compliance and evaluation record.</p></section>}
        </div>
      </div>
    </DashboardPageLayout>
  );
}
