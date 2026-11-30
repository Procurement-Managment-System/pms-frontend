import { useEffect, useState } from 'react';
import { Button } from '../../design-system/index.ts';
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
  const maySign = role === 'procurement' ? order.signing_state === 'UNSIGNED' : order.signing_state === 'PENDING_CFO';
  return <section className="space-y-3 rounded-lg border border-line bg-surface p-4" aria-label="Purchase order signing">
    <h3 className="m-0 text-sm font-bold">Purchase order document and signature</h3>
    <p className="m-0 text-xs text-muted">{order.signing_state === 'SIGNED' ? 'Signed and ready for distribution.' : order.signing_state === 'PENDING_CFO' ? 'Awaiting CFO signature.' : 'Choose who signs this order.'}</p>
    <Button variant="outline" disabled={busy} onClick={() => void act(async () => { await purchaseOrdersApi.downloadDocument(order); })}>Download order</Button>
    {role === 'procurement' && order.signing_state === 'UNSIGNED' && <div className="grid gap-2"><label className="text-xs font-semibold">Upload completed order template<input type="file" accept=".xlsx" onChange={(event) => setDocument(event.target.files?.[0] ?? null)} /></label><Button variant="outline" disabled={!document || busy} onClick={() => void act(async () => { if (!document) return; onChange(await purchaseOrdersApi.uploadDocument(order.id, document)); setNotice('Completed order uploaded.'); })}>Upload completed order</Button><small>Use the downloaded XLSX template. Approved supplier, products and prices must remain unchanged.</small></div>}
    {maySign && <div className="grid gap-2"><label className="text-xs font-semibold">{configured ? 'Replace your saved signature' : 'Set up your signature'}<input type="file" accept="image/png,image/jpeg" onChange={(event) => setSignature(event.target.files?.[0] ?? null)} /></label><Button variant="outline" disabled={!signature || busy} onClick={() => void act(async () => { if (!signature) return; await purchaseOrdersApi.saveSignature(signature); setConfigured(true); setNotice('Signature saved.'); })}>Save signature</Button><Button disabled={!configured || busy} onClick={() => void act(async () => { onChange(await purchaseOrdersApi.signing(order.id, 'sign')); setNotice('Order signed.'); })}>Sign purchase order</Button></div>}
    {role === 'procurement' && order.signing_state === 'UNSIGNED' && <Button variant="outline" disabled={busy} onClick={() => void act(async () => { onChange(await purchaseOrdersApi.signing(order.id, 'request_cfo')); setNotice('Sent to the CFO for signing.'); })}>Send to CFO for signing</Button>}
    {notice && <p role="status" className="m-0 text-xs">{notice}</p>}{error && <p role="alert" className="m-0 text-xs text-danger">{error}</p>}
  </section>;
}
