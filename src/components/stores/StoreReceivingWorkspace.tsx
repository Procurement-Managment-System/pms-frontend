import { ReceiptQuality } from './ReceiptQuality.tsx';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError } from '../../api/client.ts';
import {
  intakeOrderStatus, receiptLinesError, storesReceivingApi,
  type GoodsReceipt, type IntakeOrder, type IntakeOrderDetail, type ReceiptInput, type ReceiptLineInput, type StoresPage,
} from '../../api/stores/receiving.ts';
import { Dialog, Input, Select, Textarea } from '../../design-system/ui/index.ts';
import { formatDate, formatDateTime } from '../../lib/format/index.ts';
import { DataTable } from '../data/index.ts';

function errorMessage(cause: unknown) {
  if (cause instanceof ApiError) {
    if (cause.body && typeof cause.body === 'object' && 'over_delivery' in cause.body) {
      return 'Record the extra quantity as a delivery problem before verifying this receipt.';
    }
    const fields = Object.values(cause.fieldErrors).flat();
    if (fields.length) return fields.join(' ');
  }
  return cause instanceof Error ? cause.message : 'Could not complete this action. Try again.';
}

type WorkspaceState =
  | { kind: 'order'; order: IntakeOrderDetail }
  | { kind: 'receipt'; receipt: GoodsReceipt }
  | { kind: 'form'; order: IntakeOrderDetail; receipt?: GoodsReceipt };

export function StoreReceivingWorkspace({ receipts = false }: { receipts?: boolean }) {
  const [orders, setOrders] = useState<StoresPage<IntakeOrder> | null>(null);
  const [receiptList, setReceiptList] = useState<StoresPage<GoodsReceipt> | null>(null);
  const [selection, setSelection] = useState<WorkspaceState | null>(null);
  const [verify, setVerify] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const pending = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const fetchPage = receipts
      ? storesReceivingApi.receipts(page, search, signal).then(result => { if (!signal.aborted) setReceiptList(result); })
      : storesReceivingApi.orders(page, search, signal).then(result => { if (!signal.aborted) setOrders(result); });
    void fetchPage.catch((cause: unknown) => { if (!signal.aborted) setError(errorMessage(cause)); })
      .finally(() => { if (!signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [page, receipts, revision, search]);

  async function run(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true); setError(''); setNotice('');
    try { await action(); }
    catch (cause) { setError(errorMessage(cause)); }
    finally { pending.current = false; setBusy(false); }
  }

  const list = receipts ? receiptList : orders;
  const toolbar = <form className="flex flex-wrap items-end gap-2" onSubmit={event => {
    event.preventDefault();
    const query = new FormData(event.currentTarget).get('search');
    setLoading(true); setError(''); setPage(1); setSearch(String(query ?? '').trim()); setRevision(value => value + 1);
  }}>
    <label className="min-w-0">Search<Input name="search" placeholder={receipts ? 'Receipt, order, or supplier' : 'Order or supplier'} /></label>
    <button type="submit" className="secondary-button">Search</button>
  </form>;
  const pagination = { page, pageCount: Math.max(1, Math.ceil((list?.count ?? 0) / 20)), onPageChange: (value: number) => {
    setError(''); setLoading(true); setPage(value);
  } };
  const currentReceipt = selection?.kind === 'receipt' ? selection.receipt : null;

  return <div className="grid min-w-0 gap-4">
    {error && !verify && selection?.kind !== 'form' && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {receipts ? <DataTable label="Goods receipts" rows={receiptList?.results ?? []} rowKey={receipt => receipt.id}
      loading={loading} pagination={pagination} toolbar={toolbar} minWidthClass="min-w-[540px]"
      empty={{ title: 'No goods receipts found.' }} columns={[
        { key: 'number', header: 'Receipt', cell: row => row.number },
        { key: 'order', header: 'Purchase order', cell: row => row.purchase_order_number },
        { key: 'supplier', header: 'Supplier', cell: row => row.supplier_name },
        { key: 'date', header: 'Received', cell: row => formatDateTime(row.received_at) },
        { key: 'status', header: 'Status', cell: row => row.status === 'DRAFT' ? 'Draft' : 'Verified' },
        { key: 'action', header: 'Action', cell: row => <button type="button" className="secondary-button" disabled={busy}
          onClick={() => void run(async () => { setSelection({ kind: 'receipt', receipt: await storesReceivingApi.receipt(row.id) }); })}>View receipt</button> },
      ]} /> : <DataTable label="Orders waiting for goods" rows={orders?.results ?? []} rowKey={order => order.id}
      loading={loading} pagination={pagination} toolbar={toolbar} minWidthClass="min-w-[540px]"
      empty={{ title: 'No orders are waiting for goods.' }} columns={[
        { key: 'number', header: 'Purchase order', cell: row => row.number },
        { key: 'supplier', header: 'Supplier', cell: row => row.supplier_name },
        { key: 'expected', header: 'Expected delivery', cell: row => formatDate(row.expected_delivery_date) },
        { key: 'status', header: 'Status', cell: row => intakeOrderStatus(row.status) },
        { key: 'outstanding', header: 'Outstanding units', cell: row => row.outstanding_qty },
        { key: 'action', header: 'Action', cell: row => <button type="button" className="secondary-button" disabled={busy}
          onClick={() => void run(async () => { setSelection({ kind: 'order', order: await storesReceivingApi.order(row.id) }); })}>View order</button> },
      ]} />}
    {selection?.kind === 'order' && <section className="grid gap-3 rounded-lg border border-line bg-panel p-4">
      <h3 className="font-semibold">{selection.order.number} · {selection.order.supplier_name}</h3>
      <p>{intakeOrderStatus(selection.order.status)} · {selection.order.department}</p>
      <ul className="grid gap-2">{selection.order.lines.map(line =>
        <li key={line.po_line_key.requisition_item} className="break-words">{line.item_name} · Ordered {line.ordered_qty}, received {line.received_qty}, outstanding {line.outstanding_qty} {line.unit}</li>)}</ul>
      <div className="flex flex-wrap gap-2">
        {selection.order.receivable && <button type="button" className="primary-button" onClick={() => {
          setError(''); setSelection({ kind: 'form', order: selection.order });
        }}>Receive goods</button>}
        <button type="button" className="secondary-button" onClick={() => setSelection(null)}>Close details</button>
      </div>
    </section>}
    {currentReceipt && <section className="grid gap-3 rounded-lg border border-line bg-panel p-4">
      <h3 className="font-semibold">Goods received note {currentReceipt.number}</h3>
      <p>{currentReceipt.purchase_order_number} · {currentReceipt.supplier_name} · {formatDateTime(currentReceipt.received_at)}</p>
      <ul className="grid gap-2">{currentReceipt.lines.map(line => <li key={line.id} className="break-words">
        {line.item_name} · Received {line.received_qty}, accepted {line.accepted_qty}, rejected {line.rejected_qty}
      </li>)}</ul>
      <div className="flex flex-wrap gap-2">
        {currentReceipt.status === 'DRAFT' && <>
          <button type="button" className="secondary-button" disabled={busy} onClick={() => void run(async () => {
            const order = await storesReceivingApi.order(currentReceipt.purchase_order);
            setSelection({ kind: 'form', order, receipt: currentReceipt });
          })}>Edit draft</button>
          <button type="button" className="primary-button" disabled={busy} onClick={() => { setError(''); setVerify(true); }}>Verify receipt</button>
        </>}
        <button type="button" className="secondary-button" disabled={busy} onClick={() => setSelection(null)}>Close details</button>
      </div>
      <ReceiptQuality key={currentReceipt.id} receipt={currentReceipt} />
    </section>}
    {selection?.kind === 'form' && <ReceiptEditor order={selection.order} receipt={selection.receipt} busy={busy} error={error}
      onClose={() => { if (!pending.current) setSelection(null); }} onSave={input => void run(async () => {
        const { purchase_order, ...update } = input;
        const saved = selection.receipt
          ? await storesReceivingApi.edit(selection.receipt.id, update)
          : await storesReceivingApi.create({ purchase_order, ...update });
        setNotice('Receipt draft saved.');
        setSelection({ kind: 'receipt', receipt: saved });
        setRevision(value => value + 1);
      })} />}
    {verify && currentReceipt && <Dialog open title="Verify receipt" onClose={() => { if (!pending.current) setVerify(false); }}
      description="Check the quantities before verifying. You cannot edit a verified receipt."
      footer={<button type="button" className="primary-button" disabled={busy} onClick={() => void run(async () => {
        const verified = await storesReceivingApi.verify(currentReceipt.id);
        setSelection({ kind: 'receipt', receipt: verified });
        setNotice([
          verified.already_verified ? 'This receipt was already verified.' : 'Receipt verified.',
          verified.delivery_recorded ? 'Delivery was recorded.' : 'No delivery was recorded.',
          verified.delivery_reason,
        ].filter(Boolean).join(' '));
        setVerify(false);
        setPage(1);
        setRevision(value => value + 1);
      })}>{busy ? 'Verifying…' : 'Confirm verification'}</button>}>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    </Dialog>}
  </div>;
}

function ReceiptEditor({ order, receipt, busy, error, onClose, onSave }: {
  order: IntakeOrderDetail; receipt?: GoodsReceipt; busy: boolean; error: string;
  onClose: () => void; onSave: (input: ReceiptInput) => void;
}) {
  const [formError, setFormError] = useState('');
  const savedLines = new Map(receipt?.lines.map(line => [line.po_line_key.requisition_item, line]));
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const lines: ReceiptLineInput[] = order.lines.map(line => {
      const id = line.po_line_key.requisition_item;
      const read = (field: string) => Number(form.get(field + '-' + id));
      return {
        po_line_key: line.po_line_key, received_qty: read('received'),
        accepted_qty: read('accepted'), rejected_qty: read('rejected'), notes: String(form.get('notes-' + id) ?? ''),
      };
    });
    const problem = receiptLinesError(lines);
    setFormError(problem);
    if (problem) return;
    onSave({
      purchase_order: order.id, delivery_type: form.get('delivery_type') === 'FULL' ? 'FULL' : 'PARTIAL',
      lines: lines.filter(line => line.received_qty > 0), notes: String(form.get('notes') ?? ''),
    });
  }
  return <Dialog open title={receipt ? 'Edit receipt draft' : 'Record goods received'} onClose={onClose}>
    <form className="grid gap-3" onSubmit={submit}>
      <p>{order.number} · {order.supplier_name}</p>
      <label>Delivery type<Select name="delivery_type" defaultValue={receipt?.delivery_type ?? 'PARTIAL'} disabled={busy}>
        <option value="PARTIAL">Part of the order</option><option value="FULL">The full order</option>
      </Select></label>
      {order.lines.map(line => {
        const id = line.po_line_key.requisition_item;
        const saved = savedLines.get(id);
        return <fieldset className="grid min-w-0 gap-2 rounded-lg border border-line p-2" key={id}>
          <legend className="break-words">{line.item_name} · {line.outstanding_qty} {line.unit} outstanding</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {(['received', 'accepted', 'rejected'] as const).map(field => <label key={field}>
              {field[0]?.toUpperCase()}{field.slice(1)}<Input type="number" name={field + '-' + id}
                required min={0} step={1} defaultValue={saved?.[`${field}_qty`] ?? 0} disabled={busy} />
            </label>)}
          </div>
          <label>Item notes<Input name={'notes-' + id} defaultValue={saved?.notes} disabled={busy} /></label>
        </fieldset>;
      })}
      <label>Receipt notes<Textarea rows={3} name="notes" defaultValue={receipt?.notes} disabled={busy} /></label>
      {(formError || error) && <p role="alert" className="text-sm text-rose-700">{formError || error}</p>}
      <button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save receipt draft'}</button>
    </form>
  </Dialog>;
}
