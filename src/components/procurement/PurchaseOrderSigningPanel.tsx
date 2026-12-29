import { emitToast } from '../../hooks/useToast.ts';
import { useEffect, useState } from 'react';
import { Button, Input } from '../../design-system/index.ts';
import { purchaseOrdersApi, type PurchaseOrderRecord } from '../../api/procurement/purchaseOrders.ts';

export function PurchaseOrderSigningPanel({ order, role, onChange }: { order: PurchaseOrderRecord; role: 'procurement' | 'cfo'; onChange: (order: PurchaseOrderRecord) => void }) {
  const [configured, setConfigured] = useState(false);
  const [signature, setSignature] = useState<File | null>(null);
  const [document, setDocument] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => { void purchaseOrdersApi.signatureStatus().then((result) => setConfigured(result.configured)).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Could not load signature.')); }, []);
  async function act(work: () => Promise<void>) {
    setBusy(true); setError(''); setNotice('');
    try { await work(); } catch (reason) { setError(reason instanceof Error ? reason.message : 'The action could not be completed.'); } finally { setBusy(false); }
  }
  const maySign = role === 'procurement'
    ? order.signing_state === 'UNSIGNED' && !order.requires_cfo_signature
    : order.signing_state === 'PENDING_CFO';
  const signingMessage = order.signing_state === 'SIGNED'
    ? order.delivery_status === 'SENT' ? 'Signed and sent to the supplier.' : order.delivery_status === 'FAILED' ? 'Signed, but supplier dispatch failed. Procurement can retry.' : 'Signed; supplier dispatch is processing.'
    : order.signing_state === 'PENDING_CFO'
      ? order.requires_cfo_signature ? 'Awaiting CFO signature. It is sent to the supplier as soon as the CFO signs.' : 'Awaiting CFO signature.'
      : order.requires_cfo_signature
        ? 'This order comes from a tender award, so the CFO must sign it before it is sent to the supplier.'
        : 'Choose who signs this order.';
  return <section className="space-y-3 rounded-lg border border-line bg-surface p-4" aria-label="Purchase order signing">
    <h3 className="m-0 text-sm font-bold">Purchase order document and signature</h3>
    <p className="m-0 text-xs text-muted">{signingMessage}</p>
    <Button variant="outline" disabled={busy} onClick={() => void act(async () => { await purchaseOrdersApi.downloadDocument(order); })}>Download PDF</Button>
    {role === 'procurement' && order.signing_state === 'UNSIGNED' && <>
      <Button variant="outline" disabled={busy} onClick={() => void act(async () => { await purchaseOrdersApi.downloadTemplate(order); })}>Download XLSX template</Button>
      <div className="grid gap-2"><label className="text-xs font-semibold">Upload completed order template<Input type="file" accept=".xlsx" onChange={(event) => setDocument(event.target.files?.[0] ?? null)} /></label><Button variant="outline" disabled={!document || busy} onClick={() => void act(async () => { if (!document) return; onChange(await purchaseOrdersApi.uploadDocument(order.id, document)); setNotice('Completed order uploaded.'); })}>Upload completed order</Button><small>Approved supplier, products and prices must remain unchanged.</small></div>
    </>}
    {maySign && <div className="grid gap-2"><label className="text-xs font-semibold">{configured ? 'Replace your saved signature' : 'Set up your signature'}<Input type="file" accept="image/png,image/jpeg" onChange={(event) => setSignature(event.target.files?.[0] ?? null)} /></label><Button variant="outline" disabled={!signature || busy} onClick={() => void act(async () => { if (!signature) return; await purchaseOrdersApi.saveSignature(signature); setConfigured(true); setNotice('Signature saved.'); })}>Save signature</Button><Button disabled={!configured || busy} onClick={() => void act(async () => {
      const signed = await purchaseOrdersApi.signing(order.id, 'sign');
      onChange(signed);
      if (role === 'cfo') {
        try {
          const refreshed = await purchaseOrdersApi.detail(order.id);
          onChange(refreshed);
          if (refreshed.delivery_status === 'SENT') emitToast('Purchase order signed and sent successfully.');
          setNotice(refreshed.delivery_status === 'SENT'
            ? 'Purchase order signed and sent to the supplier.'
            : refreshed.delivery_status === 'FAILED'
              ? `Purchase order signed, but supplier dispatch failed: ${refreshed.last_error || 'Procurement can retry dispatch.'}`
              : 'Purchase order signed. Supplier dispatch is still processing.');
        } catch {
          setNotice('Purchase order signed. Refresh the page to see its supplier dispatch status.');
        }
      } else {
        setNotice('Order signed.');
      }
    })}>Sign purchase order</Button></div>}
    {role === 'procurement' && order.signing_state === 'UNSIGNED' && <Button variant="outline" disabled={busy} onClick={() => void act(async () => { onChange(await purchaseOrdersApi.signing(order.id, 'request_cfo')); setNotice('Sent to the CFO for signing.'); })}>Send to CFO for signing</Button>}
    {notice && <p role="status" className="m-0 text-xs">{notice}</p>}{error && <p role="alert" className="m-0 text-xs text-danger">{error}</p>}
  </section>;
}
