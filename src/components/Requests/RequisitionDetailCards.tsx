import { LuBanknote, LuCalendarDays, LuFileText, LuPackage, LuUserRound, LuWrench } from 'react-icons/lu';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { formatAmount, formatDate, formatMoney } from '../../lib/format/index.ts';
import type { StatusDisplay } from '../../lib/status/index.ts';
import { StatusBadge } from '../status/StatusBadge.tsx';

const amount = (value: number | string | null | undefined) =>
  value == null ? 'Not available' : formatMoney(value);

/** The same summary strip for requester details and approval review. Owns no permissions. */
export function RequisitionSummaryCard({
  request,
  status,
  total,
}: {
  request: RequisitionRecord;
  status: StatusDisplay;
  total: number | null;
}) {
  return (
    <section className="finance-review-summary" aria-label="Requisition summary">
      <div className="finance-review-summary-title">
        <span className="finance-review-icon-tile" aria-hidden="true">
          <LuFileText size={24} />
        </span>
        <div>
          <div>
            <strong>{request.title || 'Purchase request'}</strong>
            <StatusBadge status={status} />
          </div>
          <p>
            REQ-{String(request.id).padStart(4, '0')} ·{' '}
            {request.department_name || 'Department not listed'}
            {request.campus ? ` · ${request.campus}` : ''}
          </p>
        </div>
      </div>
      <dl className="finance-review-meta">
        {request.section_name && (
          <div>
            <dt>Section</dt>
            <dd>{request.section_name}</dd>
          </div>
        )}
        <div>
          <dt>Requested by</dt>
          <dd>
            <LuUserRound aria-hidden="true" />
            <span>{request.requester_name || 'Requester'}</span>
          </dd>
        </div>
        <div>
          <dt>Requisition date</dt>
          <dd>
            <LuCalendarDays aria-hidden="true" />
            <span>{formatDate(request.submitted_at || request.created_at)}</span>
          </dd>
        </div>
        <div>
          <dt>Required by</dt>
          <dd>
            <LuCalendarDays aria-hidden="true" />
            <span>{formatDate(request.required_date)}</span>
          </dd>
        </div>
        <div>
          <dt>Estimated cost</dt>
          <dd>
            <LuBanknote aria-hidden="true" />
            <span>{amount(total)}</span>
          </dd>
        </div>
        <div>
          <dt>Priority</dt>
          <dd>
            <span
              className={`finance-review-priority-dot ${request.is_emergency ? 'is-emergency' : ''}`}
              aria-hidden="true"
            />
            <span>{request.is_emergency ? 'Emergency' : 'Normal'}</span>
          </dd>
        </div>
      </dl>
    </section>
  );
}

/** Shared item presentation; budget details and approval actions belong to the caller. */
export function RequisitionItemsCard({
  request,
  total,
}: {
  request: RequisitionRecord;
  total: number | null;
}) {
  const items = request.items ?? [];
  const isService = (item: (typeof items)[number]) =>
    request.request_type === 'services' || (request.request_type === 'mixed' && item.item_type === 'services');
  // On a Goods & services request each line says where it is fulfilled.
  const fulfilledBy = (item: (typeof items)[number]) =>
    isService(item)
      ? `Service · ${request.contract?.reference ?? 'contract'}`
      : `Goods · ${request.purchase_order?.reference ?? 'purchase order'}`;
  return (
    <section
      className="finance-review-card finance-review-items-card"
      aria-label="Requisition items"
    >
      <h2>
        Requisition items <span className="finance-review-count">({items.length})</span>
      </h2>
      <div className="finance-review-table-wrap">
        <table className="finance-review-table">
          <colgroup>
            <col className="item-number-col" />
            <col className="item-description-col" />
            <col className="item-specifications-col" />
            <col className="item-quantity-col" />
            <col className="item-price-col" />
            <col className="item-total-col" />
          </colgroup>
          <thead>
            <tr>
              {[
                '#',
                'Item / Description',
                'Specifications',
                'Quantity',
                'Unit price (UGX)',
                'Total (UGX)',
              ].map((label) => (
                <th key={label} scope="col">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.length ? (
              items.map((item, index) => (
                <tr key={item.id}>
                  <td>{index + 1}</td>
                  <td>
                    <div className="finance-review-item">
                      <span className="finance-review-icon-tile is-small" aria-hidden="true">
                        {isService(item) ? <LuWrench size={16} /> : <LuPackage size={16} />}
                      </span>
                      <div>
                        <span className="finance-review-item-name">
                          {item.custom_name || item.catalogue_item_name || 'Unspecified item'}
                        </span>
                        {request.request_type === 'mixed' && (
                          <small className="finance-review-item-subtitle">{fulfilledBy(item)}</small>
                        )}
                        {item.custom_details && (
                          <small className="finance-review-item-subtitle">
                            {item.custom_details}
                          </small>
                        )}
                      </div>
                    </div>
                  </td>
                  <td>{item.notes || request.technical_specifications || '—'}</td>
                  <td>
                    {item.quantity}
                    {item.unit ? ` ${item.unit}` : ''}
                  </td>
                  <td>{formatAmount(item.unit_price, { missing: 'Not available' })}</td>
                  <td>
                    {formatAmount(
                      item.line_total ??
                        (item.unit_price == null ? null : Number(item.unit_price) * item.quantity),
                      { missing: 'Not available' },
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6}>No items have been added.</td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={5}>Total (estimated)</td>
              <td>{amount(total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
