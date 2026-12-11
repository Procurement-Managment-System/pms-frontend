import { useMemo, useState, type FormEvent } from 'react';
import { evaluationsApi, type SupplierQuoteNegotiation } from '../../api/procurement/evaluations.ts';
import { supplierPortalApi } from '../../api/supplierPortal.ts';
import { formatDateTime, formatMoney } from '../../lib/format/index.ts';
import { Input, Textarea } from '../../design-system/ui/index.ts';

type QuoteLine = { line_key: string; quantity: number; unit_price: string; line_total: string };
type Side = 'PROCUREMENT' | 'SUPPLIER';

export function SupplierQuoteNegotiationPanel({
  quoteId, amount, lines, initialHistory = [], side, canNegotiate = true, onPendingChange, originalAmount,
  unavailableMessage, onRefreshHistory,
}: {
  quoteId: number; amount: string; lines: QuoteLine[]; initialHistory?: SupplierQuoteNegotiation[];
  side: Side; canNegotiate?: boolean; onPendingChange?: (pending: boolean) => void; originalAmount?: string | null;
  unavailableMessage?: string;
  onRefreshHistory?: () => Promise<SupplierQuoteNegotiation[]>;
}) {
  const [history, setHistory] = useState(initialHistory);
  const initialPendingOffer = initialHistory[initialHistory.length - 1]?.action === 'OFFER' ? initialHistory[initialHistory.length - 1] : null;
  const [prices, setPrices] = useState<Record<string, string>>(() => Object.fromEntries(lines.map((line) => [line.line_key, initialPendingOffer?.lines?.find((item) => item.line_key === line.line_key)?.unit_price ?? line.unit_price])));
  const [totalOffer, setTotalOffer] = useState(initialPendingOffer?.amount ?? amount);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const lastEvent = history[history.length - 1];
  const pending = lastEvent?.action === 'OFFER' ? lastEvent : null;
  const canRespond = Boolean(pending && pending.actor !== side);
  const canSubmitOffer = side === 'PROCUREMENT'
    ? !pending || canRespond
    : canRespond;
  const waitingForProcurement = side === 'SUPPLIER' && !pending;
  const agreedEvent = [...history].reverse().find((event) => event.action === 'ACCEPTED');
  const negotiationLocked = !canNegotiate || Boolean(agreedEvent);
  const agreedOffer = agreedEvent ? [...history.slice(0, history.indexOf(agreedEvent))].reverse().find((event) => event.action === 'OFFER') : null;
  const calculatedTotal = useMemo(() => lines.reduce((sum, line) => sum + Number(prices[line.line_key] || 0) * line.quantity, 0), [lines, prices]);

  async function refreshHistory() {
    if (!onRefreshHistory) return;
    setRefreshing(true); setError(''); setNotice('');
    try {
      const latest = await onRefreshHistory();
      setHistory(latest);
      onPendingChange?.(latest[latest.length - 1]?.action === 'OFFER');
      setNotice('Negotiation history refreshed.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Negotiation history could not be refreshed.');
    } finally { setRefreshing(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!message.trim()) { setError('Add a note for the supplier.'); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      const payload = {
        action: 'OFFER' as const,
        amount: lines.length ? calculatedTotal.toFixed(2) : totalOffer,
        ...(lines.length ? { lines: lines.map((line) => ({ line_key: line.line_key, quantity: line.quantity, unit_price: prices[line.line_key] })) } : {}),
        message: message.trim(),
      };
      const saved = side === 'PROCUREMENT'
        ? await evaluationsApi.negotiateQuote(quoteId, payload)
        : await supplierPortalApi.negotiateQuotation(quoteId, payload);
      setHistory((current) => [...current, saved]);
      setMessage(''); setNotice('Offer sent.'); onPendingChange?.(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The offer could not be sent.');
    } finally { setBusy(false); }
  }

  async function respond(action: 'ACCEPTED' | 'DECLINED') {
    setBusy(true); setError(''); setNotice('');
    try {
      const payload = { action, message: action === 'ACCEPTED' ? 'Offer accepted.' : 'Offer declined.' };
      const saved = side === 'PROCUREMENT'
        ? await evaluationsApi.negotiateQuote(quoteId, payload)
        : await supplierPortalApi.negotiateQuotation(quoteId, payload);
      setHistory((current) => [...current, saved]);
      setNotice(action === 'ACCEPTED' ? 'Agreed price recorded. The quotation can continue to evaluation.' : 'Offer declined. You can make a counter-offer.');
      onPendingChange?.(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Your response could not be saved.');
    } finally { setBusy(false); }
  }

  return <section className="rounded-xl border border-line bg-panel p-4" aria-label="Supplier price negotiation">
    <header className="flex items-center justify-between gap-3"><h2 className="m-0 text-sm font-bold text-content">Price negotiation</h2>{onRefreshHistory && <button type="button" disabled={refreshing} onClick={() => void refreshHistory()} className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-content disabled:opacity-60">{refreshing ? 'Refreshing…' : 'Refresh history'}</button>}</header>
    {originalAmount && <p className="mb-0 mt-2 text-xs text-muted">Original supplier quotation: <strong className="text-content">{formatMoney(originalAmount)}</strong></p>}
    {agreedOffer && <p className="mt-2 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200">Agreed price: <strong>{formatMoney(agreedOffer.amount ?? amount)}</strong>. This price will be used in evaluation and the purchase order.</p>}
    {history.length === 0 && <p className="mb-0 mt-3 text-xs text-muted">{side === 'SUPPLIER' ? 'Your quotation has been submitted. The Procurement Officer will send an offer if they want to negotiate.' : 'No negotiation offers have been made for this quotation yet.'}</p>}
    {history.length > 0 && <ol className="my-3 grid list-none gap-2 p-0">{history.map((item) => <li key={item.id} className="rounded-lg border border-line bg-surface p-3">
      <p className="m-0 text-xs font-semibold uppercase tracking-wide text-muted">{item.actor === 'PROCUREMENT' ? 'Procurement' : 'Supplier'} · {item.action === 'OFFER' ? 'Offer' : item.action === 'ACCEPTED' ? 'Accepted' : 'Declined'} · {formatDateTime(item.created_at)}</p>
      {item.amount && <p className="mb-0 mt-1 text-xs font-bold text-content">{formatMoney(item.amount)}</p>}
      {item.lines?.length ? <ul className="my-2 grid list-none gap-1 p-0 text-xs text-muted">{item.lines.map((line) => <li key={line.line_key}>Item {line.line_key} · qty {line.quantity} · {formatMoney(line.unit_price)} each · line total {formatMoney(line.line_total)}</li>)}</ul> : null}
      <p className="mb-0 mt-1 whitespace-pre-wrap text-xs text-content">{item.message}</p>
    </li>)}</ol>}
    {negotiationLocked ? <p className="mb-0 mt-2 text-xs text-muted">{agreedOffer ? 'The price is agreed. Continue with evaluation.' : unavailableMessage ?? 'Negotiation is closed because evaluation has started.'}</p> : pending?.actor === side ? <p className="mb-0 mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">Waiting for the other party to respond to your offer.</p> : waitingForProcurement && history.length > 0 ? <p className="mb-0 mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">Waiting for the Procurement Officer to send the next offer.</p> : null}
    {error && <p role="alert" className="mt-3 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
    {notice && <p role="status" className="mt-3 text-xs text-emerald-700 dark:text-emerald-300">{notice}</p>}
    {!negotiationLocked && canRespond && <div className="mt-3 flex flex-wrap gap-2">
      <button type="button" disabled={busy} onClick={() => void respond('ACCEPTED')} className="rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-white disabled:opacity-60">Accept offer</button>
      <button type="button" disabled={busy} onClick={() => void respond('DECLINED')} className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-content disabled:opacity-60">Decline offer</button>
    </div>}
    {!negotiationLocked && canSubmitOffer && <form className="mt-4 space-y-3 border-t border-line pt-4" onSubmit={(event) => void submit(event)}>
      <h3 className="m-0 text-xs font-bold text-content">{canRespond ? 'Make a counter-offer' : 'Make an offer'}</h3>
      {lines.length ? <div className="grid gap-2 sm:grid-cols-2">{lines.map((line) => <label key={line.line_key} className="text-xs font-semibold text-content">Item {line.line_key} · qty {line.quantity}
        <Input required type="number" min="0.01" step="0.01" value={prices[line.line_key] ?? ''} onChange={(event) => setPrices((current) => ({ ...current, [line.line_key]: event.target.value }))} className="mt-1 w-full" />
      </label>)}</div> : <label className="block text-xs font-semibold text-content">Counter-offer amount
        <Input required type="number" min="0.01" step="0.01" value={totalOffer} onChange={(event) => setTotalOffer(event.target.value)} className="mt-1 w-full" />
      </label>}
      {lines.length > 0 && <p className="m-0 text-xs text-muted">Offer total: {formatMoney(calculatedTotal)}</p>}
      <label className="block text-xs font-semibold text-content">Message
        <Textarea required maxLength={5000} rows={3} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Explain the requested price adjustment or counter-offer." className="mt-1 w-full" />
      </label>
      <button type="submit" disabled={busy} className="rounded-lg border border-accent px-3 py-2 text-xs font-semibold text-accent hover:bg-accent hover:text-white disabled:opacity-60">{busy ? 'Sending…' : 'Send offer'}</button>
    </form>}
  </section>;
}
