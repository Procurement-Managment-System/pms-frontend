import { useRef, useState } from 'react';
import { ApiError } from '../../api/client.ts';
import { financeInvoicesApi, invoiceMatchMessages, type FinanceInvoice, type InvoiceDecision } from '../../api/finance/invoices.ts';
import { Dialog, Textarea } from '../../design-system/ui/index.ts';
import { formatDate, formatMoney } from '../../lib/format/index.ts';
import { invoiceMatchSummary, invoiceStatus } from '../../lib/finance/invoiceText.ts';
import { FinanceStatusBadge } from './FinanceStatusBadge.tsx';

function message(cause: unknown) {
  return cause instanceof Error ? cause.message : 'Could not complete this action. Try again.';
}

/**
 * One supplier invoice: its facts, the order/receipt match, and the verify, reject and hold
 * decisions. Shown inline under Finance's list, or as its own screen for the CFO.
 */
export function InvoiceDetails({ invoice, sourceLabel, onChanged, onClose, closeLabel = 'Close details', layout = 'panel' }: {
  invoice: FinanceInvoice;
  /** The order or contract the invoice is for, as the list shows it. */
  sourceLabel: string;
  /** Called with the saved invoice after a recheck or decision. */
  onChanged: (invoice: FinanceInvoice) => void;
  onClose?: () => void;
  closeLabel?: string;
  layout?: 'panel' | 'screen';
}) {
  const [decision, setDecision] = useState<InvoiceDecision | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const pending = useRef(false);

  async function run(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true); setError(''); setFieldErrors({});
    try { await action(); }
    catch (cause) {
      setError(message(cause));
      if (cause instanceof ApiError) setFieldErrors(cause.fieldErrors);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const canDecide = invoice.status === 'RECORDED' || invoice.status === 'ON_HOLD';
  const minReason = decision === 'verify' ? (invoice.match_status === 'MISMATCH' || fieldErrors.override_reason?.length) ? 10 : 0 : 1;
  const fieldError = (name: string) => fieldErrors[name]?.length
    ? <span role="alert" className="text-sm text-rose-700">{fieldErrors[name].join(' ')}</span> : null;
  const matchTone = invoice.match_status === 'MATCHED' ? 'border-success-border bg-success-bg text-success-text'
    : invoice.match_status === 'MISMATCH' ? 'border-danger-border bg-danger-bg text-danger-text' : 'border-line bg-panel text-muted';

  const facts: [string, string][] = [
    ['Supplier invoice number', invoice.invoice_number],
    ['Order or contract', sourceLabel],
    ['Invoice date', formatDate(invoice.invoice_date)],
    ['Due date', formatDate(invoice.due_date)],
    ['Amount', formatMoney(invoice.amount)],
    ['Tax amount', formatMoney(invoice.tax_amount)],
  ];

  return <section aria-label={`Invoice ${invoice.invoice_number}`} className={layout === 'panel'
    ? 'grid min-w-0 gap-3 rounded-lg border border-line bg-panel p-4' : 'grid min-w-0 gap-4'}>
    {layout === 'panel' && <h3 className="break-words font-semibold">Invoice {invoice.invoice_number}</h3>}
    {!decision && error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    <div className={layout === 'screen' ? 'grid min-w-0 gap-4 rounded-card border border-line bg-panel p-5' : 'grid min-w-0 gap-3'}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted">Status</span>
        <FinanceStatusBadge status={invoiceStatus[invoice.status]} />
      </div>
      <dl className="m-0 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {facts.map(([label, value]) => <div key={label} className="min-w-0">
          <dt className="text-xs text-muted">{label}</dt>
          <dd className="m-0 mt-1 break-words font-semibold">{value}</dd>
        </div>)}
      </dl>
    </div>
    <div className={`grid min-w-0 gap-1 rounded-card border p-4 text-sm ${matchTone}`}>
      <strong>{invoiceMatchSummary(invoice)}</strong>
      {invoiceMatchMessages(invoice.match_details).map((text, index) => (
        <p key={index + '-' + text} className="m-0 break-words">{text}</p>
      ))}
    </div>
    {invoice.decision_reason && <div className="grid gap-1 rounded-card border border-line bg-panel p-4 text-sm">
      <span className="text-xs text-muted">Decision reason</span>
      <p className="m-0 whitespace-pre-wrap break-words">{invoice.decision_reason}</p>
    </div>}
    <div className="flex flex-wrap gap-2">
      <button type="button" className="secondary-button" disabled={busy}
        onClick={() => void run(() => financeInvoicesApi.document(invoice.id, invoice.number + '-document'))}>Download invoice document</button>
      {canDecide && <>
        <button type="button" className="secondary-button" disabled={busy}
          onClick={() => void run(async () => { onChanged(await financeInvoicesApi.recheck(invoice.id)); })}>Check match again</button>
        {(['verify', 'reject', 'hold'] as const).map(action => <button key={action} type="button" className="secondary-button" disabled={busy} onClick={() => {
          setError(''); setFieldErrors({}); setReason(''); setDecision(action);
        }}>{action === 'verify' ? 'Verify invoice' : action === 'reject' ? 'Reject invoice' : 'Put invoice on hold'}</button>)}
      </>}
      {onClose && <button type="button" className="secondary-button" disabled={busy} onClick={onClose}>{closeLabel}</button>}
    </div>
    {decision && <Dialog open title={decision === 'verify' ? 'Verify invoice' : decision === 'reject' ? 'Reject invoice' : 'Put invoice on hold'}
      onClose={() => { if (!pending.current) setDecision(null); }}>
      <form className="grid gap-3" onSubmit={(event) => {
        event.preventDefault();
        if (reason.trim().length < minReason) return;
        void run(async () => {
          onChanged(await financeInvoicesApi.decide(invoice.id, decision, reason.trim()));
          setDecision(null);
        });
      }}>
        {minReason > 0 && <label>{minReason === 10 ? 'Reason for overriding the mismatch (at least 10 characters)' : 'Reason'}
          <Textarea rows={4} required maxLength={10000} value={reason} onChange={event => setReason(event.target.value)} />
        </label>}
        {fieldError('override_reason')}{fieldError('reason')}
        {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
        <button className="primary-button" disabled={busy || reason.trim().length < minReason}>{busy ? 'Saving…' : 'Confirm decision'}</button>
      </form>
    </Dialog>}
  </section>;
}
