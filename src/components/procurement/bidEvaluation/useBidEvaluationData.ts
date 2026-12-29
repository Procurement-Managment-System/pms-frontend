import { useCallback, useEffect, useState } from 'react';
import { request } from '../../../api/client.ts';
import { evaluationsApi, isDirectResponse, responsesReady, type BidEvaluationRecord, type ConflictDeclarationRecord, type ProcurementSolicitationRecord, type SupplierQuoteRecord } from '../../../api/procurement/evaluations.ts';
import { requisitionsApi, type RequisitionAttachment, type RequisitionRecord } from '../../../api/requisitions/requisitions.ts';

type SessionResponse = { user: { id: string } | null };

/** Everything the bid evaluation page reads from the server, kept apart from what is on screen. */
export function useBidEvaluationData(selectedId: number | null, direct = false) {
  const [requisitions, setRequisitions] = useState<RequisitionRecord[]>([]);
  const [evaluations, setEvaluations] = useState<BidEvaluationRecord[]>([]);
  const [declarations, setDeclarations] = useState<ConflictDeclarationRecord[]>([]);
  const [solicitations, setSolicitations] = useState<ProcurementSolicitationRecord[]>([]);
  const [officer, setOfficer] = useState<string>();
  const [quotesByDocument, setQuotesByDocument] = useState<Record<number, SupplierQuoteRecord[]>>({});
  const [quotesError, setQuotesError] = useState('');
  const [responsesLoading, setResponsesLoading] = useState(false);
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
      setOfficer(userId ? String(userId) : undefined);
      if (!userId) problems.push('Unable to confirm your officer account. Refresh before continuing.');
      setDeclarations(userId ? declarationResult.value.filter((item) => String(item.declared_by) === String(userId)) : []);
    } else problems.push('Conflict declarations could not be loaded.');
    if (solicitationResult.status === 'fulfilled') setSolicitations(solicitationResult.value.filter((item) =>
      isDirectResponse(item) === direct && responsesReady(item)
    ));
    else problems.push('Solicitations could not be loaded.');
    setError(problems.join(' ')); setLoading(false);
  }, [direct]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  useEffect(() => {
    const controller = new AbortController();
    const approved = new Set(requisitions.map((item) => item.id));
    const closed = solicitations.filter((item) => approved.has(item.requisition));
    setResponsesLoading(true);
    setQuotesError('');
    void Promise.allSettled(closed.map((item) => evaluationsApi.listQuotes(item.id, controller.signal)))
      .then((results) => {
        if (controller.signal.aborted) return;
        const bids: Record<number, SupplierQuoteRecord[]> = {};
        const failed: string[] = [];
        results.forEach((result, index) => {
          const doc = closed[index];
          if (result.status === 'fulfilled') bids[doc.id] = result.value;
          else failed.push(doc.reference);
        });
        setQuotesByDocument(bids);
        setResponsesLoading(false);
        if (failed.length) setQuotesError(`Could not load responses for ${failed.join(', ')}. Refresh to retry.`);
      });
    return () => controller.abort();
  }, [requisitions, solicitations, quotesVersion]);

  useEffect(() => {
    setAttachments([]);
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
    setCommitteeAssigned: (id: number, assigned: boolean) => setSolicitations((current) =>
      current.map((doc) => doc.id === id ? { ...doc, committee_assigned: assigned } : doc)),
    officer, responsesLoading, quotesByDocument, quotesError, reloadQuotes: () => setQuotesVersion((value) => value + 1),
    attachments, documentsLoading, loading, error, reload: () => void load(),
  };
}
