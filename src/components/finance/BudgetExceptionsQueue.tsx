import { useEffect, useState } from 'react';
import { request } from '../../api/client.ts';
import '../../styles/budget-holder/item-budgets.css';
import { SearchableSelect } from '../../design-system/ui/index.ts';

type Queue = { requests: { id: number; title: string; department: string; request_type: string; reason: string }[];
  routes: { id: number; name: string; requisition_type: string }[] };

export function BudgetExceptionsQueue() {
  const [data, setData] = useState<Queue | null>(null);
  const [routes, setRoutes] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<number | null>(null);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    void request<Queue>('/api/requisitions/budget-exceptions/', { signal: controller.signal })
      .then((value) => { if (!controller.signal.aborted) setData(value); })
      .catch(() => { if (!controller.signal.aborted) setError('Could not load exception reviews.'); });
    return () => controller.abort();
  }, [revision]);
  if (!data?.requests.length && !error) return null;
  return <section className="item-budgets budget-exception-queue" aria-label="Budget exceptions"><header><h2>Exception review</h2><button type="button" onClick={() => { setError(''); setRevision((value) => value + 1); }}>Refresh</button></header>
    {error && <p role="alert">{error}</p>}
    <div className="item-budget-scroll"><table><thead><tr><th>Request</th><th>Reason</th><th>Exception route</th><th>Action</th></tr></thead><tbody>{data?.requests.map((item) => <tr key={item.id}>
      <td><strong>REQ-{String(item.id).padStart(4, '0')} · {item.title}</strong><small>{item.department}</small></td><td>{item.reason}</td>
      <td><SearchableSelect aria-label={`Exception route for REQ-${item.id}`} value={routes[item.id] || ''} onChange={(event) => setRoutes((current) => ({ ...current, [item.id]: event.target.value }))}><option value="">Choose route</option>{data.routes.filter((route) => route.requisition_type === 'any' || route.requisition_type === item.request_type).map((route) => <option key={route.id} value={route.id}>{route.name}</option>)}</SearchableSelect></td>
      <td><button type="button" disabled={busy !== null || !routes[item.id]} onClick={async () => {
        setBusy(item.id); setError('');
        try {
          await request(`/api/requisitions/${item.id}/authorize-exception/`, { method: 'POST', body: JSON.stringify({ workflow_route: Number(routes[item.id]), reason: item.reason }) });
          setRevision((value) => value + 1);
        } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not route this request.'); }
        finally { setBusy(null); }
      }}>{busy === item.id ? 'Sending…' : 'Send for review'}</button></td>
    </tr>)}</tbody></table></div></section>;
}
