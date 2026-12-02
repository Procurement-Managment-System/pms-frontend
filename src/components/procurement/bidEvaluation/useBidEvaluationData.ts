import { useCallback, useEffect, useState } from 'react';
import { request } from '../../../api/client.ts';
import { evaluationsApi, type BidEvaluationRecord, type ConflictDeclarationRecord, type ProcurementSolicitationRecord, type SupplierQuoteRecord } from '../../../api/procurement/evaluations.ts';
import { requisitionsApi, type RequisitionAttachment, type RequisitionRecord } from '../../../api/requisitions/requisitions.ts';

type SessionResponse = { user: { id: string } | null };

/** Everything the bid evaluation page reads from the server, kept apart from what is on screen. */
export function useBidEvaluationData(selectedId: number | null) {
  const [requisitions, setRequisitions] = useState<RequisitionRecord[]>([]);
  const [evaluations, setEvaluations] = useState<BidEvaluationRecord[]>([]);
  const [declarations, setDeclarations] = useState<ConflictDeclarationRecord[]>([]);
  const [solicitations, setSolicitations] = useState<ProcurementSolicitationRecord[]>([]);
  /** Bids per requisition, for every approved requisition whose RFQ has closed. */
  const [quotesByRequisition, setQuotesByRequisition] = useState<Record<number, SupplierQuoteRecord[]>>({});
  const [quotesError, setQuotesError] = useState('');
  const [quotesVersion, setQuotesVersion] = useState(0);
  const [attachments, setAttachments] = useState<RequisitionAttachment[]>([]);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true); setError('');
    const [requisitionResult, evaluationResult, declarationResult, solicitationResult, sessionResult] = await Promise.allSettled([
      requisitionsApi.listAll(signal), evaluationsApi.listEvaluations(signal), evaluationsApi.listDeclarations(signal), evaluationsApi.listSolicitations(signal), request<SessionResponse>('/auth/session/', { signal }),
    ]);
    if (signal?.aborted) return;
    const problems: string[] = [];
    if (requisitionResult.status === 'fulfilled') setRequisitions(requisitionResult.value.filter((item) => item.status === 'APPROVED'));
    else problems.push('Approved requisitions could not be loaded.');
    if (evaluationResult.status === 'fulfilled') setEvaluations(evaluationResult.value);
    else problems.push('Evaluation history could not be loaded.');
    if (declarationResult.status === 'fulfilled') {
      const userId = sessionResult.status === 'fulfilled' ? sessionResult.value.user?.id : undefined;
      setDeclarations(userId ? declarationResult.value.filter((item) => String(item.declared_by) === userId) : declarationResult.value);
    } else problems.push('Conflict declarations could not be loaded.');
    if (solicitationResult.status === 'fulfilled') setSolicitations(solicitationResult.value);
    else problems.push('Solicitations could not be loaded.');
    setError(problems.join(' ')); setLoading(false);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  useEffect(() => {
    const controller = new AbortController();
    const approved = new Set(requisitions.map((item) => item.id));
    const closed = solicitations.filter((item) => item.effective_status === 'CLOSED' && approved.has(item.requisition));
    void Promise.all(closed.map(async (item) => {
      try { return [item.requisition, await evaluationsApi.listQuotes(item.id, controller.signal)] as const; }
      catch (reason) {
        if (!controller.signal.aborted && item.requisition === selectedId) setQuotesError(reason instanceof Error ? reason.message : 'The bids could not be loaded.');
        return null;
      }
    })).then((entries) => {
      if (controller.signal.aborted) return;
      setQuotesByRequisition(Object.fromEntries(entries.filter((entry): entry is readonly [number, SupplierQuoteRecord[]] => entry !== null)));
    });
    return () => controller.abort();
    // The selected requisition only decides where an error is shown; it does not reload the bids.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requisitions, solicitations, quotesVersion]);

  useEffect(() => {
    setAttachments([]); setQuotesError('');
    if (!selectedId) return;
    const controller = new AbortController();
    setDocumentsLoading(true);
    void requisitionsApi.listAttachments(selectedId, controller.signal)
      .then((items) => { if (!controller.signal.aborted) setAttachments(items); })
      .catch(() => { if (!controller.signal.aborted) setAttachments([]); })
      .finally(() => { if (!controller.signal.aborted) setDocumentsLoading(false); });
    return () => controller.abort();
  }, [selectedId]);

  return {
    requisitions, evaluations, setEvaluations, declarations, setDeclarations, solicitations,
    quotesByRequisition, quotesError, reloadQuotes: () => setQuotesVersion((value) => value + 1),
    attachments, documentsLoading, loading, error, reload: () => void load(),
  };
}
