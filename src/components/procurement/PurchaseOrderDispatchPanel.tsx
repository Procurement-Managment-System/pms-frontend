import { useEffect, useState } from 'react';
import { Button } from '../../design-system/index.ts';
import { purchaseOrdersApi, type PurchaseOrderRecord } from '../../api/procurement/purchaseOrders.ts';

type Recipient = { id: number; name: string; email: string; roles: Array<'store' | 'finance'> };
export function PurchaseOrderDispatchPanel({ order, onSend, busy }: { order: PurchaseOrderRecord; onSend: (recipients: number[]) => void; busy: boolean }) {
  const [users, setUsers] = useState<Recipient[]>([]);
  const [selected, setSelected] = useState<number[]>(order.distribution_recipient_ids || []);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => { void purchaseOrdersApi.recipients().then(setUsers).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Recipients could not be loaded.')).finally(() => setLoading(false)); }, []);
  const valid = (role: 'store' | 'finance') => users.some((user) => selected.includes(user.id) && user.roles.includes(role));
  return <section className="grid gap-3 rounded-lg border border-line bg-surface p-4" aria-label="Send signed purchase order">
    <h3 className="m-0 text-sm font-bold">Choose internal recipients</h3>
    <p className="m-0 text-xs text-muted">The supplier and CFO receive a signed copy. Select at least one store manager and one finance user.</p>
    {loading && <p role="status" className="m-0 text-xs text-muted">Loading recipients…</p>}
    {(['store', 'finance'] as const).map((role) => <fieldset key={role}><legend className="text-xs font-semibold">{role === 'store' ? 'Store managers' : 'Finance'}</legend>{users.filter((user) => user.roles.includes(role)).map((user) => <label key={user.id} className="flex gap-2 text-xs"><input type="checkbox" checked={selected.includes(user.id)} onChange={(event) => setSelected((current) => event.target.checked ? [...new Set([...current, user.id])] : current.filter((id) => id !== user.id))} />{user.name} · {user.email}</label>)}{!loading && !error && !users.some((user) => user.roles.includes(role)) && <p className="text-xs text-muted">No active {role === 'store' ? 'store manager' : 'finance user'} with an email is available.</p>}</fieldset>)}
    {error && <p role="alert" className="m-0 text-xs text-danger">{error}</p>}
    <Button disabled={busy || !valid('store') || !valid('finance')} onClick={() => onSend(selected)}>{busy ? 'Sending…' : order.delivery_status === 'FAILED' ? 'Retry sending signed order' : 'Send signed order'}</Button>
  </section>;
}
