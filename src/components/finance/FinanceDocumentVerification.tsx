import { useEffect, useState } from 'react';
import { financeInvoicesApi, type FinanceDocument } from '../../api/finance/invoices.ts';
import { FinanceDecisionDialog } from './FinanceDecisionDialog.tsx';
import { ApiError } from '../../api/client.ts';

export function FinanceDocumentVerification() {
  const [items, setItems] = useState<FinanceDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<{ id: number; decision: 'approve' | 'reject' } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void financeInvoicesApi.documents(controller.signal)
      .then((result) => { if (!controller.signal.aborted) setItems(result); })
      .catch((cause: unknown) => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Could not load documents.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  return <section className="grid gap-2 rounded-lg border border-line bg-panel p-4">
    <h3 className="font-semibold">Verify purchase request documents</h3>
    {error && <p role="alert">{error}</p>}
    {loading ? <p role="status">Loading documents…</p> : !error && !items.length && <p>No documents to review.</p>}
    {items.map(item => <article key={item.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-2">
      <div className="min-w-0 break-words"><strong>{item.original_name}</strong><p>{item.requisition_title} · {item.verification_status}</p>
        {item.verification_comment && <p>{item.verification_comment}</p>}</div>
      {item.verification_status === 'pending' && <div className="flex flex-wrap gap-2">
        <button type="button" className="secondary-button" onClick={() => setSelected({ id: item.id, decision: 'approve' })}>Verify document</button>
        <button type="button" className="secondary-button" onClick={() => setSelected({ id: item.id, decision: 'reject' })}>Reject document</button>
      </div>}
    </article>)}
    {selected && <FinanceDecisionDialog decision={selected.decision}
      title={selected.decision === 'approve' ? 'Verify document' : 'Reject document'}
      confirmationText="Confirm that you want to verify this purchase request document."
      onClose={() => setSelected(null)} onConfirm={async (reason) => {
        try {
          const updated = await financeInvoicesApi.decideDocument(selected.id, selected.decision === 'approve' ? 'verified' : 'rejected', reason);
          setItems(current => current.map(item => item.id === updated.id ? updated : item));
        } catch (cause) {
          if (cause instanceof ApiError && cause.fieldErrors.comment) {
            throw new ApiError(cause.message, cause.status, { reason: cause.fieldErrors.comment });
          }
          throw cause;
        }
      }}/>}
  </section>;
}
