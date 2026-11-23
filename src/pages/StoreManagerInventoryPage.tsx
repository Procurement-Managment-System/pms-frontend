import { useEffect, useRef, useState } from 'react';
import { ApiError } from '../api/client.ts';
import { storesStockApi, stockShortageMessage, type StockAdjustment, type StockIssue, type StockItem, type StockMovement } from '../api/stores/stock.ts';
import { DataTable } from '../components/data/index.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { Dialog, Input, Select, Textarea } from '../design-system/ui/index.ts';
import { formatDateTime, formatMoney } from '../lib/format/index.ts';
import '../styles/storeManagerInventory.css';

function errorMessage(cause: unknown) {
  if (cause instanceof ApiError) {
    const shortage = stockShortageMessage(cause.body);
    if (shortage) return shortage;
    const fields = Object.values(cause.fieldErrors).flat();
    if (fields.length) return fields.join(' ');
  }
  return cause instanceof Error ? cause.message : 'Could not complete this action. Try again.';
}

export function StoreManagerInventoryPage() {
  const [issueItems, setIssueItems] = useState<StockItem[]>([]);
  const [items, setItems] = useState<StockItem[]>([]);
  const [issues, setIssues] = useState<StockIssue[]>([]);
  const [departments, setDepartments] = useState<{ id: number; name: string }[]>([]);
  const [query, setQuery] = useState({ q: '', low: false });
  const [tab, setTab] = useState<'stock' | 'issues'>('stock');
  const [revision, setRevision] = useState(0);
  const [item, setItem] = useState<StockItem | null>(null);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [issue, setIssue] = useState<StockIssue | null>(null);
  const [dialog, setDialog] = useState<'issue' | 'adjust' | null>(null);
  const [lines, setLines] = useState(1);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const pending = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const load = tab === 'stock'
      ? storesStockApi.items(query.q, query.low, signal).then(rows => { if (!signal.aborted) setItems(rows); })
      : storesStockApi.issues(signal).then(rows => { if (!signal.aborted) setIssues(rows); });
    void load.catch((cause: unknown) => { if (!signal.aborted) setError(errorMessage(cause)); })
      .finally(() => { if (!signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [tab, query, revision]);

  async function run(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true); setError(''); setNotice('');
    try { await action(); }
    catch (cause) { setError(errorMessage(cause)); }
    finally { pending.current = false; setBusy(false); }
  }

  function refresh(message: string) {
    setNotice(message);
    setLoading(true);
    setRevision(value => value + 1);
  }

  return <DashboardPageLayout eyebrow="Stores" title="Inventory & Stock" description="Review stock, issue items to departments, and record adjustments." className="store-inventory-page">
    <nav aria-label="Stock sections" className="flex flex-wrap gap-2">
      {(['stock', 'issues'] as const).map(value => <button key={value} type="button" className="secondary-button"
        aria-pressed={value === tab} disabled={busy} onClick={() => {
          if (value === tab) return;
          setTab(value); setLoading(true); setItem(null); setIssue(null); setError('');
        }}>{value === 'stock' ? 'Stock items' : 'Stock issues'}</button>)}
      <button type="button" className="secondary-button" disabled={busy} onClick={() => { setError(''); setDialog('adjust'); }}>Adjust stock</button>
      <button type="button" className="primary-button" disabled={busy} onClick={() => void run(async () => {
        const [available, availableDepartments] = await Promise.all([storesStockApi.items('', false), storesStockApi.departments()]);
        setIssueItems(available); setDepartments(availableDepartments); setLines(1); setDialog('issue');
      })}>Issue stock</button>
    </nav>
    {!dialog && error && <p role="alert" className="text-rose-700">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {tab === 'stock' ? <DataTable label="Stock items" rows={items} rowKey={row => row.id} loading={loading}
      minWidthClass="min-w-[560px]" empty={{ title: 'No stock items match your search.' }}
      toolbar={<form className="flex flex-wrap items-end gap-2" onSubmit={event => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        setError(''); setLoading(true); setQuery({ q: String(values.get('q') ?? '').trim(), low: values.has('low') });
      }}>
        <label>Stock item<Input name="q" placeholder="Search by name" /></label>
        <label className="flex items-center gap-2"><input name="low" type="checkbox"/> Low stock only</label>
        <button className="secondary-button">Search</button>
      </form>}
      columns={[
        { key: 'name', header: 'Item', cell: row => row.item_name },
        { key: 'stock', header: 'On hand', cell: row => row.quantity_on_hand + ' ' + row.unit },
        { key: 'cost', header: 'Average unit cost', cell: row => formatMoney(row.average_unit_cost) },
        { key: 'level', header: 'Reorder level', cell: row => row.reorder_level ?? '—' },
        { key: 'action', header: 'Action', cell: row => <button type="button" className="secondary-button" disabled={busy}
          onClick={() => void run(async () => {
            const [detail, history] = await Promise.all([storesStockApi.item(row.id), storesStockApi.movements(row.id)]);
            setItem(detail); setMovements(history);
          })}>View stock</button> },
      ]} /> : <DataTable label="Stock issues" rows={issues} rowKey={row => row.id} loading={loading}
      empty={{ title: 'No stock issues recorded.' }} minWidthClass="min-w-[460px]" columns={[
        { key: 'number', header: 'Issue', cell: row => row.number },
        { key: 'department', header: 'Department ID', cell: row => row.department },
        { key: 'date', header: 'Issued', cell: row => formatDateTime(row.issued_at) },
        { key: 'action', header: 'Action', cell: row => <button type="button" className="secondary-button" disabled={busy}
          onClick={() => void run(async () => { setIssue(await storesStockApi.issue(row.id)); })}>View issue</button> },
      ]} />}
    {item && tab === 'stock' && <section className="grid gap-3 rounded-lg border border-line bg-panel p-4">
      <h2 className="font-semibold">{item.item_name}</h2>
      <form key={item.id} className="flex flex-wrap items-end gap-2" onSubmit={event => {
        event.preventDefault();
        const value = String(new FormData(event.currentTarget).get('level') ?? '');
        void run(async () => {
          setItem(await storesStockApi.reorder(item.id, value === '' ? null : Number(value)));
          refresh('Reorder level saved.');
        });
      }}>
        <label>Reorder level (blank to clear)<Input type="number" name="level" min={0} step={1} defaultValue={item.reorder_level ?? ''} disabled={busy} /></label>
        <button className="secondary-button" disabled={busy}>Save reorder level</button>
      </form>
      <DataTable label="Stock movements" rows={movements} rowKey={row => row.id} minWidthClass="min-w-[520px]"
        empty={{ title: 'No movements for this item.' }} columns={[
          { key: 'date', header: 'Date', cell: row => formatDateTime(row.created_at) },
          { key: 'type', header: 'Movement', cell: row => row.movement_type.toLowerCase().replaceAll('_', ' ') },
          { key: 'quantity', header: 'Quantity', cell: row => (row.direction === 'IN' ? '+' : '−') + row.quantity },
          { key: 'cost', header: 'Unit cost', cell: row => formatMoney(row.unit_cost) },
          { key: 'balance', header: 'Balance', cell: row => row.balance_after },
          { key: 'note', header: 'Note', cell: row => row.note },
        ]} />
      <button type="button" className="secondary-button justify-self-start" onClick={() => setItem(null)}>Close details</button>
    </section>}
    {issue && tab === 'issues' && <section className="grid gap-2 rounded-lg border border-line bg-panel p-4">
      <h2 className="font-semibold">{issue.number}</h2>
      <p>{formatDateTime(issue.issued_at)} · Department {issue.department}</p>
      <p className="break-words">{issue.notes}</p>
      <ul>{issue.lines.map(line => <li key={line.id}>{line.item_name} · {line.quantity} · {formatMoney(line.line_value)}</li>)}</ul>
      <button type="button" className="secondary-button justify-self-start" onClick={() => setIssue(null)}>Close details</button>
    </section>}
    {dialog && <Dialog open title={dialog === 'issue' ? 'Issue stock' : 'Adjust stock'} onClose={() => { if (!pending.current) setDialog(null); }}>
      {error && <p role="alert" className="break-words text-sm text-rose-700">{error}</p>}
      {dialog === 'issue' ? <form className="grid gap-3" onSubmit={event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const stockLines = Array.from({ length: lines }, (_, index) => ({
          stock_item: Number(data.get('item-' + index)), quantity: Number(data.get('quantity-' + index)),
        }));
        if (!stockLines.every(line => Number.isSafeInteger(line.quantity) && line.quantity > 0 && line.stock_item > 0)) {
          setError('Choose an item and enter a positive whole quantity for each line.'); return;
        }
        void run(async () => {
          const saved = await storesStockApi.recordIssue({
            department: Number(data.get('department')),
            cost_center: Number(data.get('cost_center')) || undefined,
            requisition: Number(data.get('requisition')) || undefined,
            notes: String(data.get('notes') ?? '').trim(), lines: stockLines,
          });
          setIssue(saved); setTab('issues'); setDialog(null); refresh('Stock issue recorded.');
        });
      }}>
        <label>Department<Select name="department" defaultValue="" required disabled={busy}>
          <option value="">Choose a department</option>{departments.map(row => <option value={row.id} key={row.id}>{row.name}</option>)}
        </Select></label>
        <label>Cost centre ID (optional)<Input name="cost_center" type="number" min={1} step={1} disabled={busy}/></label>
        <label>Purchase request ID (optional)<Input name="requisition" type="number" min={1} step={1} disabled={busy}/></label>
        {Array.from({ length: lines }, (_, index) => <fieldset key={index} className="grid gap-2 rounded border border-line p-2">
          <legend>Item {index + 1}</legend>
          <label>Stock item<Select name={'item-' + index} defaultValue="" required disabled={busy}>
            <option value="">Choose an item</option>{issueItems.map(row => <option value={row.id} key={row.id}>{row.item_name} ({row.quantity_on_hand} available)</option>)}
          </Select></label>
          <label>Quantity<Input name={'quantity-' + index} min={1} step={1} type="number" required disabled={busy}/></label>
        </fieldset>)}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="secondary-button" disabled={busy} onClick={() => setLines(value => value + 1)}>Add line</button>
          <button type="button" className="secondary-button" disabled={busy || lines < 2} onClick={() => setLines(value => value - 1)}>Remove last line</button>
        </div>
        <label>Notes<Textarea name="notes" rows={2} disabled={busy}/></label>
        <button className="primary-button" disabled={busy || !departments.length || !issueItems.length}>{busy ? 'Saving…' : 'Record stock issue'}</button>
      </form> : <form className="grid gap-3" onSubmit={event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const existing = Number(data.get('stock_item'));
        const quantity_delta = Number(data.get('quantity_delta'));
        const reason = String(data.get('reason') ?? '').trim();
        const unit_cost = String(data.get('unit_cost') ?? '').trim();
        const item_name = String(data.get('item_name') ?? '').trim();
        const unit = String(data.get('unit') ?? '').trim();
        if (!Number.isSafeInteger(quantity_delta) || quantity_delta === 0 || !reason ||
            (quantity_delta > 0 && !unit_cost) || (!existing && (quantity_delta < 0 || !item_name || !unit))) {
          setError('Enter a nonzero whole quantity and a reason. Increases need a unit cost. New items need a name and unit.'); return;
        }
        const body: StockAdjustment = { quantity_delta, reason, ...(existing ? { stock_item: existing } : { item_name, unit }),
          ...(unit_cost ? { unit_cost } : {}) };
        void run(async () => {
          await storesStockApi.adjust(body);
          setItem(null); setDialog(null); refresh('Stock adjustment recorded.');
        });
      }}>
        <label>Existing stock item ID (leave blank for an opening balance)<Input type="number" name="stock_item" min={1} step={1} defaultValue={item?.id ?? ''} disabled={busy}/></label>
        <label>New item name<Input name="item_name" maxLength={255} disabled={busy}/></label>
        <label>New item unit<Input name="unit" maxLength={50} disabled={busy}/></label>
        <label>Quantity change<Input type="number" name="quantity_delta" step={1} required disabled={busy}/></label>
        <label>Unit cost for an increase (UGX)<Input type="number" name="unit_cost" step="0.01" min={0} disabled={busy}/></label>
        <label>Reason<Textarea name="reason" rows={3} required disabled={busy}/></label>
        <button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Record adjustment'}</button>
      </form>}
    </Dialog>}
  </DashboardPageLayout>;
}
