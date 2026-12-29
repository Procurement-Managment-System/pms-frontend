import { useEffect, useMemo, useState } from 'react';
import {
  LuArrowRight,
  LuAward,
  LuCheck,
  LuCircleAlert,
  LuFileText,
  LuInfo,
  LuLock,
  LuPencil,
  LuRefreshCw,
} from 'react-icons/lu';
import { awardsApi, type AwardRecord } from '../../api/procurement/awards.ts';
import type {
  BidEvaluationRecord,
  ConflictDeclarationRecord,
  ProcurementSolicitationRecord,
  SupplierQuoteRecord,
} from '../../api/procurement/evaluations.ts';
import {
  AwardDraftForm,
  awardPrimary as primary,
  awardWarning as warning,
} from './award/AwardDraftForm.tsx';
import { AwardProgress, type AwardStage } from './award/AwardProgress.tsx';
import { AwardSummaryCard } from './award/AwardSummaryCard.tsx';
import { FinalizeAwardDialog } from './award/FinalizeAwardDialog.tsx';
import { Button } from '../../design-system/index.ts';
import { documentChoices, nextDocumentFor, nextDocumentWords } from '../../utils/nextDocument.ts';

export interface AwardPanelProps {
  /** The closed solicitation of the selected requisition, or null when none has closed yet. */
  solicitation: ProcurementSolicitationRecord | null;
  quotes: SupplierQuoteRecord[];
  quotesLoading?: boolean;
  /** Saved bid evaluations for the selected requisition. */
  evaluations: BidEvaluationRecord[];
  /** The current officer's conflict declaration for the requisition, if any. */
  declaration?: ConflictDeclarationRecord;
  onOpenTab: (tab: 'quotes' | 'matrix' | 'declaration') => void;
  /** Called after finalizing, so the page can reload quote statuses. */
  onFinalized?: () => void;
  /** Opens purchase order creation once an award is final. */
  onCreatePurchaseOrder?: () => void;
  /** Opens contract preparation once an award for services is final. */
  onPrepareContract?: () => void;
  /** The requisition's request type, which decides whether the award leads to a contract, an order or both. */
  requestType?: string | null;
  /** Pre-selects the bid the evaluation ranked first. */
  initialQuoteId?: number | null;
  /** Carries the evaluation's reason into the award justification. */
  initialJustification?: string;
}

const panel = 'rounded-xl border border-line bg-panel p-4 sm:p-5';

export function AwardPanel({
  solicitation,
  quotes,
  quotesLoading = false,
  evaluations,
  declaration,
  onOpenTab,
  onFinalized,
  onCreatePurchaseOrder,
  onPrepareContract,
  requestType,
  initialQuoteId = null,
  initialJustification = '',
}: AwardPanelProps) {
  const [awards, setAwards] = useState<AwardRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState<AwardRecord | null>(null);
  const [finalizeError, setFinalizeError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const solicitationId = solicitation?.id ?? null;

  const awardRecommendations = useMemo(
    () => evaluations.filter((item) => item.recommendation === 'award'),
    [evaluations],
  );
  const finalized = awards.find((item) => item.status === 'FINALIZED') ?? null;
  const drafts = awards.filter((item) => item.status === 'DRAFT');

  async function loadAwards(id: number, signal?: AbortSignal) {
    setLoading(true);
    setError('');
    try {
      const items = await awardsApi.list(id, signal);
      if (!signal?.aborted) setAwards(items);
    } catch (reason) {
      if (!signal?.aborted)
        setError(reason instanceof Error ? reason.message : 'Awards could not be loaded.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    setAwards([]);
    setNotice('');
    setError('');
    setShowForm(false);
    if (solicitationId === null) return;
    const controller = new AbortController();
    void loadAwards(solicitationId, controller.signal);
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [solicitationId]);

  async function finalize(award: AwardRecord, document?: 'PURCHASE_ORDER' | 'CONTRACT') {
    if (!solicitation) return;
    setSaving(true);
    setError('');
    setNotice('');
    setFinalizeError('');
    try {
      const saved = await awardsApi.finalize(solicitation.id, award.id, document);
      setAwards((current) => current.map((item) => (item.id === saved.id ? saved : item)));
      setNotice(
        `Award ${saved.reference} is final. The suppliers have been notified of the outcome.`,
      );
      setConfirming(null);
      onFinalized?.();
    } catch (reason) {
      // Like the approval dialogs: keep the dialog open and say what went wrong there.
      setFinalizeError(
        reason instanceof Error ? reason.message : 'The award could not be finalized.',
      );
      if (solicitationId !== null) void loadAwards(solicitationId);
    } finally {
      setSaving(false);
    }
  }

  const stage: AwardStage = finalized ? 'order' : drafts.length ? 'finalize' : 'choose';
  const next = nextDocumentFor(requestType, (finalized ?? drafts[0])?.next_document);
  const subtitle = finalized
    ? `The award is final. Prepare ${nextDocumentWords[next].sentence} next.`
    : drafts.length
      ? 'Your draft is saved. Finalize it to tell the suppliers the outcome.'
      : 'Choose the winning quotation, record the justification, then finalize the award.';
  const header = (
    <div className="flex items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        <span className="rounded-lg bg-accent-soft p-2 text-accent">
          <LuAward size={19} aria-hidden="true" />
        </span>
        <div>
          <h3 className="m-0 text-base font-bold">Award</h3>
          <p className="mb-0 mt-1 text-sm text-muted">{subtitle}</p>
        </div>
      </div>
      {solicitationId !== null && (
        <button
          type="button"
          aria-label="Refresh awards"
          className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-content hover:bg-surface disabled:opacity-50"
          onClick={() => void loadAwards(solicitationId)}
          disabled={loading}
        >
          <LuRefreshCw size={13} aria-hidden="true" />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      )}
    </div>
  );

  if (!solicitation)
    return (
      <section className={`${panel} space-y-4`}>
        {header}
        <p className="m-0 rounded-lg bg-surface p-4 text-sm text-muted">
          There is no closed RFQ or tender for this requisition yet. An award can be made after the
          closing date has passed and the bids have been evaluated.
        </p>
      </section>
    );

  const blocker = !declaration
    ? {
        text: 'Complete your conflict of interest declaration before making an award.',
        tab: 'declaration' as const,
        action: 'Declare now',
      }
    : declaration.status !== 'none'
      ? {
          text: `You cannot make this award because your declaration is “${declaration.status}”.`,
          tab: null,
          action: '',
        }
      : solicitation.invitation_mode !== 'DIRECT' && solicitation.kind !== 'DIRECT' && awardRecommendations.length === 0
        ? {
            text: 'Save an evaluation that recommends an award before choosing the winner.',
            tab: 'matrix' as const,
            action: 'Open evaluation',
          }
        : null;

  const takenQuoteIds = new Set(awards.map((item) => item.winning_quote));
  const freeQuotes = quotes.filter((quote) => !takenQuoteIds.has(quote.id)).length;
  const formOpen = !finalized && !blocker && (drafts.length === 0 || showForm);
  const cardProps = { quotes, evaluations, solicitationReference: solicitation.reference };

  return (
    <section className={`${panel} space-y-4`} aria-label="Award">
      {header}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"
        >
          <LuCircleAlert className="mt-0.5 shrink-0" size={16} />
          {error}
        </div>
      )}
      <p role="status" className="sr-only">
        {notice}
      </p>
      {loading && (
        <p role="status" className="m-0 text-sm text-muted">
          Loading awards…
        </p>
      )}
      {(finalized || drafts.length > 0 || !blocker) && <AwardProgress stage={stage} next={next} />}

      {finalized && (
        <AwardSummaryCard
          {...cardProps}
          award={finalized}
          note={
            <>
              <LuLock size={14} className="flex-none" aria-hidden="true" />
              Suppliers were notified. This award can no longer be changed.
            </>
          }
          action={
            <div className="flex flex-wrap gap-2">
              {next !== 'PURCHASE_ORDER' && onPrepareContract && (
                <button
                  type="button"
                  className={`${primary} inline-flex items-center justify-center gap-2`}
                  onClick={onPrepareContract}
                >
                  <LuFileText size={16} aria-hidden="true" />
                  Prepare contract
                  <LuArrowRight size={15} aria-hidden="true" />
                </button>
              )}
              {next === 'PURCHASE_ORDER' && onCreatePurchaseOrder && (
                <button
                  type="button"
                  className={`${primary} inline-flex items-center justify-center gap-2`}
                  onClick={onCreatePurchaseOrder}
                >
                  <LuFileText size={16} aria-hidden="true" />
                  Create purchase order
                  <LuArrowRight size={15} aria-hidden="true" />
                </button>
              )}
              {next === 'BOTH' && onCreatePurchaseOrder && (
                <Button variant="outline" iconStart={<LuFileText aria-hidden="true" />} onClick={onCreatePurchaseOrder}>
                  Create purchase order for the goods
                </Button>
              )}
            </div>
          }
        />
      )}

      {!finalized &&
        drafts.map((award) => (
          <AwardSummaryCard
            key={award.id}
            {...cardProps}
            award={award}
            note={
              <>
                <LuInfo size={14} className="flex-none" aria-hidden="true" />
                Finalizing tells the winner and every other supplier. It can’t be undone.
              </>
            }
            action={
              <button
                type="button"
                className={`${primary} inline-flex items-center justify-center gap-2`}
                disabled={saving || Boolean(blocker)}
                onClick={() => {
                  setFinalizeError('');
                  setConfirming(award);
                }}
              >
                <LuCheck size={16} aria-hidden="true" />
                Finalize award
              </button>
            }
          />
        ))}

      {!finalized && blocker && (
        <div role="alert" className={warning}>
          <span className="flex items-center gap-2">
            <LuCircleAlert size={16} />
            {blocker.text}
          </span>
          {blocker.tab && (
            <button
              type="button"
              className="font-bold underline"
              onClick={() => onOpenTab(blocker.tab!)}
            >
              {blocker.action}
            </button>
          )}
        </div>
      )}

      {!finalized && !blocker && drafts.length > 0 && !showForm && !quotesLoading && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
          {freeQuotes > 0 ? (
            <>
              <span>Changed your mind?</span>
              <button
                type="button"
                className="inline-flex items-center gap-1.5 font-semibold text-accent-ink hover:underline"
                onClick={() => setShowForm(true)}
              >
                <LuPencil size={14} aria-hidden="true" />
                Award a different supplier instead
              </button>
            </>
          ) : (
            <span>
              {quotes.length === 1
                ? 'Only one supplier bid, so there is nothing else to award.'
                : 'Every supplier that bid already has a draft award.'}
            </span>
          )}
        </div>
      )}

      {formOpen && (
        <AwardDraftForm
          key={solicitation.id}
          solicitationId={solicitation.id}
          quotes={quotes}
          quotesLoading={quotesLoading}
          awardRecommendations={awardRecommendations}
          takenQuoteIds={takenQuoteIds}
          hasDrafts={drafts.length > 0}
          initialQuoteId={drafts.length ? null : initialQuoteId}
          initialJustification={drafts.length ? '' : initialJustification}
          onOpenTab={onOpenTab}
          onCancel={() => setShowForm(false)}
          onSaved={(saved) => {
            setAwards((current) => [saved, ...current.filter((item) => item.id !== saved.id)]);
            setShowForm(false);
            setNotice(`Draft award ${saved.reference} saved. Finalize it to notify the suppliers.`);
          }}
        />
      )}

      <FinalizeAwardDialog
        {...cardProps}
        award={confirming}
        next={next}
        busy={saving}
        error={finalizeError}
        onCancel={() => setConfirming(null)}
        choices={documentChoices(requestType)}
        onConfirm={(award, document) => void finalize(award, document)}
      />
    </section>
  );
}
