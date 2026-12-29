import { useState } from 'react';
import { LuCheck, LuCircleAlert, LuFolderOpen, LuRefreshCw } from 'react-icons/lu';
import type { CommitteeCriteriaPayload } from '../api/procurement/committee.ts';
import type { RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { ChoiceCards } from '../components/procurement/bidEvaluation/ChoiceCards.tsx';
import { evaluationsApi, type ProcurementSolicitationRecord, type BidEvaluationRecord } from '../api/procurement/evaluations.ts';
import { solicitationsApi } from '../api/procurement/solicitations.ts';
import { AwardPanel } from '../components/procurement/AwardPanel.tsx';
import { CommitteePanel } from '../components/procurement/CommitteePanel.tsx';
import { BidsStep } from '../components/procurement/bidEvaluation/BidsStep.tsx';
import { ConflictDialog, type ConflictStatus } from '../components/procurement/bidEvaluation/ConflictDialog.tsx';
import { CriteriaStep } from '../components/procurement/bidEvaluation/CriteriaStep.tsx';
import { RecordDrawer } from '../components/procurement/bidEvaluation/RecordDrawer.tsx';
import { ScoreStep, type ScoringMode } from '../components/procurement/bidEvaluation/ScoreStep.tsx';
import { StartList, type ResponseRow } from '../components/procurement/bidEvaluation/StartList.tsx';
import { useBidEvaluationData } from '../components/procurement/bidEvaluation/useBidEvaluationData.ts';
import { WorkspaceSteps } from '../components/procurement/bidEvaluation/WorkspaceSteps.tsx';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { Badge, Button } from '../design-system/ui/index.ts';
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

type EvaluationProps = {
  initialTab?: BidEvaluationTab;
  initialRequisitionId?: number | null;
  onCreatePurchaseOrder?: (requisitionId: number) => void;
  onPrepareContract?: (requisitionId: number) => void;
  direct?: boolean;
  query?: string;
};

function preparedCriteria(doc: ProcurementSolicitationRecord): OfficerCriteria | null {
  const brief = doc.document;
  if (doc.kind !== 'RFP' || !brief?.criteria?.length || !brief.quality_weight) return null;
  const technical = brief.criteria.map((entry, index) => ({
    ...defaultCriteria().rows[0], key: `brief-${index}`, name: entry.name,
    weight: String(Number(entry.weight) * 100 / Number(brief.quality_weight)),
  }));
  return {
    technicalWeight: String(brief.quality_weight), financialWeight: String(brief.price_weight ?? 0),
    rows: [...technical, ...defaultCriteria().rows.filter((row) => row.auto)],
  };
}

export function BidEvaluationPage(props: EvaluationProps = {}) {
  const { direct = false, initialRequisitionId = null, initialTab = 'matrix' } = props;
  const [documentId, setDocumentId] = useState<number | null>(null);
  const [useLink, setUseLink] = useState(initialRequisitionId !== null && initialTab !== 'matrix');
  const [requestId, setRequestId] = useState(initialRequisitionId);
  const data = useBidEvaluationData(requestId, direct);
  const { requisitions, evaluations, declarations, solicitations, quotesByDocument } = data;
  const rows: ResponseRow[] = [];
  const history = (doc: ProcurementSolicitationRecord) => evaluations.filter((item) =>
    item.solicitation === doc.id || (!item.solicitation && item.requisition === doc.requisition &&
      solicitations.filter((other) => other.requisition === doc.requisition).length === 1));
  const draftKey = (id: number) => `${data.officer}:document:${id}`;
  for (const doc of solicitations) {
    const quotes = quotesByDocument[doc.id];
    if (!quotes?.length || !requisitions.some((item) => item.id === doc.requisition)) continue;
    const done = quotes.some((quote) => quote.status === 'AWARDED');
    const next: NextStep = direct ? {
      step: 'award', group: done ? 'done' : 'mine', label: done ? 'Awarded' : 'Choose document', tone: done ? 'success' : 'brand',
    } : nextStepFor({
      requisition: doc.requisition, solicitation: doc, openSolicitation: null, quotes,
      evaluations: history(doc), declaration: declarations.find((item) => item.requisition === doc.requisition),
      hasCriteria: !!loadCriteria(draftKey(doc.id)) || !!preparedCriteria(doc), closingLabel: (value) => formatDate(value),
    });
    rows.push({ document: doc, quotes, next });
  }
  const linked = rows.filter((row) => row.document.requisition === initialRequisitionId);
  const current = useLink && linked.length === 1 ? linked[0] : rows.find((row) => row.document.id === documentId);
  const selected = requisitions.find((item) => item.id === current?.document.requisition);
  const error = data.error || data.quotesError;
  if (current && selected && data.officer && !data.error) {
    return <EvaluationWorkspace key={draftKey(current.document.id)} {...props} data={data} selected={selected}
      row={current} selectedEvaluations={history(current.document)} storage={draftKey(current.document.id)}
      initialStep={useLink ? stepForTab(initialTab) : current.next.step ?? 'bids'}
      onBack={() => { setUseLink(false); setDocumentId(null); setRequestId(null); }} />;
  }
  const list = <>
    {error && <p role="alert" className="text-danger-text">{error}</p>}
    <StartList rows={rows} loading={data.loading || data.responsesLoading} direct={direct} query={props.query}
      onOpen={({ document }) => { setUseLink(false); setDocumentId(document.id); setRequestId(document.requisition); }} />
  </>;
  return direct ? list : <DashboardPageLayout className="bid-evaluation-page" eyebrow="Procurement" title="Bid Evaluation"
    description="Review restricted and open tenders. Direct responses are under Purchase Orders."
    controls={<Button variant="outline" iconStart={<LuRefreshCw />} onClick={data.reload} loading={data.loading}>Refresh</Button>}>
    {list}
  </DashboardPageLayout>;
}

function EvaluationWorkspace({ data, selected, row, selectedEvaluations, storage, initialStep, initialTab, direct,
  onBack, onCreatePurchaseOrder, onPrepareContract }: EvaluationProps & {
    data: ReturnType<typeof useBidEvaluationData>;
    selected: RequisitionRecord;
    row: ResponseRow;
    selectedEvaluations: BidEvaluationRecord[];
    storage: string;
    initialStep: EvaluationStep;
    onBack: () => void;
  }) {
  const { document: solicitation, quotes } = row;
  const { declarations } = data;
  const declaration = declarations.find((item) => item.requisition === selected.id);
  const brief = preparedCriteria(solicitation);
  const [step, setStep] = useState<EvaluationStep>(initialStep);
  const [criteria, setCriteria] = useState<OfficerCriteria>(() => loadCriteria(storage) ?? brief ?? defaultCriteria());
  const [scores, setScores] = useState<OfficerScores>(() => loadScores(storage));
  const hasCriteria = !!brief || !!loadCriteria(storage);
  const quotesLoading = data.responsesLoading;
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [starting, setStarting] = useState(false);
  const [recordOpen, setRecordOpen] = useState(false);
  const [conflictFor, setConflictFor] = useState<EvaluationStep | null>(
    !direct && !declaration && (initialStep === 'score' || initialStep === 'award') ? initialStep : null,
  );
  const [conflictSaving, setConflictSaving] = useState(false);
  const [conflictError, setConflictError] = useState('');
  const [mode, setMode] = useState<ScoringMode>(initialTab === 'committee' ? 'committee' : 'self');
  const [decision, setDecision] = useState<OfficerDecision>('award');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [scoreError, setScoreError] = useState('');
  const [awardSeed, setAwardSeed] = useState<{ quoteId: number | null; reason: string }>({ quoteId: null, reason: '' });

  const criteriaReady = officerCriteriaProblems(criteria).length === 0;
  const scoresStarted = Object.values(scores).some((value) => value.trim() !== '');
  const criteriaLocked = !!brief || scoresStarted || selectedEvaluations.length > 0;
  const unopened = quotes.some((quote) => quote.status === 'SUBMITTED');
  const awarded = quotes.some((quote) => quote.status === 'AWARDED');
  const awardRecommended = selectedEvaluations.some((item) => item.recommendation === 'award');
  const missing = missingOfficerScores(criteria, scores, quotes);

  function goTo(next: EvaluationStep) {
    // The conflict check comes up the first time the officer goes to score or award.
    if ((next === 'score' || next === 'award') && !declaration && selected) { setConflictError(''); setConflictFor(next); return; }
    setStep(next);
  }

  async function startEvaluation() {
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
    saveCriteria(storage, next);
  }
  function updateScores(next: OfficerScores) {
    setScores(next);
    saveScores(storage, next);
  }

  async function saveEvaluation() {
    const ranked = rankBids(criteria, scores, quotes);
    const top = ranked[0] ?? null;
    if (missing > 0 || !top) { setScoreError(`Score every criterion for every bid first (${missing} missing).`); return; }
    if (!reason.trim()) { setScoreError('Give the reason for your recommendation.'); return; }
    setSaving(true); setScoreError(''); setNotice('');
    try {
      const saved = await evaluationsApi.createEvaluation({
        requisition: selected.id, solicitation: solicitation.id,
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

  const scoreBlocker = unopened ? { text: 'Open the bids before scoring.', action: 'Go to bids', onAction: () => setStep('bids') } : !declaration ? { text: 'Declare any conflict of interest first.', action: 'Declare now', onAction: () => goTo('score') } : declaration && declaration.status !== 'none'
    ? { text: `You declared “${declaration.status === 'recused' ? 'stepping aside' : 'a conflict'}” for this requisition, so you can’t score it.`, action: 'View record', onAction: () => setRecordOpen(true) }
    : !criteriaReady ? { text: 'Set the criteria and weights before scoring.', action: 'Go to criteria', onAction: () => setStep('criteria') }
      : quotes.length === 0 ? { text: 'There are no bids to score yet.', action: 'Go to bids', onAction: () => setStep('bids') }
        : null;

  const banners = <>
    {(data.error || actionError) && <div role="alert" className="flex items-start gap-2 rounded-card border border-danger-border bg-danger-bg p-3 text-sm text-danger-text"><LuCircleAlert aria-hidden="true" className="mt-0.5 shrink-0" />{actionError || data.error}</div>}
    {notice && <div role="status" className="flex items-center gap-2 rounded-card border border-success-border bg-success-bg p-3 text-sm text-success-text"><LuCheck aria-hidden="true" />{notice}</div>}
  </>;

  // The award starts from the evaluation: its top bid and its reason.
  const awardQuoteId = awardSeed.quoteId ?? (direct ? quotes[0]?.id : rankBids(criteria, scores, quotes)[0]?.quote.id) ?? null;
  const awardReason = awardSeed.reason || reason || (selectedEvaluations.find((item) => item.recommendation === 'award')?.notes.match(/^Reason: (.*)$/m)?.[1] ?? '');
  const facts = [requestCode(selected.id), selected.department_name, solicitation.reference, direct ? quotes[0]?.supplier_name : `Closed ${formatDate(solicitation.closing_at)}`].filter(Boolean).join(' · ');
  const doneSteps: EvaluationStep[] = [
    ...(quotes.length > 0 && !unopened ? ['bids' as const] : []),
    ...(criteriaReady && hasCriteria ? ['criteria' as const] : []),
    ...(selectedEvaluations.length > 0 ? ['score' as const] : []),
    ...(awarded ? ['award' as const] : []),
  ];

  return <DashboardPageLayout className="bid-evaluation-page"
    eyebrow="Procurement · Evaluation" back={{ label: direct ? 'Direct responses' : 'Bid Evaluation', onClick: onBack }}
    title={selected.title} description={facts}
    controls={<>
      {declaration && <Badge tone={declaration.status === 'none' ? 'success' : 'warning'} icon={declaration.status === 'none' ? <LuCheck /> : <LuCircleAlert />}>{declaration.status === 'none' ? 'No conflict declared' : declaration.status === 'recused' ? 'Stepped aside' : 'Conflict declared'}</Badge>}
      <Button variant="outline" iconStart={<LuFolderOpen />} onClick={() => setRecordOpen(true)}>Record</Button>
    </>}>
    {banners}
    {!direct && !awarded && step !== 'award' && <ChoiceCards label="Evaluation method" value={mode} onValueChange={setMode} options={[
      { value: 'self', title: 'Evaluate myself', description: 'Compare and score the supplier responses.' },
      { value: 'committee', title: 'Assign evaluation committee', description: 'Invite members by email to score independently.' },
    ]} />}
    {!direct && <WorkspaceSteps current={step} done={doneSteps} onSelect={goTo} states={{
      bids: quotes.length === 0 ? (solicitation ? 'None received' : 'Not closed') : unopened ? `${quotes.length} received` : 'Opened',
      criteria: criteriaLocked ? 'Locked' : hasCriteria ? `${criteria.rows.length} criteria` : 'Not set',
      score: selectedEvaluations[0] ? decisionLabel[selectedEvaluations[0].recommendation] : mode === 'committee' ? 'Committee' : scoresStarted ? 'In progress' : undefined,
      award: awarded ? 'Awarded' : awardRecommended ? 'Ready' : undefined,
    }} />}

    {(direct || step === 'bids') && <BidsStep direct={direct} solicitation={solicitation} quotes={quotes} loading={quotesLoading} error="" starting={starting} onStart={() => void startEvaluation()} onNext={() => criteriaReady && (brief || mode === 'committee') ? goTo('score') : setStep('criteria')} />}
    {step === 'criteria' && <CriteriaStep criteria={criteria} locked={criteriaLocked} onChange={updateCriteria} onContinue={() => { saveCriteria(storage, criteria); goTo('score'); }} />}
    {step === 'score' && <ScoreStep mode={mode} criteria={criteria} scores={scores} onScoresChange={updateScores} quotes={quotes}
      decision={decision} onDecisionChange={setDecision} reason={reason} onReasonChange={setReason} saving={saving} error={scoreError} onSave={() => void saveEvaluation()}
      blocker={scoreBlocker}
      committee={<CommitteePanel solicitation={solicitation} initialCriteria={criteriaReady ? committeeCriteria(criteria) : undefined} onEditCriteria={() => goTo('criteria')} onRecommendationRecorded={data.reload} onOpenAward={() => goTo('award')} />} />}
    {step === 'award' && <AwardPanel key={`${selected.id}-${awardQuoteId ?? 'none'}-${awardReason ? 'reason' : ''}`} solicitation={solicitation} quotes={quotes} quotesLoading={quotesLoading} evaluations={selectedEvaluations} declaration={declaration}
      initialQuoteId={awardQuoteId} initialJustification={awardReason}
      onOpenTab={(tab) => tab === 'declaration' ? goTo('award') : !direct && setStep(tab === 'quotes' ? 'bids' : 'score')} onFinalized={data.reloadQuotes} onCreatePurchaseOrder={onCreatePurchaseOrder && (() => onCreatePurchaseOrder(selected.id))} onPrepareContract={onPrepareContract && (() => onPrepareContract(selected.id))} requestType={selected.request_type} />}

    <RecordDrawer open={recordOpen} onClose={() => setRecordOpen(false)} requisitionCode={requestCode(selected.id)} attachments={data.attachments} documentsLoading={data.documentsLoading} evaluations={selectedEvaluations} declaration={declaration} />
    <ConflictDialog open={conflictFor !== null} requisitionCode={requestCode(selected.id)} supplierNames={quotes.map((quote) => quote.supplier_name)} saving={conflictSaving} error={conflictError} onCancel={() => setConflictFor(null)} onSubmit={(input) => void declare(input)} />
  </DashboardPageLayout>;
}
