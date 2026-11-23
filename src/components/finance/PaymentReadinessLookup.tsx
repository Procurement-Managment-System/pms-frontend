import { useRef, useState } from 'react';
import { financeInvoicesApi, type PaymentReadiness } from '../../api/finance/invoices.ts';
import { Input } from '../../design-system/ui/index.ts';
import { formatMoney } from '../../lib/format/index.ts';

export function PaymentReadinessLookup({ onLookup }: { onLookup?: (id: string) => void }) {
  const [id, setId] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PaymentReadiness | null>(null);
  const [error, setError] = useState('');
  const pending = useRef(false);

  async function lookup() {
    if (pending.current || !/^[1-9]\d*$/.test(id)) return;
    pending.current = true;
    setBusy(true); setError(''); setResult(null); onLookup?.('');
    try {
      setResult(await financeInvoicesApi.readiness(id));
      onLookup?.(id);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not find this purchase order.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return <section className="grid min-w-0 gap-2 rounded-lg border border-line bg-panel p-3">
    <h3 className="font-semibold">Purchase order and payment totals</h3>
    <p className="text-sm text-muted">Enter the numeric purchase order ID to check its totals and invoices.</p>
    <div className="flex flex-wrap items-end gap-2">
      <label className="min-w-0">Purchase order ID<Input value={id} inputMode="numeric" disabled={busy}
        onChange={(event) => { setId(event.target.value.trim()); setError(''); setResult(null); onLookup?.(''); }} /></label>
      <button type="button" className="secondary-button" disabled={busy || !/^[1-9]\d*$/.test(id)}
        onClick={() => void lookup()}>{busy ? 'Checking…' : 'Check purchase order'}</button>
    </div>
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    {result && <>
      <dl className="grid gap-2 sm:grid-cols-2">
        {([
          ['Ordered', result.ordered_total], ['Received', result.received_value],
          ['Invoiced', result.invoiced_total_recorded], ['Verified invoices', result.invoiced_total_verified],
          ['Paid', result.paid_total], ['Remaining payable', result.remaining_payable],
        ] as const).map(([label, amount]) => <div key={label}><dt>{label}</dt><dd>{formatMoney(amount)}</dd></div>)}
      </dl>
      {result.valuation_warnings.map((warning) => <p key={warning} className="break-words text-sm">{warning}</p>)}
      <h4 className="font-semibold">Invoices for this order</h4>
      {result.invoices.length
        ? <ul className="grid gap-1">{result.invoices.map((invoice) =>
          <li key={invoice.id}>{invoice.invoice_number} · {formatMoney(invoice.amount)} · {invoice.status.toLowerCase().replaceAll('_', ' ')}</li>)}</ul>
        : <p>No invoices recorded for this order.</p>}
    </>}
  </section>;
}
