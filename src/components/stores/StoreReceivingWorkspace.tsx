import { WorkActivityPanel, WorkActivitySummary, WorkActivityFilter, useWorkActivityFilter } from '../shared/WorkActivity.tsx';
import { ReceiptQuality } from './ReceiptQuality.tsx';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { LuArrowUpRight, LuPackageCheck, LuSearch } from 'react-icons/lu';
import { ApiError } from '../../api/client.ts';
import { intakeOrderStatus, receiptLinesError, storesReceivingApi, type GoodsReceipt, type IntakeOrder, type IntakeOrderDetail, type ReceiptInput, type ReceiptLineInput, type StoresPage } from '../../api/stores/receiving.ts';
import { Badge, Button, Dialog, Input, PageHeader, Select, Textarea, type BadgeTone } from '../../design-system/index.ts';
import { formatDate, formatDateTime } from '../../lib/format/index.ts';
import { DataTable } from '../data/index.ts';
import { DashboardPageLayout } from '../layout/DashboardPageLayout.tsx';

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
  | { kind: 'receipt'; receipt: GoodsReceipt; returnOrder?: IntakeOrderDetail }
  | {
      kind: 'form';
      order: IntakeOrderDetail;
      receipt?: GoodsReceipt;
      returnOrder?: IntakeOrderDetail;
    };

const orderStatuses = ['DISPATCHED', 'ACKNOWLEDGED', 'DISPUTED', 'PARTIALLY_RECEIVED', 'RECEIVED'] as const;

function orderStatusTone(status: string): BadgeTone {
  if (status === 'ACKNOWLEDGED' || status === 'RECEIVED') return 'success';
  if (status === 'PARTIALLY_RECEIVED') return 'warning';
  if (status === 'DISPUTED') return 'danger';
  if (status === 'DISPATCHED') return 'info';
  return 'neutral';
}

export function StoreReceivingWorkspace({ receipts = false }: { receipts?: boolean }) {
  const [orders, setOrders] = useState<StoresPage<IntakeOrder> | null>(null);
  const [receiptList, setReceiptList] = useState<StoresPage<GoodsReceipt> | null>(null);
  const [selection, setSelection] = useState<WorkspaceState | null>(null);
  const [verify, setVerify] = useState(false);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [receiptStatus, setReceiptStatus] = useState('ALL');
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [relatedReceipts, setRelatedReceipts] = useState<GoodsReceipt[]>([]);
  const pending = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const fetchPage = receipts
      ? storesReceivingApi.receipts(page, search, signal).then((result) => {
          if (!signal.aborted) setReceiptList(result);
        })
      : storesReceivingApi.orders(page, search, signal).then((result) => {
          if (!signal.aborted) setOrders(result);
        });
    void fetchPage
      .catch((cause: unknown) => {
        if (!signal.aborted) setError(errorMessage(cause));
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [page, receipts, revision, search]);

  async function run(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function openOrder(order: IntakeOrder) {
    const [detail, related] = await Promise.all([storesReceivingApi.order(order.id), storesReceivingApi.receipts(1, order.number)]);
    setRelatedReceipts(related.results.filter((receipt) => receipt.purchase_order === order.id));
    setSelection({ kind: 'order', order: detail });
  }

  const list = receipts ? receiptList : orders;
  const receiptToolbar = (
    <form
      className="flex flex-wrap items-center justify-between gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        const query = new FormData(event.currentTarget).get('search');
        setLoading(true);
        setError('');
        setPage(1);
        setSearch(String(query ?? '').trim());
        setRevision((value) => value + 1);
      }}
    >
      <label className="min-w-[min(22rem,100%)] flex-1">
        <span className="sr-only">Search goods received notes</span>
        <Input name="search" defaultValue={search} iconStart={<LuSearch />} placeholder="Search receipt, order, or supplier..." />
      </label>
      <button type="submit" className="sr-only">
        Search goods received notes
      </button>
      <label className="min-w-40">
        <span className="sr-only">Filter receipts by status</span>
        <Select aria-label="Filter receipts by status" value={receiptStatus} onChange={(event) => setReceiptStatus(event.target.value)}>
          <option value="ALL">All statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="VERIFIED">Verified</option>
        </Select>
      </label>
    </form>
  );
  const orderToolbar = (
    <form
      className="flex flex-wrap items-center justify-between gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        const query = new FormData(event.currentTarget).get('search');
        setLoading(true);
        setError('');
        setPage(1);
        setSearch(String(query ?? '').trim());
      }}
    >
      <label className="min-w-[min(22rem,100%)] flex-1">
        <span className="sr-only">Search purchase orders</span>
        <Input name="search" defaultValue={search} iconStart={<LuSearch />} placeholder="Search orders or suppliers..." />
      </label>
      <button type="submit" className="sr-only">
        Search purchase orders
      </button>
      <label className="min-w-40">
        <span className="sr-only">Filter purchase orders by status</span>
        <Select aria-label="Filter purchase orders by status" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="ALL">All statuses</option>
          {orderStatuses.map((value) => (
            <option value={value} key={value}>
              {intakeOrderStatus(value)}
            </option>
          ))}
        </Select>
      </label>
    </form>
  );
  const pagination = {
    page,
    pageCount: Math.max(1, Math.ceil((list?.count ?? 0) / 20)),
    onPageChange: (value: number) => {
      setError('');
      setLoading(true);
      setPage(value);
    },
  };
  const currentReceipt = selection?.kind === 'receipt' ? selection.receipt : null;
  const selectedOrder = selection?.kind === 'order' || selection?.kind === 'form' ? selection.order : null;
  const returnOrder = selection?.kind === 'receipt' ? selection.returnOrder : undefined;
  const visibleOrders = (orders?.results ?? []).filter((order) => status === 'ALL' || order.status === status);
  const receiptActivity = useWorkActivityFilter(receiptList?.results ?? []);
  const visibleReceipts = (receiptList?.results ?? []).filter((receipt) => receiptActivity.matches(receipt) && (receiptStatus === 'ALL' || receipt.status === receiptStatus));

  const receiptDetail = currentReceipt && (
    <section className="grid gap-4 rounded-card border border-line bg-panel p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 text-base font-bold">Goods received note {currentReceipt.number}</h2>
        <Badge tone={currentReceipt.status === 'VERIFIED' ? 'success' : 'neutral'} dot>
          {currentReceipt.status === 'VERIFIED' ? 'Verified' : 'Draft'}
        </Badge>
      </div>
      <WorkActivityPanel record={currentReceipt} />
      <dl className="grid gap-4 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-xs text-muted">Purchase order</dt>
          <dd className="m-0 mt-1 font-semibold">{currentReceipt.purchase_order_number}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Supplier</dt>
          <dd className="m-0 mt-1 font-semibold">{currentReceipt.supplier_name}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Received</dt>
          <dd className="m-0 mt-1 font-semibold">{formatDateTime(currentReceipt.received_at)}</dd>
        </div>
      </dl>
      <DataTable
        framed={false}
        label={`${currentReceipt.number} items`}
        rows={currentReceipt.lines}
        rowKey={(line) => line.id}
        minWidthClass="min-w-[520px]"
        columns={[
          {
            key: 'item',
            header: 'Item',
            cell: (line) => (
              <>
                <strong className="block font-semibold">{line.item_name}</strong>
                <span className="text-muted">{line.unit}</span>
              </>
            ),
          },
          { key: 'received', header: 'Received', cell: (line) => line.received_qty },
          { key: 'accepted', header: 'Accepted', cell: (line) => line.accepted_qty },
          { key: 'rejected', header: 'Rejected', cell: (line) => line.rejected_qty },
        ]}
      />
      <div className="flex flex-wrap gap-2">
        {currentReceipt.status === 'DRAFT' && (
          <>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const order = await storesReceivingApi.order(currentReceipt.purchase_order);
                  setSelection({ kind: 'form', order, receipt: currentReceipt, returnOrder });
                })
              }
            >
              Edit draft
            </Button>
            <Button
              disabled={busy}
              onClick={() => {
                setError('');
                setVerify(true);
              }}
            >
              Verify receipt
            </Button>
          </>
        )}
        <Button variant="ghost" disabled={busy} onClick={() => setSelection(returnOrder ? { kind: 'order', order: returnOrder } : null)}>
          Close details
        </Button>
      </div>
      <ReceiptQuality key={currentReceipt.id} receipt={currentReceipt} />
    </section>
  );

  const receiptWorkspace = (
    <div className="grid min-w-0 gap-4">
      {error && !verify && selection?.kind !== 'form' && (
        <p role="alert" className="text-sm text-danger-text">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm">
          {notice}
        </p>
      )}
      <WorkActivityFilter filter={receiptActivity}/>
      <DataTable
        label="Goods receipts"
        rows={visibleReceipts}
        rowKey={(receipt) => receipt.id}
        loading={loading}
        pagination={pagination}
        toolbar={receiptToolbar}
        minWidthClass="min-w-[540px]"
        summary={`${visibleReceipts.length} goods received ${visibleReceipts.length === 1 ? 'note' : 'notes'}`}
        empty={{
          title: receiptStatus === 'ALL' ? 'No goods received notes found.' : 'No goods received notes match this status.',
        }}
        columns={[
          { key: 'number', header: 'Receipt', cell: (row) => <>{row.number}<WorkActivitySummary record={row}/></> },
          { key: 'order', header: 'Purchase order', cell: (row) => row.purchase_order_number },
          { key: 'supplier', header: 'Supplier', cell: (row) => row.supplier_name },
          { key: 'date', header: 'Received', cell: (row) => formatDateTime(row.received_at) },
          {
            key: 'status',
            header: 'Status',
            cell: (row) => (
              <Badge tone={row.status === 'VERIFIED' ? 'success' : 'neutral'} dot>
                {row.status === 'VERIFIED' ? 'Verified' : 'Draft'}
              </Badge>
            ),
          },
          {
            key: 'action',
            header: 'Action',
            cell: (row) => (
              <Button
                variant="outline"
                size="sm"
                iconEnd={<LuArrowUpRight />}
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    setSelection({
                      kind: 'receipt',
                      receipt: await storesReceivingApi.receipt(row.id),
                    });
                  })
                }
              >
                View receipt
              </Button>
            ),
          },
        ]}
      />
      {receiptDetail}
    </div>
  );

  const orderWorkspace = (
    <div className="grid min-w-0 gap-4">
      {error && selection?.kind !== 'form' && (
        <p role="alert" className="text-sm text-danger-text">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm">
          {notice}
        </p>
      )}
      {!selectedOrder && (
        <DataTable
          label="Purchase orders"
          rows={visibleOrders}
          rowKey={(order) => order.id}
          loading={loading}
          pagination={pagination}
          toolbar={orderToolbar}
          minWidthClass="min-w-[620px]"
          summary={`${visibleOrders.length} purchase ${visibleOrders.length === 1 ? 'order' : 'orders'}`}
          empty={{
            title: status === 'ALL' ? 'No purchase orders found.' : 'No purchase orders match this status.',
          }}
          columns={[
            { key: 'number', header: 'Purchase order', cell: (row) => row.number },
            { key: 'supplier', header: 'Supplier', cell: (row) => row.supplier_name },
            {
              key: 'expected',
              header: 'Expected delivery',
              cell: (row) => formatDate(row.expected_delivery_date),
            },
            {
              key: 'status',
              header: 'Status',
              cell: (row) => <Badge tone={orderStatusTone(row.status)}>{intakeOrderStatus(row.status)}</Badge>,
            },
            {
              key: 'action',
              header: 'Action',
              cell: (row) => (
                <Button variant="outline" size="sm" iconEnd={<LuArrowUpRight />} disabled={busy} onClick={() => void run(() => openOrder(row))}>
                  View order
                </Button>
              ),
            },
          ]}
        />
      )}
      {selectedOrder && (
        <>
          <section className="grid gap-4 rounded-card border border-line bg-panel p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="m-0 text-base font-bold">Order details</h2>
              <Badge tone={orderStatusTone(selectedOrder.status)}>{intakeOrderStatus(selectedOrder.status)}</Badge>
            </div>
            <dl className="grid gap-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-xs text-muted">Supplier</dt>
                <dd className="m-0 mt-1 font-semibold">{selectedOrder.supplier_name}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Department</dt>
                <dd className="m-0 mt-1 font-semibold">{selectedOrder.department || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Expected delivery</dt>
                <dd className="m-0 mt-1 font-semibold">{formatDate(selectedOrder.expected_delivery_date)}</dd>
              </div>
            </dl>
          </section>
          <section className="overflow-hidden rounded-card border border-line bg-panel">
            <div className="border-b border-line p-5">
              <h2 className="m-0 text-base font-bold">Delivery progress</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-xs">
                <thead className="bg-table text-muted">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Item</th>
                    <th className="px-3 py-2 font-semibold">Ordered</th>
                    <th className="px-3 py-2 font-semibold">Received</th>
                    <th className="px-3 py-2 font-semibold">Outstanding</th>
                    <th className="px-3 py-2 font-semibold">Progress</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedOrder.lines.map((line) => {
                    const progress = line.ordered_qty > 0 ? Math.min(100, Math.round((line.received_qty / line.ordered_qty) * 100)) : 0;
                    return (
                      <tr className="border-t border-line" key={line.po_line_key.requisition_item}>
                        <td className="px-3 py-3">
                          <strong className="block font-semibold">{line.item_name}</strong>
                          <span className="text-muted">{line.unit}</span>
                        </td>
                        <td className="px-3 py-3">{line.ordered_qty}</td>
                        <td className="px-3 py-3">{line.received_qty}</td>
                        <td className="px-3 py-3">{line.outstanding_qty}</td>
                        <td className="px-3 py-3">
                          <div className="flex min-w-36 items-center gap-3">
                            <progress className={`store-delivery-progress h-2 flex-1 ${progress === 100 ? 'is-complete' : ''}`} max={100} value={progress} aria-label={`${line.item_name} delivery progress`} />
                            <span className="w-12 whitespace-nowrap text-right text-muted">{progress}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
          <section className="overflow-hidden rounded-card border border-line bg-panel">
            <div className="border-b border-line p-5">
              <h2 className="m-0 text-base font-bold">Related receipts</h2>
            </div>
            <DataTable
              framed={false}
              label="Related receipts"
              rows={relatedReceipts}
              rowKey={(receipt) => receipt.id}
              summary={`${relatedReceipts.length} related ${relatedReceipts.length === 1 ? 'receipt' : 'receipts'}`}
              empty={{ title: 'No receipts have been recorded for this order.' }}
              minWidthClass="min-w-[460px]"
              columns={[
                { key: 'number', header: 'Receipt (GRN)', cell: (row) => <>{row.number}<WorkActivitySummary record={row}/></> },
                { key: 'date', header: 'Date', cell: (row) => formatDate(row.received_at) },
                {
                  key: 'status',
                  header: 'Status',
                  cell: (row) => <Badge tone={row.status === 'VERIFIED' ? 'success' : 'neutral'}>{row.status === 'VERIFIED' ? 'Verified' : 'Draft'}</Badge>,
                },
                {
                  key: 'action',
                  header: 'Action',
                  cell: (row) => (
                    <Button
                      variant="outline"
                      size="sm"
                      iconEnd={<LuArrowUpRight />}
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          setSelection({
                            kind: 'receipt',
                            receipt: await storesReceivingApi.receipt(row.id),
                            returnOrder: selectedOrder,
                          });
                        })
                      }
                    >
                      View receipt
                    </Button>
                  ),
                },
              ]}
            />
          </section>
        </>
      )}
    </div>
  );

  const receiptEditor = selection?.kind === 'form' && (
    <ReceiptEditor
      order={selection.order}
      receipt={selection.receipt}
      busy={busy}
      error={error}
      onClose={() => {
        if (pending.current) return;
        setSelection(selection.receipt && receipts ? { kind: 'receipt', receipt: selection.receipt } : { kind: 'order', order: selection.returnOrder ?? selection.order });
      }}
      onSave={(input) =>
        void run(async () => {
          const { purchase_order, ...update } = input;
          const saved = selection.receipt ? await storesReceivingApi.edit(selection.receipt.id, update) : await storesReceivingApi.create({ purchase_order, ...update });
          setNotice('Receipt draft saved.');
          if (receipts) setSelection({ kind: 'receipt', receipt: saved });
          else {
            setRelatedReceipts((current) => [saved, ...current.filter((receipt) => receipt.id !== saved.id)]);
            setSelection({ kind: 'order', order: selection.returnOrder ?? selection.order });
          }
          setRevision((value) => value + 1);
        })
      }
    />
  );

  const verification = verify && currentReceipt && (
    <Dialog
      open
      title="Verify receipt"
      onClose={() => {
        if (!pending.current) setVerify(false);
      }}
      description="Check the quantities before verifying. You cannot edit a verified receipt."
      footer={
        <Button
          loading={busy}
          onClick={() =>
            void run(async () => {
              const verified = await storesReceivingApi.verify(currentReceipt.id);
              setSelection({ kind: 'receipt', receipt: verified, returnOrder });
              setNotice([verified.already_verified ? 'This receipt was already verified.' : 'Receipt verified.', verified.delivery_recorded ? 'Delivery was recorded.' : 'No delivery was recorded.', verified.delivery_reason].filter(Boolean).join(' '));
              setVerify(false);
              setPage(1);
              setRevision((value) => value + 1);
            })
          }
        >
          Confirm verification
        </Button>
      }
    >
      {error && (
        <p role="alert" className="text-sm text-danger-text">
          {error}
        </p>
      )}
    </Dialog>
  );

  if (receipts)
    return (
      <>
        {receiptWorkspace}
        {receiptEditor}
        {verification}
      </>
    );
  return (
    <DashboardPageLayout eyebrow="Stores" title="Purchase Orders" description="View and manage purchase orders." showHeader={false}>
      <PageHeader
        title={currentReceipt?.number ?? selectedOrder?.number ?? 'Purchase Orders'}
        description={currentReceipt ? 'Review the receipt recorded against this purchase order.' : selectedOrder ? 'Review order details and delivery progress.' : 'View and manage purchase orders.'}
        back={
          currentReceipt
            ? {
                label: returnOrder?.number ?? 'Purchase Orders',
                onClick: () => {
                  setSelection(returnOrder ? { kind: 'order', order: returnOrder } : null);
                  setError('');
                },
              }
            : selectedOrder
              ? {
                  label: 'Purchase Orders',
                  onClick: () => {
                    setSelection(null);
                    setRelatedReceipts([]);
                    setError('');
                  },
                }
              : undefined
        }
        actions={
          selectedOrder?.receivable && selection?.kind !== 'form' ? (
            <Button
              iconStart={<LuPackageCheck />}
              onClick={() => {
                setError('');
                setSelection({ kind: 'form', order: selectedOrder });
              }}
            >
              Receive goods
            </Button>
          ) : undefined
        }
      />
      {currentReceipt ? (
        <div className="grid min-w-0 gap-4">
          {notice && (
            <p role="status" className="text-sm">
              {notice}
            </p>
          )}
          {receiptDetail}
        </div>
      ) : (
        orderWorkspace
      )}
      {receiptEditor}
      {verification}
    </DashboardPageLayout>
  );
}

function ReceiptEditor({ order, receipt, busy, error, onClose, onSave }: { order: IntakeOrderDetail; receipt?: GoodsReceipt; busy: boolean; error: string; onClose: () => void; onSave: (input: ReceiptInput) => void }) {
  const [formError, setFormError] = useState('');
  const savedLines = new Map(receipt?.lines.map((line) => [line.po_line_key.requisition_item, line]));
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const lines: ReceiptLineInput[] = order.lines.map((line) => {
      const id = line.po_line_key.requisition_item;
      const read = (field: string) => Number(form.get(field + '-' + id));
      return {
        po_line_key: line.po_line_key,
        received_qty: read('received'),
        accepted_qty: read('accepted'),
        rejected_qty: read('rejected'),
        notes: String(form.get('notes-' + id) ?? ''),
      };
    });
    const problem = receiptLinesError(lines);
    setFormError(problem);
    if (problem) return;
    onSave({
      purchase_order: order.id,
      delivery_type: form.get('delivery_type') === 'FULL' ? 'FULL' : 'PARTIAL',
      lines: lines.filter((line) => line.received_qty > 0),
      notes: String(form.get('notes') ?? ''),
    });
  }
  return (
    <Dialog open title={receipt ? 'Edit receipt draft' : 'Record goods received'} onClose={onClose}>
      <form className="grid gap-3" onSubmit={submit}>
        <p>
          {order.number} · {order.supplier_name}
        </p>
        <label>
          Delivery type
          <Select name="delivery_type" defaultValue={receipt?.delivery_type ?? 'PARTIAL'} disabled={busy}>
            <option value="PARTIAL">Part of the order</option>
            <option value="FULL">The full order</option>
          </Select>
        </label>
        {order.lines.map((line) => {
          const id = line.po_line_key.requisition_item;
          const saved = savedLines.get(id);
          return (
            <fieldset className="grid min-w-0 gap-2 rounded-lg border border-line p-2" key={id}>
              <legend className="break-words">
                {line.item_name} · {line.outstanding_qty} {line.unit} outstanding
              </legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {(['received', 'accepted', 'rejected'] as const).map((field) => (
                  <label key={field}>
                    {field[0]?.toUpperCase()}
                    {field.slice(1)}
                    <Input type="number" name={field + '-' + id} required min={0} step={1} defaultValue={saved?.[`${field}_qty`] ?? 0} disabled={busy} />
                  </label>
                ))}
              </div>
              <label>
                Item notes
                <Input name={'notes-' + id} defaultValue={saved?.notes} disabled={busy} />
              </label>
            </fieldset>
          );
        })}
        <label>
          Receipt notes
          <Textarea rows={3} name="notes" defaultValue={receipt?.notes} disabled={busy} />
        </label>
        {(formError || error) && (
          <p role="alert" className="text-sm text-danger-text">
            {formError || error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-3">
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" loading={busy}>
            Save receipt draft
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
