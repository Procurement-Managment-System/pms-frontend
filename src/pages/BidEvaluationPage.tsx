import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { LuBookOpen, LuCheck, LuCircleAlert, LuClipboardCheck, LuFileText, LuPlay, LuPlus, LuRefreshCw, LuShieldCheck, LuTrash2, LuUsers } from 'react-icons/lu';
import { evaluationsApi, type BidEvaluationRecord, type ConflictDeclarationRecord, type ProcurementSolicitationRecord, type SupplierQuoteRecord } from '../api/procurement/evaluations.ts';
import { request } from '../api/client.ts';
import { solicitationsApi } from '../api/procurement/solicitations.ts';
import { AwardPanel } from '../components/procurement/AwardPanel.tsx';
import { CommitteePanel } from '../components/procurement/CommitteePanel.tsx';
import { quoteStatusLabel } from '../lib/procurement/quotes.ts';
import { requisitionsApi, type RequisitionAttachment, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { requestCode } from '../utils/recordCodes.ts';
import { formatDate, formatMoney } from '../lib/format/index.ts';
import { Input, Select, Textarea } from '../design-system/ui/index.ts';

export type BidEvaluationTab = 'quotes' | 'matrix' | 'technical' | 'financial' | 'documents' | 'history' | 'declaration' | 'committee' | 'award';
type WorkspaceTab = BidEvaluationTab;
type SessionResponse = { user: { id: string } | null };
type Criterion = { id: string; name: string; weight: string; score: string };
type CriterionField = 'name' | 'weight' | 'score';
type Section = 'technical' | 'financial';

const statusTone = (status: string) => status === 'none' || status === 'award' ? 'text-emerald-600 dark:text-emerald-400' : status === 'recused' || status === 'rebid' ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400';
const newCriterion = (): Criterion => ({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, name: '', weight: '', score: '' });

function scoreSection(rows: Criterion[]) {
  const weight = rows.reduce((total, row) => total + (Number(row.weight) || 0), 0);
  const complete = rows.length > 0 && rows.every((row) => row.name.trim() && row.weight !== '' && row.score !== '');
  const validWeights = rows.every((row) => Number.isFinite(Number(row.weight)) && Number(row.weight) >= 0 && Number(row.weight) <= 100);
  const validScores = rows.every((row) => Number.isFinite(Number(row.score)) && Number(row.score) >= 0 && Number(row.score) <= 100);
  const score = complete && validWeights && validScores && Math.abs(weight - 100) < 0.001
    ? rows.reduce((total, row) => total + Number(row.weight) * Number(row.score), 0) / 100
    : null;
  return { weight, score, complete: Boolean(complete && validWeights && validScores && score !== null) };
}

function FinancialBidComparison({ quotes, loading, lowestAmount }: { quotes: SupplierQuoteRecord[]; loading: boolean; lowestAmount: number | null }) {
  const bids = quotes
    .map((quote) => ({ quote, amount: Number(String(quote.amount).replace(/,/g, '')) }))
    .filter((item) => Number.isFinite(item.amount) && item.amount > 0)
    .sort((a, b) => a.amount - b.amount);
  return <section className="rounded-xl border border-line bg-panel p-4 sm:p-5">
    <p className="mb-4 text-xs text-muted">Scored automatically: the lowest bid gets 100, others are scaled against it.</p>
    {loading ? <p role="status" className="text-sm text-muted">Loading supplier bids…</p> : bids.length ? <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="border-b border-line text-xs text-muted"><tr><th className="px-2 py-2 font-medium">Supplier</th><th className="px-2 py-2 font-medium">Bid amount</th><th className="px-2 py-2 font-medium">Financial score /100</th></tr></thead><tbody className="divide-y divide-line">{bids.map(({ quote, amount }) => {
      const score = lowestAmount === null ? 0 : (lowestAmount / amount) * 100;
      return <tr key={quote.id}><td className="px-2 py-3 font-semibold">{quote.supplier_name}</td><td className="whitespace-nowrap px-2 py-3">{formatMoney(amount, { currency: quote.currency })}</td><td className="px-2 py-3"><div className="flex min-w-[200px] items-center gap-3"><div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface" role="progressbar" aria-label={`${quote.supplier_name} relative financial score`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={score} aria-valuetext={`${score.toFixed(1)} out of 100; ${amount === lowestAmount ? 'lowest bid' : 'higher than the lowest bid'}`}><span className="block h-full rounded-full bg-accent transition-[width]" style={{ width: `${score}%` }} /></div><strong className="w-12 shrink-0 tabular-nums">{score.toFixed(1)}</strong></div></td></tr>;
    })}</tbody></table></div> : <p className="mb-0 rounded-lg bg-surface p-4 text-sm text-muted">No priced supplier bids are available for comparison yet.</p>}
  </section>;
}

export function BidEvaluationPage({ initialTab = 'matrix', onCreatePurchaseOrder }: { initialTab?: BidEvaluationTab; onCreatePurchaseOrder?: () => void } = {}) {
  const [requisitions, setRequisitions] = useState<RequisitionRecord[]>([]);
  const [evaluations, setEvaluations] = useState<BidEvaluationRecord[]>([]);
  const [declarations, setDeclarations] = useState<ConflictDeclarationRecord[]>([]);
  const [solicitations, setSolicitations] = useState<ProcurementSolicitationRecord[]>([]);
  const [quotes, setQuotes] = useState<SupplierQuoteRecord[]>([]);
  const [bidCounts, setBidCounts] = useState<Record<number, number>>({});
  const [selectedQuoteId, setSelectedQuoteId] = useState<number | null>(null);
  const [attachments, setAttachments] = useState<RequisitionAttachment[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(initialTab);
  const [workspaceOpen, setWorkspaceOpen] = useState(initialTab !== 'matrix');
  const [requisitionSearch, setRequisitionSearch] = useState('');
  const [quotesVersion, setQuotesVersion] = useState(0);
  const [startingEvaluation, setStartingEvaluation] = useState(false);
  const [loading, setLoading] = useState(true);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [quotesLoading, setQuotesLoading] = useState(false);
  const [quotesError, setQuotesError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [technicalRows, setTechnicalRows] = useState<Criterion[]>([newCriterion()]);
  const [financialRows, setFinancialRows] = useState<Criterion[]>([newCriterion()]);
  const [technicalWeight, setTechnicalWeight] = useState('');
  const [financialWeight, setFinancialWeight] = useState('');
  const [recommendation, setRecommendation] = useState<'award' | 'reject' | 'rebid'>('award');
  const [evaluationNotes, setEvaluationNotes] = useState('');
  const [declarationStatus, setDeclarationStatus] = useState<'none' | 'declared' | 'recused'>('none');
  const [declarationDetails, setDeclarationDetails] = useState('');

  async function load(signal?: AbortSignal) {
    setLoading(true); setError('');
    const [requisitionResult, evaluationResult, declarationResult, solicitationResult, sessionResult] = await Promise.allSettled([
      requisitionsApi.listAll(signal), evaluationsApi.listEvaluations(signal), evaluationsApi.listDeclarations(signal), evaluationsApi.listSolicitations(signal), request<SessionResponse>('/auth/session/', { signal }),
    ]);
    if (signal?.aborted) return;
    const problems: string[] = [];
    if (requisitionResult.status === 'fulfilled') {
      const eligible = requisitionResult.value.filter((item) => item.status === 'APPROVED');
      setRequisitions(eligible);
      setSelectedId((current) => current && eligible.some((item) => item.id === current) ? current : eligible[0]?.id ?? null);
    } else problems.push('Approved requisitions could not be loaded.');
    if (evaluationResult.status === 'fulfilled') setEvaluations(evaluationResult.value);
    else problems.push('Evaluation history could not be loaded.');
    if (declarationResult.status === 'fulfilled') {
      const all = declarationResult.value;
      if (sessionResult.status === 'fulfilled' && sessionResult.value.user?.id) setDeclarations(all.filter((item) => String(item.declared_by) === sessionResult.value.user?.id));
      else setDeclarations(all);
    } else problems.push('Conflict declarations could not be loaded.');
    if (solicitationResult.status === 'fulfilled') setSolicitations(solicitationResult.value);
    else problems.push('Solicitations could not be loaded.');
    setError(problems.join(' ')); setLoading(false);
  }

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, []);

  const selected = requisitions.find((item) => item.id === selectedId) ?? null;
  const selectedSolicitation = solicitations.find((item) => item.requisition === selectedId && item.effective_status === 'CLOSED') ?? null;
  const selectedQuote = quotes.find((item) => item.id === selectedQuoteId) ?? null;
  const selectedDeclaration = declarations.find((item) => item.requisition === selectedId);
  const selectedEvaluations = useMemo(
    () => evaluations.filter((item) => item.requisition === selectedId).sort((a, b) => new Date(b.evaluation_date).getTime() - new Date(a.evaluation_date).getTime()),
    [evaluations, selectedId],
  );
  const technical = scoreSection(technicalRows);
  const financial = scoreSection(financialRows);
  const sectionWeightTotal = Number(technicalWeight || 0) + Number(financialWeight || 0);
  const combinedScore = technical.complete && financial.complete && technicalWeight !== '' && financialWeight !== '' && Number(technicalWeight) >= 0 && Number(technicalWeight) <= 100 && Number(financialWeight) >= 0 && Number(financialWeight) <= 100 && Math.abs(sectionWeightTotal - 100) < 0.001
    ? (technical.score! * Number(technicalWeight) + financial.score! * Number(financialWeight)) / 100
    : null;
  const visibleRequisitions = requisitions.filter((item) =>
    `${requestCode(item.id)} ${item.title} ${item.category ?? ''}`.toLowerCase().includes(requisitionSearch.trim().toLowerCase()),
  );
  const comparableQuotes = quotes
    .map((quote) => ({ quote, amount: Number(String(quote.amount).replace(/,/g, '')) }))
    .filter((item) => Number.isFinite(item.amount) && item.amount > 0);
  const lowestQuoteAmount = comparableQuotes.length ? Math.min(...comparableQuotes.map((item) => item.amount)) : null;

  useEffect(() => {
    setTechnicalRows([newCriterion()]); setFinancialRows([newCriterion()]);
    setTechnicalWeight(''); setFinancialWeight(''); setEvaluationNotes(''); setNotice('');
    setDeclarationStatus('none'); setDeclarationDetails('');
    setActiveTab((current) => current === 'award' || current === 'quotes' || current === 'committee' ? current : 'matrix');
    if (!selectedId) { setAttachments([]); return; }
    const controller = new AbortController();
    setDocumentsLoading(true);
    void requisitionsApi.listAttachments(selectedId, controller.signal)
      .then((items) => { if (!controller.signal.aborted) setAttachments(items); })
      .catch(() => { if (!controller.signal.aborted) setAttachments([]); })
      .finally(() => { if (!controller.signal.aborted) setDocumentsLoading(false); });
    return () => controller.abort();
  }, [selectedId]);

  useEffect(() => {
    setQuotes([]);
    setSelectedQuoteId(null);
    setQuotesError('');
    if (!selectedSolicitation) return;
    const controller = new AbortController();
    setQuotesLoading(true);
    void evaluationsApi.listQuotes(selectedSolicitation.id, controller.signal)
      .then((items) => { if (!controller.signal.aborted) setQuotes(items); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setQuotesError(reason instanceof Error ? reason.message : 'Supplier quotations could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setQuotesLoading(false); });
    return () => controller.abort();
  }, [selectedSolicitation, selectedId, quotesVersion]);

  useEffect(() => {
    const controller = new AbortController();
    const approvedIds = new Set(requisitions.map((item) => item.id));
    const closedSolicitations = solicitations.filter((item) => item.effective_status === 'CLOSED' && approvedIds.has(item.requisition));
    void Promise.all(closedSolicitations.map(async (item) => {
      try {
        const items = await evaluationsApi.listQuotes(item.id, controller.signal);
        return [item.requisition, items.length] as const;
      } catch {
        return null;
      }
    })).then((counts) => {
      if (!controller.signal.aborted) setBidCounts(Object.fromEntries(counts.filter((item): item is readonly [number, number] => item !== null)));
    });
    return () => controller.abort();
  }, [requisitions, solicitations, quotesVersion]);

  async function startEvaluation() {
    if (!selectedSolicitation) return;
    setStartingEvaluation(true); setError(''); setNotice('');
    try {
      const result = await solicitationsApi.startEvaluation(selectedSolicitation.id);
      setNotice(result.changed === 1 ? '1 bid moved to evaluation. The supplier has been notified.' : `${result.changed} bids moved to evaluation. The suppliers have been notified.`);
      setQuotesVersion((value) => value + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The bids could not be moved to evaluation.');
    } finally {
      setStartingEvaluation(false);
    }
  }

  function updateCriterion(section: Section, id: string, field: CriterionField, value: string) {
    const update = (rows: Criterion[]) => rows.map((row) => row.id === id ? { ...row, [field]: value } : row);
    if (section === 'technical') setTechnicalRows(update); else setFinancialRows(update);
  }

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
      setNotice('Your conflict declaration was saved.');
      setActiveTab('matrix');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The conflict declaration could not be submitted.');
    } finally {
      setSaving(false);
    }
  }

  function submitEvaluation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !selectedQuote || combinedScore === null || !selectedDeclaration || selectedDeclaration.status !== 'none') return;
    setSaving(true); setError(''); setNotice('');
    const describe = (rows: Criterion[]) => rows.map((row) => `- ${row.name.trim()}: weight ${Number(row.weight)}%, score ${Number(row.score).toFixed(2)}/100, weighted points ${(Number(row.weight) * Number(row.score) / 100).toFixed(2)}`).join('\n');
    const details = [
      `Evaluated supplier: ${selectedQuote.supplier_name}`,
      `Supplier quotation: ${selectedQuote.amount} ${selectedQuote.currency} (submitted ${formatDate(selectedQuote.submitted_at)})`,
      `Supplier response: ${selectedQuote.response}`,
      `Section weighting: Technical ${Number(technicalWeight)}%; Financial ${Number(financialWeight)}%`,
      `Technical section score: ${technical.score!.toFixed(2)}/100`, 'Technical criteria:', describe(technicalRows),
      `Financial section score: ${financial.score!.toFixed(2)}/100`, 'Financial criteria:', describe(financialRows),
      `Recommendation: ${recommendation}`, evaluationNotes.trim() ? `Officer notes: ${evaluationNotes.trim()}` : '',
    ].filter(Boolean).join('\n');
    void evaluationsApi.createEvaluation({
      requisition: selected.id,
      criteria: 'Technical and financial evaluation matrix (weights and criterion breakdown recorded in notes)',
      score: combinedScore.toFixed(2), recommendation, notes: details,
    }).then((saved) => {
      setEvaluations((current) => [saved, ...current]);
      setNotice('The weighted bid evaluation has been saved.'); setActiveTab('history');
    }).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'The bid evaluation could not be saved.'))
      .finally(() => setSaving(false));
  }

  function renderCriteriaEditor(section: Section, rows: Criterion[], sectionScore: ReturnType<typeof scoreSection>, setRows: (rows: Criterion[]) => void) {
    return <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="m-0 text-base font-bold">{section === 'technical' ? 'Technical scoring matrix' : 'Financial scoring matrix'}</h3><p className="mb-0 mt-1 text-sm text-muted">Enter the criteria and weights from the approved solicitation. The weights in this section must total 100%.</p></div><div className="rounded-lg bg-surface px-3 py-2 text-right"><span className="block text-xs text-muted">Section score</span><strong className="text-lg tabular-nums">{sectionScore.score === null ? '—' : `${sectionScore.score.toFixed(2)} / 100`}</strong></div></div>
      <div className="overflow-x-auto rounded-lg border border-line"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-surface text-xs uppercase text-muted"><tr><th className="px-3 py-3">Criterion</th><th className="w-36 px-3 py-3">Weight (%)</th><th className="w-36 px-3 py-3">Score (0–100)</th><th className="w-36 px-3 py-3">Weighted points</th><th className="w-12 px-3 py-3"><span className="sr-only">Remove</span></th></tr></thead><tbody className="divide-y divide-line">{rows.map((row) => <tr key={row.id}><td className="p-2"><Input aria-label={`${section} criterion`} placeholder="Criterion from solicitation" value={row.name} onChange={(event) => updateCriterion(section, row.id, 'name', event.target.value)} className="w-full" /></td><td className="p-2"><Input aria-label="Criterion weight percentage" type="number" min="0" max="100" step="0.01" placeholder="e.g. 25" value={row.weight} onChange={(event) => updateCriterion(section, row.id, 'weight', event.target.value)} className="w-full" /></td><td className="p-2"><Input aria-label="Criterion score" type="number" min="0" max="100" step="0.01" placeholder="0–100" value={row.score} onChange={(event) => updateCriterion(section, row.id, 'score', event.target.value)} className="w-full" /></td><td className="px-3 py-2 tabular-nums text-muted">{row.weight && row.score ? (Number(row.weight) * Number(row.score) / 100).toFixed(2) : '—'}</td><td className="p-2"><button type="button" className="rounded-md p-2 text-muted hover:bg-surface hover:text-rose-500 disabled:opacity-40" aria-label="Remove criterion" disabled={rows.length === 1} onClick={() => setRows(rows.filter((item) => item.id !== row.id))}><LuTrash2 size={15}/></button></td></tr>)}</tbody><tfoot className="bg-surface/60"><tr><th className="px-3 py-3 text-right text-xs text-muted">Weight total</th><th className={`px-3 py-3 text-sm ${Math.abs(sectionScore.weight - 100) < 0.001 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>{sectionScore.weight.toFixed(2)}%</th><td colSpan={3} className="px-3 py-3 text-xs text-muted">{sectionScore.complete ? 'Weights and scores complete' : 'Complete all fields and total weights to 100%'}</td></tr></tfoot></table></div>
      <button type="button" className="inline-flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-sm font-semibold text-content hover:bg-surface" onClick={() => setRows([...rows, newCriterion()])}><LuPlus size={15}/>Add criterion</button>
    </div>;
  }

  const tabs: [WorkspaceTab, string][] = [['quotes', 'Supplier Bids'], ['matrix', 'Evaluation Matrix'], ['technical', 'Technical Evaluation'], ['financial', 'Financial Evaluation'], ['documents', 'Documents'], ['history', 'Evaluation History'], ['declaration', 'Conflict Declaration'], ['committee', 'Committee'], ['award', 'Award']];

  return <DashboardPageLayout className="bid-evaluation-page" eyebrow="Procurement · Evaluation" title="Bid Evaluation" description="Pick an approved requisition, score the bids, then send it to the evaluation committee." controls={<div className="flex flex-wrap gap-2"><button type="button" className="inline-flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-sm font-semibold text-content hover:border-accent" onClick={() => { if (selected) { setActiveTab('committee'); setWorkspaceOpen(true); } }} disabled={!selected}><LuUsers size={16} aria-hidden="true"/>Evaluation committee</button><button type="button" className="inline-flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-sm font-semibold text-content hover:bg-surface disabled:opacity-60" onClick={() => void load()} disabled={loading}><LuRefreshCw size={16} aria-hidden="true"/>Refresh</button></div>}>
    {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"><LuCircleAlert className="mt-0.5 shrink-0" size={17}/>{error}</div>}
    {notice && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"><LuCheck size={17}/>{notice}</div>}

    {!workspaceOpen ? <section className="rounded-xl border border-line bg-panel p-4" aria-label="Ready for evaluation">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="m-0 text-base font-bold">Ready for evaluation</h2><p className="mb-0 mt-1 text-xs text-muted">{requisitions.length} approved requisitions. Click a row to start.</p></div><span className="rounded-full bg-surface px-2.5 py-1 text-xs font-semibold text-muted">{requisitions.length}</span></div>
      <label className="mb-3 block"><span className="sr-only">Search approved requisitions</span><Input type="search" value={requisitionSearch} onChange={(event) => setRequisitionSearch(event.target.value)} placeholder="Search by number, title or category" className="w-full" /></label>
      {loading ? <p className="py-8 text-center text-sm text-muted">Loading requisitions…</p> : <div className="overflow-x-auto rounded-lg border border-line"><table className="w-full min-w-[820px] border-collapse text-left"><thead className="bg-surface text-[10px] tracking-wide text-muted"><tr>{['Requisition', 'Title', 'Category', 'Bids', 'Declaration', 'Status', 'Action'].map((heading) => <th scope="col" className="whitespace-nowrap px-3 py-2" key={heading}>{heading}</th>)}</tr></thead><tbody className="divide-y divide-line">{visibleRequisitions.length ? visibleRequisitions.map((item) => { const declared = declarations.some((record) => record.requisition === item.id); const evaluated = evaluations.some((record) => record.requisition === item.id); const isSelected = item.id === selectedId; const bidCount = bidCounts[item.id] ?? (isSelected && quotes.length ? quotes.length : null); return <tr key={item.id} className={isSelected ? 'bg-accent/10' : 'bg-panel hover:bg-surface'}><td className="whitespace-nowrap px-3 py-2"><strong className="text-xs font-medium text-accent">{requestCode(item.id)}</strong></td><td className="px-3 py-2"><strong className="block text-xs font-medium text-content">{item.title}</strong></td><td className="px-3 py-2 text-xs font-medium text-muted">{item.category || '—'}</td><td className="whitespace-nowrap px-3 py-2 text-xs font-medium">{bidCount === null ? '—' : `${bidCount} ${bidCount === 1 ? 'bid' : 'bids'}`}</td><td className="px-3 py-2"><span className={`rounded-full px-2 py-1 text-[10px] font-medium ${declared ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'}`}>{declared ? 'COI declared' : 'Declaration needed'}</span></td><td className="px-3 py-2"><span className="rounded-full bg-surface px-2 py-1 text-[10px] font-medium text-muted">{evaluated ? 'Evaluated' : 'Not evaluated'}</span></td><td className="px-3 py-2"><button type="button" onClick={() => { setSelectedId(item.id); setNotice(''); setError(''); setActiveTab('matrix'); setWorkspaceOpen(true); }} className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90">Evaluate</button></td></tr>; }) : <tr><td colSpan={7} className="p-0"><div className="bg-surface px-4 py-8 text-center">{requisitions.length ? <><p className="mb-0 text-sm font-semibold">No requisitions match your search</p><p className="mb-0 mt-1 text-xs text-muted">Try a different request number, title or category.</p></> : <><LuClipboardCheck className="mx-auto text-muted" size={24}/><p className="mb-0 mt-2 text-sm font-semibold">No approved requisitions</p><p className="mb-0 mt-1 text-xs text-muted">Approved requests will appear here when ready for evaluation.</p></>}</div></td></tr>}</tbody></table></div>}
    </section> : <div className="min-w-0 space-y-4">
      <button type="button" onClick={() => setWorkspaceOpen(false)} className="text-xs font-semibold text-accent hover:underline">← All approved requisitions</button>
      {selected ? <>
        <section className="rounded-xl border border-line bg-panel p-4 sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="mb-1 text-xs font-semibold text-accent">{requestCode(selected.id)} · {selected.department_name || 'Department'}</p><h2 className="m-0 text-lg font-bold">{selected.title}</h2><p className="mb-0 mt-1 text-sm text-muted">Technical and financial scoring · {selectedEvaluations.length} saved evaluation{selectedEvaluations.length === 1 ? '' : 's'}</p></div><span className={`rounded-full px-3 py-1 text-xs font-bold ${selectedDeclaration?.status === 'none' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'}`}>{selectedDeclaration ? selectedDeclaration.status === 'none' ? 'COI complete' : selectedDeclaration.status : 'COI required'}</span></div></section>
        <nav className="flex flex-wrap border-b border-line" aria-label="Bid evaluation sections" role="tablist">{tabs.map(([tab, label]) => <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} onClick={() => setActiveTab(tab)} className={`border-b-2 px-3 py-3 text-xs font-semibold sm:px-4 sm:text-sm ${activeTab === tab ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-content'}`}>{label}</button>)}</nav>

        {activeTab === 'quotes' && <section className="rounded-xl border border-line bg-panel p-4 sm:p-5"><div className="mb-4 flex flex-wrap items-start justify-between gap-3"><div><h3 className="m-0 text-base font-bold">Closed solicitation bids</h3><p className="mb-0 mt-1 text-sm text-muted">Choose the supplier quotation you are evaluating. Bid responses are available after the solicitation closes.</p></div>{quotes.some((quote) => quote.status === 'SUBMITTED') && <button type="button" onClick={() => void startEvaluation()} disabled={startingEvaluation} className="inline-flex items-center gap-2 rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"><LuPlay size={15} aria-hidden="true"/>{startingEvaluation ? 'Starting…' : 'Start evaluation'}</button>}</div>{quotesError && <p role="alert" className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">{quotesError}</p>}{quotesLoading ? <p role="status" className="text-sm text-muted">Loading supplier quotations…</p> : !selectedSolicitation ? <p className="rounded-lg bg-surface p-4 text-sm text-muted">There is no closed RFQ/RFP for this requisition yet. Supplier bids can be reviewed after a solicitation is published and its closing date has passed.</p> : quotes.length === 0 ? <p className="rounded-lg bg-surface p-4 text-sm text-muted">No supplier quotations were received for this closed solicitation.</p> : <div className="grid gap-3 lg:grid-cols-2">{quotes.map((quote) => <button key={quote.id} type="button" aria-pressed={selectedQuoteId === quote.id} onClick={() => { setSelectedQuoteId(quote.id); setActiveTab('matrix'); }} className={`rounded-lg border p-4 text-left transition ${selectedQuoteId === quote.id ? 'border-accent bg-accent/10 ring-1 ring-accent' : 'border-line bg-surface hover:border-accent/50'}`}><span className="flex flex-wrap items-start justify-between gap-2"><strong className="text-sm">{quote.supplier_name}</strong><span className="text-xs font-semibold text-accent">{formatMoney(quote.amount, { currency: quote.currency })}</span></span><span className="mt-1 block text-xs text-muted">Submitted {formatDate(quote.submitted_at)} · {quoteStatusLabel[quote.status] ?? quote.status}</span><span className="mt-3 block whitespace-pre-wrap text-sm text-content">{quote.response}</span><span className="mt-3 block text-xs font-semibold text-accent">{selectedQuoteId === quote.id ? 'Selected for evaluation' : 'Select this bid'}</span></button>)}</div>}</section>}

        {activeTab === 'matrix' && <section className="space-y-4">{selectedQuote ? <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent/40 bg-accent/5 p-3 text-sm"><span>Evaluating <strong>{selectedQuote.supplier_name}</strong> · {formatMoney(selectedQuote.amount, { currency: selectedQuote.currency })}</span><button type="button" className="font-semibold text-accent underline" onClick={() => setActiveTab('quotes')}>Change bid</button></div> : <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200"><span>Select a closed supplier bid before completing its evaluation.</span><button type="button" className="font-bold underline" onClick={() => setActiveTab('quotes')}>Choose a bid</button></div>}<div className="grid gap-3 md:grid-cols-3"><article className="rounded-xl border border-line bg-panel p-4"><p className="m-0 text-xs text-muted">Technical score</p><strong className="mt-1 block text-2xl">{technical.score === null ? '—' : `${technical.score.toFixed(2)} / 100`}</strong><small className="text-muted">Section weight {technicalWeight || '—'}%</small></article><article className="rounded-xl border border-line bg-panel p-4"><p className="m-0 text-xs text-muted">Financial score</p><strong className="mt-1 block text-2xl">{financial.score === null ? '—' : `${financial.score.toFixed(2)} / 100`}</strong><small className="text-muted">Section weight {financialWeight || '—'}%</small></article><article className="rounded-xl border border-line bg-panel p-4"><p className="m-0 text-xs text-muted">Combined weighted score</p><strong className="mt-1 block text-2xl text-accent">{combinedScore === null ? '—' : `${combinedScore.toFixed(2)} / 100`}</strong><small className="text-muted">Enter weights from the approved criteria</small></article></div>
          <div className="rounded-xl border border-line bg-panel p-4 sm:p-5"><div className="mb-4 flex items-start gap-3"><span className="rounded-lg bg-accent/10 p-2 text-accent"><LuBookOpen size={19}/></span><div><h3 className="m-0 text-base font-bold">Evaluation matrix</h3><p className="mb-0 mt-1 text-sm text-muted">Set section weights, then score the criteria in the Technical and Financial tabs. Each set of criterion weights must total 100%.</p></div></div><div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold">Technical section weight (%)<Input type="number" min="0" max="100" step="0.01" value={technicalWeight} onChange={(event) => setTechnicalWeight(event.target.value)} placeholder="From solicitation" className="mt-1.5 w-full" /></label><label className="text-sm font-semibold">Financial section weight (%)<Input type="number" min="0" max="100" step="0.01" value={financialWeight} onChange={(event) => setFinancialWeight(event.target.value)} placeholder="From solicitation" className="mt-1.5 w-full" /></label></div><p className={`mb-0 mt-3 text-xs ${Math.abs(sectionWeightTotal - 100) < 0.001 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>Section weights total {sectionWeightTotal.toFixed(2)}% · must equal 100%.</p><div className="mt-4 grid gap-3 md:grid-cols-2">{(['technical', 'financial'] as const).map((section) => { const rows = section === 'technical' ? technicalRows : financialRows; const result = section === 'technical' ? technical : financial; return <button key={section} type="button" onClick={() => setActiveTab(section)} className="rounded-lg border border-line bg-surface p-4 text-left hover:border-accent"><span className="flex items-center justify-between text-sm font-semibold capitalize">{section} criteria<span className="text-accent">Edit →</span></span><span className="mt-2 block text-xs text-muted">{rows.filter((row) => row.name.trim()).length} criteria · {result.weight.toFixed(2)}% weighted</span></button>; })}</div><p className="mb-0 mt-4 rounded-lg bg-surface p-3 text-xs text-muted">Use the criteria and weights approved for this solicitation. The scoring breakdown is included in the evaluation notes.</p></div></section>}

        {activeTab === 'technical' && <section className="rounded-xl border border-line bg-panel p-4 sm:p-5">{renderCriteriaEditor('technical', technicalRows, technical, setTechnicalRows)}</section>}
        {activeTab === 'financial' && <div className="space-y-4"><FinancialBidComparison quotes={quotes} loading={quotesLoading} lowestAmount={lowestQuoteAmount} /><section className="rounded-xl border border-line bg-panel p-4 sm:p-5">{renderCriteriaEditor('financial', financialRows, financial, setFinancialRows)}</section></div>}

        {activeTab === 'documents' && <section className="rounded-xl border border-line bg-panel p-4 sm:p-5"><div className="mb-4 flex items-start gap-3"><span className="rounded-lg bg-accent/10 p-2 text-accent"><LuFileText size={19}/></span><div><h3 className="m-0 text-base font-bold">Requisition documents</h3><p className="mb-0 mt-1 text-sm text-muted">Supporting documents attached to {requestCode(selected.id)}.</p></div></div>{documentsLoading ? <p className="text-sm text-muted">Loading documents…</p> : attachments.length ? <ul className="m-0 divide-y divide-line rounded-lg border border-line p-0">{attachments.map((item) => <li key={item.id} className="flex items-center justify-between gap-3 p-3"><div className="flex min-w-0 items-center gap-3"><LuFileText className="shrink-0 text-accent" size={18}/><div className="min-w-0"><strong className="block truncate text-sm">{item.original_name}</strong><small className="text-xs text-muted">Uploaded {formatDate(item.uploaded_at)}</small></div></div><a className="shrink-0 text-sm font-semibold text-accent hover:underline" href={item.file} target="_blank" rel="noreferrer">Open document</a></li>)}</ul> : <p className="rounded-lg bg-surface p-6 text-center text-sm text-muted">{selected.attachments?.length === 0 ? 'No supporting documents are attached to this requisition.' : 'No supporting documents are available.'}</p>}</section>}

        {activeTab === 'history' && <section className="rounded-xl border border-line bg-panel p-4 sm:p-5"><div className="mb-4 flex items-center justify-between gap-3"><div><h3 className="m-0 text-base font-bold">Evaluation history</h3><p className="mb-0 mt-1 text-sm text-muted">Saved evaluations for this requisition, newest first.</p></div><span className="rounded-full bg-surface px-2.5 py-1 text-xs font-semibold text-muted">{selectedEvaluations.length}</span></div>{selectedEvaluations.length ? <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm"><thead className="bg-surface text-xs uppercase text-muted"><tr><th className="px-3 py-3">Date / evaluator</th><th className="px-3 py-3">Score</th><th className="px-3 py-3">Recommendation</th><th className="px-3 py-3">Evaluation details</th></tr></thead><tbody className="divide-y divide-line">{selectedEvaluations.map((record) => <tr key={record.id} className="align-top"><td className="px-3 py-3"><strong className="block">{record.evaluator_name || 'Procurement Officer'}</strong><small className="text-muted">{formatDate(record.evaluation_date)}</small></td><td className="px-3 py-3 font-bold tabular-nums">{Number(record.score).toFixed(2)} / 100</td><td className={`px-3 py-3 font-semibold capitalize ${statusTone(record.recommendation)}`}>{record.recommendation}</td><td className="max-w-md whitespace-pre-wrap px-3 py-3 text-xs text-muted"><strong className="mb-1 block text-content">{record.criteria}</strong>{record.notes || 'No notes recorded.'}</td></tr>)}</tbody></table></div> : <p className="rounded-lg bg-surface px-4 py-8 text-center text-sm text-muted">No evaluation records yet. Complete the matrix and save an evaluation to start the history.</p>}</section>}

        {activeTab === 'committee' && <CommitteePanel solicitation={selectedSolicitation} onRecommendationRecorded={() => void load()} onOpenAward={() => setActiveTab('award')} />}

        {activeTab === 'award' && <AwardPanel solicitation={selectedSolicitation} quotes={quotes} quotesLoading={quotesLoading} evaluations={selectedEvaluations} declaration={selectedDeclaration} onOpenTab={setActiveTab} onFinalized={() => setQuotesVersion((value) => value + 1)} onCreatePurchaseOrder={onCreatePurchaseOrder} />}

        {activeTab === 'declaration' && <section className="rounded-xl border border-line bg-panel p-4 sm:p-5"><div className="mb-4 flex items-start gap-3"><span className="rounded-lg bg-accent/10 p-2 text-accent"><LuShieldCheck size={20}/></span><div><h3 className="m-0 text-base font-bold">Conflict of interest declaration</h3><p className="mb-0 mt-1 text-sm text-muted">Declare your position for this requisition before participating in bid evaluation.</p></div></div>{selectedDeclaration ? <div className="rounded-lg border border-line bg-surface p-4"><p className="m-0 text-sm font-semibold">Declaration recorded · {formatDate(selectedDeclaration.declaration_date)}</p><p className={`mb-0 mt-1 text-sm font-bold capitalize ${statusTone(selectedDeclaration.status)}`}>{selectedDeclaration.status === 'none' ? 'No conflict declared' : selectedDeclaration.status === 'recused' ? 'Recused from evaluation' : 'Conflict declared'}</p>{selectedDeclaration.details && <p className="mb-0 mt-2 whitespace-pre-wrap text-sm text-muted">{selectedDeclaration.details}</p>}</div> : <form onSubmit={(event) => void submitDeclaration(event)} className="space-y-4"><fieldset className="m-0 grid gap-2 border-0 p-0 sm:grid-cols-3"><legend className="mb-2 text-sm font-semibold">Select your declaration</legend>{([['none', 'No conflict'], ['declared', 'Conflict declared'], ['recused', 'I am recusing myself']] as const).map(([value, label]) => <label key={value} className={`flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-sm ${declarationStatus === value ? 'border-accent bg-accent/5' : 'border-line bg-surface'}`}><input type="radio" name="coi-status" value={value} checked={declarationStatus === value} onChange={() => setDeclarationStatus(value)} className="mt-0.5 accent-[var(--accent)]"/><span className="font-medium">{label}</span></label>)}</fieldset><label className="block text-sm font-semibold" htmlFor="coi-details">Details {declarationStatus === 'none' ? '(optional)' : '(required)'}<Textarea id="coi-details" value={declarationDetails} onChange={(event) => setDeclarationDetails(event.target.value)} rows={4} required={declarationStatus !== 'none'} placeholder={declarationStatus === 'none' ? 'Add any context for your declaration.' : 'Describe the interest or reason for recusal.'} className="mt-1.5 w-full" /></label><div className="flex flex-wrap items-center justify-between gap-3"><p className="m-0 max-w-xl text-xs text-muted">Your declaration is attached to the requisition and recorded in the audit trail.</p><button type="submit" disabled={saving} className="rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-white hover:opacity-60 disabled:opacity-60">{saving ? 'Saving…' : 'Submit declaration'}</button></div></form>}</section>}

        {activeTab === 'matrix' && <form onSubmit={(event) => void submitEvaluation(event)} className="rounded-xl border border-line bg-panel p-4 sm:p-5"><div className="mb-4"><h3 className="m-0 text-base font-bold">Recommendation and submission</h3><p className="mb-0 mt-1 text-sm text-muted">Available after selecting a supplier bid, submitting a no-conflict declaration, and completing the scoring matrix.</p></div>{!selectedDeclaration ? <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200"><span className="flex items-center gap-2"><LuCircleAlert size={17}/>Complete your conflict declaration before evaluating.</span><button type="button" className="font-bold underline" onClick={() => setActiveTab('declaration')}>Declare now</button></div> : selectedDeclaration.status !== 'none' ? <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">Evaluation is disabled while your declaration is “{selectedDeclaration.status}”.</div> : null}<div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-semibold">Recommendation<Select value={recommendation} onChange={(event) => setRecommendation(event.target.value as typeof recommendation)} className="mt-1.5 w-full"><option value="award">Recommend award</option><option value="reject">Recommend rejection</option><option value="rebid">Recommend rebid</option></Select></label><label className="block text-sm font-semibold">Officer notes<Textarea value={evaluationNotes} onChange={(event) => setEvaluationNotes(event.target.value)} rows={2} placeholder="Optional supporting observations" className="mt-1.5 w-full" /></label></div><div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4"><p className={`m-0 text-sm ${combinedScore === null ? 'text-muted' : 'font-semibold text-content'}`}>{combinedScore === null ? 'Complete both matrices and make section weights total 100%.' : `Combined weighted score: ${combinedScore.toFixed(2)} / 100`}</p><button type="submit" disabled={saving || !selectedQuote || !selectedDeclaration || selectedDeclaration.status !== 'none' || combinedScore === null} className="rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">{saving ? 'Saving evaluation…' : 'Save evaluation'}</button></div></form>}
      </> : <section className="rounded-xl border border-line bg-panel px-4 py-12 text-center"><LuClipboardCheck className="mx-auto text-muted" size={28}/><h2 className="mb-0 mt-3 text-base font-bold">Select a requisition to begin</h2><p className="mb-0 mt-1 text-sm text-muted">Choose an approved requisition from the list to view its compliance and evaluation record.</p></section>}</div>}
  </DashboardPageLayout>;
}
