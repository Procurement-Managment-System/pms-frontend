import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError } from '../../api/client.ts';
import { financeInvoicesApi, invoiceMatchMessages, type FinanceInvoice, type InvoiceDecision } from '../../api/finance/invoices.ts';
import { Dialog, Input, Textarea } from '../../design-system/ui/index.ts';
import { formatDate, formatMoney, todayInKampala } from '../../lib/format/index.ts';
import { DataTable } from '../data/index.ts';
import { PaymentReadinessLookup } from './PaymentReadinessLookup.tsx';
import { FinanceDocumentVerification } from './FinanceDocumentVerification.tsx';
import { FinanceStatusBadge } from './FinanceStatusBadge.tsx';

const invoiceStatus = { RECORDED: 'Recorded', VERIFIED: 'Verified', REJECTED: 'Rejected', ON_HOLD: 'On hold' };
function message(cause: unknown) {
  return cause instanceof Error ? cause.message : 'Could not complete this action. Try again.';
}

export function InvoiceVerificationWorkspace() {
  const [invoices, setInvoices] = useState<FinanceInvoice[]>([]);
  const [selected, setSelected] = useState<FinanceInvoice | null>(null);
  const [creating, setCreating] = useState(false);
  const [purchaseOrder, setPurchaseOrder] = useState('');
  const [decision, setDecision] = useState<InvoiceDecision | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const pending = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    void financeInvoicesApi.list(controller.signal)
      .then((items) => { if (!controller.signal.aborted) setInvoices(items); })
      .catch((cause: unknown) => { if (!controller.signal.aborted) setError(message(cause)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [revision]);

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

  function reload() {
    setLoading(true);
    setRevision(value => value + 1);
  }

  function record(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const file = data.get('document');
    if (!purchaseOrder) { setError('Check the purchase order ID first.'); return; }
    if (!(file instanceof File) || !file.size || file.size > 10 * 1024 * 1024 ||
        !/\.(pdf|jpe?g|png)$/i.test(file.name) ||
        (file.type && !['application/pdf', 'image/jpeg', 'image/png'].includes(file.type))) {
      setFieldErrors({ document: ['Choose a PDF, JPG or PNG file up to 10 MB.'] });
      return;
    }
    data.set('purchase_order', purchaseOrder);
    data.set('currency', 'UGX');
    for (const name of ['due_date', 'tax_amount']) if (!data.get(name)) data.delete(name);
    void run(async () => {
      setSelected(await financeInvoicesApi.record(data));
      setCreating(false);
      reload();
    });
  }

  const canDecide = selected?.status === 'RECORDED' || selected?.status === 'ON_HOLD';
  const minReason = decision === 'verify' ? (selected?.match_status === 'MISMATCH' || fieldErrors.override_reason?.length) ? 10 : 0 : 1;
  const fieldError = (name: string) => fieldErrors[name]?.length
    ? <span role="alert" className="text-sm text-rose-700">{fieldErrors[name].join(' ')}</span> : null;

  return <div className="grid min-w-0 gap-4">
    {!creating && !decision && error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    <DataTable label="Supplier invoices" rows={invoices} rowKey={invoice => invoice.id} loading={loading}
      minWidthClass="min-w-[560px]" empty={{ title: 'No supplier invoices recorded.' }}
      toolbar={<div className="flex flex-wrap gap-2">
        <button type="button" className="primary-button" disabled={busy} onClick={() => {
          setError(''); setFieldErrors({}); setPurchaseOrder(''); setCreating(true);
        }}>Record invoice</button>
        <button type="button" className="secondary-button" disabled={loading} onClick={() => { setError(''); reload(); }}>Refresh invoices</button>
      </div>}
      columns={[
        { key: 'number', header: 'Invoice number', cell: invoice => invoice.invoice_number },
        { key: 'order', header: 'Purchase order', cell: invoice => invoice.po_number },
        { key: 'date', header: 'Invoice date', cell: invoice => formatDate(invoice.invoice_date) },
        { key: 'amount', header: 'Amount', cell: invoice => formatMoney(invoice.amount) },
        { key: 'status', header: 'Status', cell: invoice => <FinanceStatusBadge status={invoiceStatus[invoice.status]}/> },
        { key: 'open', header: 'Action', cell: invoice => <button type="button" className="secondary-button" disabled={busy}
          onClick={() => void run(async () => { setSelected(await financeInvoicesApi.detail(invoice.id)); })}>View invoice</button> },
      ]}
    />
    {selected && <section className="grid min-w-0 gap-3 rounded-lg border border-line bg-panel p-4">
      <h3 className="break-words font-semibold">Invoice {selected.invoice_number}</h3>
      <p>{selected.po_number} · {invoiceStatus[selected.status]} · {formatMoney(selected.amount)}</p>
      <p>Due date: {formatDate(selected.due_date)}</p>
      <p>{selected.match_status === 'MATCHED' ? 'The invoice matches the order and receipts.' :
        selected.match_status === 'MISMATCH' ? 'The invoice does not match the order or receipts.' : 'Match not checked.'}</p>
      {invoiceMatchMessages(selected.match_details).map((text, index) => (
        <p key={index + '-' + text} className="break-words text-sm">{text}</p>
      ))}
      {selected.decision_reason && <p className="break-words text-sm">{selected.decision_reason}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="secondary-button" disabled={busy}
          onClick={() => void run(() => financeInvoicesApi.document(selected.id, selected.number + '-document'))}>Download invoice document</button>
        {canDecide && <>
          <button type="button" className="secondary-button" disabled={busy}
            onClick={() => void run(async () => { setSelected(await financeInvoicesApi.recheck(selected.id)); reload(); })}>Check match again</button>
          {(['verify', 'reject', 'hold'] as const).map(action => <button key={action} type="button" className="secondary-button" disabled={busy} onClick={() => {
            setError(''); setFieldErrors({}); setReason(''); setDecision(action);
          }}>{action === 'verify' ? 'Verify invoice' : action === 'reject' ? 'Reject invoice' : 'Put invoice on hold'}</button>)}
        </>}
        <button type="button" className="secondary-button" disabled={busy} onClick={() => setSelected(null)}>Close details</button>
      </div>
    </section>}
    {creating && <Dialog open title="Record invoice" onClose={() => { if (!pending.current) setCreating(false); }}>
      <form className="grid gap-3" onSubmit={record}>
        <PaymentReadinessLookup onLookup={setPurchaseOrder}/>
        {fieldError('purchase_order')}
        <label>Supplier invoice number<Input name="invoice_number" required maxLength={150} />{fieldError('invoice_number')}</label>
        <label>Invoice date<Input name="invoice_date" type="date" defaultValue={todayInKampala()} required />{fieldError('invoice_date')}</label>
        <label>Due date<Input name="due_date" type="date" />{fieldError('due_date')}</label>
        <label>Amount (UGX)<Input name="amount" type="number" min="0.01" step="0.01" required />{fieldError('amount')}</label>
        <label>Tax amount (UGX)<Input name="tax_amount" type="number" min="0" step="0.01" />{fieldError('tax_amount')}</label>
        <label>Invoice document<Input name="document" type="file" accept=".pdf,.jpg,.jpeg,.png" required />{fieldError('document')}</label>
        {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
        <button className="primary-button" disabled={busy || !purchaseOrder}>{busy ? 'Recording…' : 'Record invoice'}</button>
      </form>
    </Dialog>}
    {decision && selected && <Dialog open title={decision === 'verify' ? 'Verify invoice' : decision === 'reject' ? 'Reject invoice' : 'Put invoice on hold'}
      onClose={() => { if (!pending.current) setDecision(null); }}>
      <form className="grid gap-3" onSubmit={(event) => {
        event.preventDefault();
        if (reason.trim().length < minReason) return;
        void run(async () => {
          setSelected(await financeInvoicesApi.decide(selected.id, decision, reason.trim()));
          setDecision(null);
          reload();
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
    <FinanceDocumentVerification />
  </div>;
}
