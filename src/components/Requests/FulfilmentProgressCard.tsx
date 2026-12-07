import { LuCircleCheck, LuCircleDashed, LuPackage, LuWrench } from 'react-icons/lu';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import type { ServiceMilestone } from '../../api/requisitions/fulfilment.ts';
import { Badge, Button, Card } from '../../design-system/index.ts';
import { formatDate, formatMoney } from '../../lib/format/index.ts';
import { contractItems } from '../../utils/contractLines.ts';
import { purchaseOrderItems } from '../../utils/purchaseOrderLines.ts';

/** The first milestone the supplier marked done that this requester can confirm. */
const milestoneToConfirm = (request: RequisitionRecord): ServiceMilestone | undefined =>
  request.contract?.milestones?.find((milestone) => milestone.status === 'AWAITING_CONFIRMATION' && milestone.can_confirm !== false);

function Step({ done, label, detail }: { done: boolean; label: string; detail: string }) {
  const Icon = done ? LuCircleCheck : LuCircleDashed;
  return (
    <li className="flex items-start gap-2">
      <Icon size={16} aria-hidden="true" className={`mt-0.5 shrink-0 ${done ? 'text-accent' : 'text-muted'}`} />
      <span className="min-w-0 text-sm">
        <span className="block text-content">{label}</span>
        <span className="block text-xs text-muted">{detail}</span>
      </span>
    </li>
  );
}

const lines = (count: number) => `${count} ${count === 1 ? 'line' : 'lines'}`;

/**
 * After approval: where the goods (purchase order) and the services (contract) of a requisition are.
 * A Goods & services requisition shows both.
 */
export function FulfilmentProgressCard({ request, onReview }: { request: RequisitionRecord; onReview: (milestone: ServiceMilestone) => void }) {
  const goods = purchaseOrderItems(request).length;
  const services = contractItems(request).length;
  if (request.status !== 'APPROVED' || (!goods && !services)) return null;
  const order = request.purchase_order;
  const contract = request.contract;
  const milestones = contract?.milestones ?? [];
  const confirmed = milestones.filter((milestone) => milestone.status === 'CONFIRMED').length;
  const pending = milestoneToConfirm(request);

  return (
    <Card as="section" padding="md" aria-labelledby="fulfilment-progress-heading" className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="fulfilment-progress-heading" className="m-0 text-lg font-semibold text-content">Fulfilment progress</h2>
        {pending && <Badge tone="warning">Waiting for you: confirm service</Badge>}
      </div>
      <div className={`grid gap-4 ${goods && services ? 'md:grid-cols-2' : ''}`}>
        {goods > 0 && (
          <section className="rounded-lg border border-line p-4" aria-label="Goods fulfilment">
            <p className="m-0 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted"><LuPackage aria-hidden="true" /> Goods · {lines(goods)}</p>
            <h3 className="mb-0 mt-2 text-base font-semibold text-content">{order ? `Purchase order ${order.reference}` : 'Purchase order'}</h3>
            <p className="mb-3 mt-1 text-sm text-muted">
              {order ? `${order.supplier_name} · ${formatMoney(order.total, { currency: order.currency })}` : 'Procurement is preparing the purchase order.'}
            </p>
            <ul className="m-0 grid list-none gap-2 p-0">
              <Step done={Boolean(order)} label="Order issued" detail={order ? order.status_display || order.status.replaceAll('_', ' ') : 'Not yet'} />
            </ul>
          </section>
        )}
        {services > 0 && (
          <section className="rounded-lg border border-line p-4" aria-label="Services fulfilment">
            <p className="m-0 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted"><LuWrench aria-hidden="true" /> Services · {lines(services)}</p>
            <h3 className="mb-0 mt-2 text-base font-semibold text-content">{contract ? `Contract ${contract.reference}` : 'Contract'}</h3>
            <p className="mb-3 mt-1 text-sm text-muted">
              {contract
                ? [contract.supplier_name, contract.value != null ? formatMoney(contract.value, { currency: contract.currency }) : ''].filter(Boolean).join(' · ') || contract.status_display || contract.status
                : 'Procurement is preparing the contract.'}
            </p>
            <ul className="m-0 grid list-none gap-2 p-0">
              <Step done={contract?.status === 'APPROVED'} label="Contract approved" detail={contract ? contract.status_display || contract.status : 'Not yet'} />
              <Step done={milestones.length > 0 && confirmed === milestones.length} label="Service confirmed" detail={milestones.length ? `${confirmed} of ${milestones.length} milestones` : 'No milestones yet'} />
            </ul>
            {pending && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-3">
                <p className="m-0 text-sm text-content">
                  <strong>Action needed:</strong> the supplier marked “{pending.title}” as done{pending.marked_done_at ? ` on ${formatDate(pending.marked_done_at)}` : ''}.
                </p>
                <Button size="sm" onClick={() => onReview(pending)}>Review &amp; confirm</Button>
              </div>
            )}
          </section>
        )}
      </div>
    </Card>
  );
}
