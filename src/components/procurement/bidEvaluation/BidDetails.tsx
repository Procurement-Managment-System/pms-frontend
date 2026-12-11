import { Drawer } from '../../../design-system/ui/index.ts';
import type { CommitteeDeliveryRequirement } from '../../../api/procurement/committee.ts';
import { formatAmount, formatDate, formatMoney } from '../../../lib/format/index.ts';
import { bidFacts, type BidLike } from '../../../lib/procurement/bidFacts.ts';

export type { BidLike };

export function BidDetailsDrawer({ bid, requiredDelivery, onClose }: {
  bid: BidLike | null;
  requiredDelivery?: CommitteeDeliveryRequirement[];
  onClose: () => void;
}) {
  return <Drawer open={bid !== null} onClose={onClose} size="lg" title={bid?.supplier_name ?? 'Bid'} description={bid ? `${bid.reference ? `${bid.reference} · ` : ''}Submitted ${formatDate(bid.submitted_at)}` : undefined}>
    {bid && <div className="space-y-5 text-sm">
      <div className="rounded-card bg-surface p-4">
        <span className="block text-xs font-semibold uppercase tracking-wide text-muted">Bid amount</span>
        <strong className="mt-1 block text-2xl font-bold text-content">{formatMoney(bid.amount, { currency: bid.currency })}</strong>
      </div>
      <dl className="mt-0 grid gap-3 sm:grid-cols-3">
        {requiredDelivery?.map((item) => (
          <div key={item.id}>
            <dt className="text-xs text-muted">{requiredDelivery.length > 1 ? `Required for ${item.title}` : 'Required delivery date'}</dt>
            <dd className="m-0 mt-0.5 font-semibold">{formatDate(item.required_date, { missing: 'Not specified' })}</dd>
          </div>
        ))}
        {bidFacts(bid).map((fact) => <div key={fact.label}><dt className="text-xs text-muted">{requiredDelivery && fact.label === 'Delivery' ? 'Supplier delivery' : fact.label}</dt><dd className="m-0 mt-0.5 font-semibold">{fact.value}</dd></div>)}
      </dl>
      <section><h3 className="m-0 mb-1 text-sm font-bold">Supplier's response</h3><p className="m-0 whitespace-pre-wrap text-content">{bid.response || 'No response text.'}</p></section>
      {bid.delivery_terms && <section><h3 className="m-0 mb-1 text-sm font-bold">Delivery terms</h3><p className="m-0 whitespace-pre-wrap">{bid.delivery_terms}</p></section>}
      {bid.lines && bid.lines.length > 0 && <section aria-label="Priced items">
        <h3 className="m-0 mb-2 text-sm font-bold">Priced items</h3>
        <ul className="mt-0 divide-y divide-line rounded-card border border-line p-0">
          {bid.lines.map((line, index) => <li key={line.line_key} className="flex list-none flex-wrap items-baseline justify-between gap-2 px-3 py-2">
            <span><strong className="font-semibold">{line.description?.trim() || `Item ${index + 1}`}</strong><span className="ml-2 text-xs text-muted">{line.quantity} × {formatAmount(line.unit_price)}</span></span>
            <span className="font-semibold tabular-nums">{formatAmount(line.line_total)}</span>
          </li>)}
        </ul>
      </section>}
    </div>}
  </Drawer>;
}
