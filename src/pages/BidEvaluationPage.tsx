import { useEffect, useMemo, useState } from 'react';
import { LuCheck, LuCircleAlert, LuFolderOpen, LuRefreshCw } from 'react-icons/lu';
import type { CommitteeCriteriaPayload } from '../api/procurement/committee.ts';
import { evaluationsApi } from '../api/procurement/evaluations.ts';
import { solicitationsApi } from '../api/procurement/solicitations.ts';
import { AwardPanel } from '../components/procurement/AwardPanel.tsx';
import { CommitteePanel } from '../components/procurement/CommitteePanel.tsx';
import { BidsStep } from '../components/procurement/bidEvaluation/BidsStep.tsx';
import { ConflictDialog, type ConflictStatus } from '../components/procurement/bidEvaluation/ConflictDialog.tsx';
import { CriteriaStep } from '../components/procurement/bidEvaluation/CriteriaStep.tsx';
import { RecordDrawer } from '../components/procurement/bidEvaluation/RecordDrawer.tsx';
import { ScoreStep, type ScoringMode } from '../components/procurement/bidEvaluation/ScoreStep.tsx';
import { StartList } from '../components/procurement/bidEvaluation/StartList.tsx';
import { useBidEvaluationData } from '../components/procurement/bidEvaluation/useBidEvaluationData.ts';
import { WorkspaceSteps } from '../components/procurement/bidEvaluation/WorkspaceSteps.tsx';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { Badge, Button, EmptyState } from '../design-system/ui/index.ts';
import { formatDate } from '../lib/format/index.ts';
import {
  defaultCriteria,
  evaluationNotes,
  loadCriteria,
  loadScores,
  missingOfficerScores,
  nextStepFor,
  officerCriteriaProblems,
  rankBids,
  saveCriteria,
  saveScores,
  type EvaluationStep,
  type NextStep,
  type OfficerCriteria,
  type OfficerDecision,
  type OfficerScores,
} from '../lib/procurement/officerEvaluation.ts';
import { requestCode } from '../utils/recordCodes.ts';

/** Older entry points open a named section; they now map onto the four steps. */
export type BidEvaluationTab = 'quotes' | 'matrix' | 'technical' | 'financial' | 'documents' | 'history' | 'declaration' | 'committee' | 'award';
const stepForTab = (tab: BidEvaluationTab): EvaluationStep => tab === 'award' ? 'award' : tab === 'quotes' ? 'bids' : tab === 'technical' || tab === 'financial' ? 'criteria' : 'score';
const decisionLabel: Record<OfficerDecision, string> = { award: 'Recommend award', rebid: 'Rebid', reject: 'Reject all' };

function committeeCriteria(criteria: OfficerCriteria): CommitteeCriteriaPayload {
  return {
    technical_weight: criteria.technicalWeight,
    commercial_weight: criteria.financialWeight,
    deadline: null,
    criteria: criteria.rows.map((row) => ({ section: row.group === 'technical' ? 'technical' : 'commercial', name: row.name.trim(), weight: row.weight, guidance: row.auto ? 'Lowest price scores highest' : row.guidance.trim() })),
  };
}

export function BidEvaluationPage({ initialTab = 'matrix', initialRequisitionId = null, onCreatePurchaseOrder, onPrepareContract }: { initialTab?: BidEvaluationTab; initialRequisitionId?: number | null; onCreatePurchaseOrder?: (requisitionId: number) => void; onPrepareContract?: (requisitionId: number) => void } = {}) {
  const [selectedId, setSelectedId] = useState<number | null>(initialRequisitionId);
  // A section link opens the workspace only for a named requisition; without one the officer picks from the list.
  const [workspaceOpen, setWorkspaceOpen] = useState(initialTab !== 'matrix' && initialRequisitionId !== null);
  const [step, setStep] = useState<EvaluationStep>(stepForTab(initialTab));
  const data = useBidEvaluationData(selectedId);
  const { requisitions, evaluations, declarations, solicitations, quotesByRequisition } = data;
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [starting, setStarting] = useState(false);
  const [recordOpen, setRecordOpen] = useState(false);
  const [conflictFor, setConflictFor] = useState<EvaluationStep | null>(null);
  const [conflictSaving, setConflictSaving] = useState(false);
  const [conflictError, setConflictError] = useState('');
  const [criteria, setCriteria] = useState<OfficerCriteria>(defaultCriteria);
  const [scores, setScores] = useState<OfficerScores>({});
  const [mode, setMode] = useState<ScoringMode>(initialTab === 'committee' ? 'committee' : 'self');
  const [decision, setDecision] = useState<OfficerDecision>('award');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [scoreError, setScoreError] = useState('');
  const [awardSeed, setAwardSeed] = useState<{ quoteId: number | null; reason: string }>({ quoteId: null, reason: '' });

  useEffect(() => {
    // A link to a requisition that is not in the list (no longer approved, say) falls back to the list.
    if (data.loading || selectedId === null || requisitions.some((item) => item.id === selectedId)) return;
    setSelectedId(null); setWorkspaceOpen(false);
  }, [data.loading, requisitions, selectedId]);

  useEffect(() => {
    setNotice(''); setActionError(''); setScoreError(''); setReason(''); setDecision('award');
    if (selectedId === null) return;
    setCriteria(loadCriteria(selectedId) ?? defaultCriteria());
    setScores(loadScores(selectedId));
  }, [selectedId]);

  const selected = requisitions.find((item) => item.id === selectedId) ?? null;
  const solicitationFor = (id: number) => solicitations.find((item) => item.requisition === id && item.effective_status === 'CLOSED') ?? null;
  const solicitation = selectedId === null ? null : solicitationFor(selectedId);
  const quotes = useMemo(() => (selectedId === null ? undefined : quotesByRequisition[selectedId]) ?? [], [quotesByRequisition, selectedId]);
  const quotesLoading = Boolean(solicitation) && selectedId !== null && !(selectedId in quotesByRequisition) && !data.quotesError;
  const declaration = declarations.find((item) => item.requisition === selectedId);
  const selectedEvaluations = useMemo(() => evaluations.filter((item) => item.requisition === selectedId).sort((a, b) => new Date(b.evaluation_date).getTime() - new Date(a.evaluation_date).getTime()), [evaluations, selectedId]);
  // Read on every render, so a save in the Criteria step shows at once in the step bar and list.
  const storedCriteria = new Set(requisitions.filter((item) => loadCriteria(item.id) !== null).map((item) => item.id));

  const nextStep = (id: number): NextStep => nextStepFor({
    requisition: id,
    solicitation: solicitationFor(id),
    openSolicitation: solicitations.find((item) => item.requisition === id && item.effective_status === 'PUBLISHED') ?? null,
    quotes: quotesByRequisition[id],
    evaluations: evaluations.filter((item) => item.requisition === id),
    declaration: declarations.find((item) => item.requisition === id),
    hasCriteria: storedCriteria.has(id),
    closingLabel: (value) => formatDate(value),
  });

  const criteriaReady = officerCriteriaProblems(criteria).length === 0;
  const scoresStarted = Object.values(scores).some((value) => value.trim() !== '');
  const criteriaLocked = scoresStarted || selectedEvaluations.length > 0;
  const unopened = quotes.some((quote) => quote.status === 'SUBMITTED');
  const awarded = quotes.some((quote) => quote.status === 'AWARDED');
  const awardRecommended = selectedEvaluations.some((item) => item.recommendation === 'award');
  const missing = missingOfficerScores(criteria, scores, quotes);

  function goTo(next: EvaluationStep) {
    // The conflict check comes up the first time the officer goes to score or award.
    if ((next === 'score' || next === 'award') && !declaration && selected) { setConflictError(''); setConflictFor(next); return; }
    setStep(next);
  }

  function open(id: number, next: NextStep) {
    setSelectedId(id); setWorkspaceOpen(true); setRecordOpen(false);
    const target = next.step ?? 'bids';
    // Opening straight at Score or Award still asks the conflict question first, over the bids.
    const needsDeclaration = (target === 'score' || target === 'award') && !declarations.some((item) => item.requisition === id);
    setConflictError(''); setConflictFor(needsDeclaration ? target : null);
    setStep(needsDeclaration ? 'bids' : target);
  }

  async function startEvaluation() {
    if (!solicitation) return;
    setStarting(true); setActionError(''); setNotice('');
    try {
      const result = await solicitationsApi.startEvaluation(solicitation.id);
      setNotice(result.changed === 1 ? '1 bid moved to evaluation. The supplier has been notified.' : `${result.changed} bids moved to evaluation. The suppliers have been notified.`);
      data.reloadQuotes();
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'The bids could not be moved to evaluation.');
    } finally {
      setStarting(false);
    }
  }

  async function declare(input: { status: ConflictStatus; details: string }) {
    if (!selected) return;
    setConflictSaving(true); setConflictError('');
    try {
      const saved = await evaluationsApi.createDeclaration({ requisition: selected.id, ...input });
      data.setDeclarations((current) => [saved, ...current.filter((item) => item.id !== saved.id)]);
      if (input.status === 'none' && conflictFor) setStep(conflictFor);
      else setNotice('Your declaration was saved. You can’t score or award this requisition.');
      setConflictFor(null);
    } catch (reason) {
      setConflictError(reason instanceof Error ? reason.message : 'The declaration could not be saved.');
    } finally {
      setConflictSaving(false);
    }
  }

  function updateCriteria(next: OfficerCriteria) {
    setCriteria(next);
    if (selectedId !== null) saveCriteria(selectedId, next);
  }
  function updateScores(next: OfficerScores) {
    setScores(next);
    if (selectedId !== null) saveScores(selectedId, next);
  }

  async function saveEvaluation() {
    if (!selected) return;
    const ranked = rankBids(criteria, scores, quotes);
    const top = ranked[0] ?? null;
    if (missing > 0 || !top) { setScoreError(`Score every criterion for every bid first (${missing} missing).`); return; }
    if (!reason.trim()) { setScoreError('Give the reason for your recommendation.'); return; }
    setSaving(true); setScoreError(''); setNotice('');
    try {
      const saved = await evaluationsApi.createEvaluation({
        requisition: selected.id,
        criteria: `Scored side by side: ${criteria.rows.length} criteria, ${quotes.length} bids`,
        score: top.total.toFixed(2),
        recommendation: decision,
        notes: evaluationNotes(criteria, scores, quotes, decision, decision === 'award' ? top.quote : null, reason),
      });
      data.setEvaluations((current) => [saved, ...current]);
      setAwardSeed({ quoteId: decision === 'award' ? top.quote.id : null, reason: reason.trim() });
      if (decision === 'award') setStep('award');
      else setNotice(`Your evaluation was saved with the recommendation “${decisionLabel[decision]}”.`);
    } catch (reason) {
      setScoreError(reason instanceof Error ? reason.message : 'The evaluation could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  const scoreBlocker = declaration && declaration.status !== 'none'
    ? { text: `You declared “${declaration.status === 'recused' ? 'stepping aside' : 'a conflict'}” for this requisition, so you can’t score it.`, action: 'View record', onAction: () => setRecordOpen(true) }
    : !criteriaReady ? { text: 'Set the criteria and weights before scoring.', action: 'Go to criteria', onAction: () => setStep('criteria') }
      : quotes.length === 0 ? { text: 'There are no bids to score yet.', action: 'Go to bids', onAction: () => setStep('bids') }
        : null;

  const banners = <>
    {(data.error || actionError) && <div role="alert" className="flex items-start gap-2 rounded-card border border-danger-border bg-danger-bg p-3 text-sm text-danger-text"><LuCircleAlert aria-hidden="true" className="mt-0.5 shrink-0" />{actionError || data.error}</div>}
    {notice && <div role="status" className="flex items-center gap-2 rounded-card border border-success-border bg-success-bg p-3 text-sm text-success-text"><LuCheck aria-hidden="true" />{notice}</div>}
  </>;

  if (!workspaceOpen || !selected) {
    return <DashboardPageLayout className="bid-evaluation-page" eyebrow="Procurement · Evaluation" title="Bid Evaluation" description="Pick an approved requisition, then follow the steps."
      controls={<Button variant="outline" iconStart={<LuRefreshCw />} onClick={data.reload} loading={data.loading}>Refresh</Button>}>
      {banners}
      {workspaceOpen && !data.loading && !selected ? <EmptyState title="No approved requisitions" description="Approved requests appear here when they are ready for evaluation." />
        : <StartList requisitions={requisitions} loading={data.loading} bidCount={(id) => quotesByRequisition[id]?.length ?? null} nextStep={nextStep} onOpen={(item, next) => open(item.id, next)} />}
    </DashboardPageLayout>;
  }

  // The award starts from the evaluation: its top bid and its reason.
  const awardQuoteId = awardSeed.quoteId ?? rankBids(criteria, scores, quotes)[0]?.quote.id ?? null;
  const awardReason = awardSeed.reason || reason || (selectedEvaluations.find((item) => item.recommendation === 'award')?.notes.match(/^Reason: (.*)$/m)?.[1] ?? '');
  const facts = [requestCode(selected.id), selected.department_name, solicitation?.reference, solicitation ? `${quotes.length} ${quotes.length === 1 ? 'bid' : 'bids'}` : 'No closed RFQ', solicitation ? `Closed ${formatDate(solicitation.closing_at)}` : null].filter(Boolean).join(' · ');
  const doneSteps: EvaluationStep[] = [
    ...(quotes.length > 0 && !unopened ? ['bids' as const] : []),
    ...(criteriaReady && storedCriteria.has(selected.id) ? ['criteria' as const] : []),
    ...(selectedEvaluations.length > 0 ? ['score' as const] : []),
    ...(awarded ? ['award' as const] : []),
  ];

  return <DashboardPageLayout className="bid-evaluation-page"
    eyebrow="Procurement · Evaluation" back={{ label: 'Bid Evaluation', onClick: () => setWorkspaceOpen(false) }}
    title={selected.title} description={facts}
    controls={<>
      {declaration && <Badge tone={declaration.status === 'none' ? 'success' : 'warning'} icon={declaration.status === 'none' ? <LuCheck /> : <LuCircleAlert />}>{declaration.status === 'none' ? 'No conflict declared' : declaration.status === 'recused' ? 'Stepped aside' : 'Conflict declared'}</Badge>}
      <Button variant="outline" iconStart={<LuFolderOpen />} onClick={() => setRecordOpen(true)}>Record</Button>
    </>}>
    {banners}
    <WorkspaceSteps current={step} done={doneSteps} onSelect={goTo} states={{
      bids: quotes.length === 0 ? (solicitation ? 'None received' : 'Not closed') : unopened ? `${quotes.length} received` : 'Opened',
      criteria: criteriaLocked ? 'Locked' : storedCriteria.has(selected.id) ? `${criteria.rows.length} criteria` : 'Not set',
      score: selectedEvaluations[0] ? decisionLabel[selectedEvaluations[0].recommendation] : mode === 'committee' ? 'Committee' : scoresStarted ? 'In progress' : undefined,
      award: awarded ? 'Awarded' : awardRecommended ? 'Ready' : undefined,
    }} />

    {step === 'bids' && <BidsStep solicitation={solicitation} quotes={quotes} loading={quotesLoading} error={data.quotesError} starting={starting} onStart={() => void startEvaluation()} onNext={() => setStep('criteria')} />}
    {step === 'criteria' && <CriteriaStep criteria={criteria} locked={criteriaLocked} onChange={updateCriteria} onContinue={() => { if (selectedId !== null) saveCriteria(selectedId, criteria); goTo('score'); }} />}
    {step === 'score' && <ScoreStep mode={mode} onModeChange={setMode} criteria={criteria} scores={scores} onScoresChange={updateScores} quotes={quotes}
      decision={decision} onDecisionChange={setDecision} reason={reason} onReasonChange={setReason} saving={saving} error={scoreError} onSave={() => void saveEvaluation()}
      blocker={mode === 'self' ? scoreBlocker : declaration && declaration.status !== 'none' ? scoreBlocker : null}
      committee={<CommitteePanel solicitation={solicitation} initialCriteria={criteriaReady ? committeeCriteria(criteria) : undefined} onEditCriteria={() => goTo('criteria')} onRecommendationRecorded={data.reload} onOpenAward={() => goTo('award')} />} />}
    {step === 'award' && <AwardPanel key={`${selected.id}-${awardQuoteId ?? 'none'}-${awardReason ? 'reason' : ''}`} solicitation={solicitation} quotes={quotes} quotesLoading={quotesLoading} evaluations={selectedEvaluations} declaration={declaration}
      initialQuoteId={awardQuoteId} initialJustification={awardReason}
      onOpenTab={(tab) => tab === 'declaration' ? goTo('award') : setStep(tab === 'quotes' ? 'bids' : 'score')} onFinalized={data.reloadQuotes} onCreatePurchaseOrder={onCreatePurchaseOrder && (() => onCreatePurchaseOrder(selected.id))} onPrepareContract={onPrepareContract && (() => onPrepareContract(selected.id))} requestType={selected.request_type} />}

    <RecordDrawer open={recordOpen} onClose={() => setRecordOpen(false)} requisitionCode={requestCode(selected.id)} attachments={data.attachments} documentsLoading={data.documentsLoading} evaluations={selectedEvaluations} declaration={declaration} />
    <ConflictDialog open={conflictFor !== null} requisitionCode={requestCode(selected.id)} supplierNames={quotes.map((quote) => quote.supplier_name)} saving={conflictSaving} error={conflictError} onCancel={() => setConflictFor(null)} onSubmit={(input) => void declare(input)} />
  </DashboardPageLayout>;
}
