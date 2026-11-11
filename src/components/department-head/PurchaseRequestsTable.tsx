import { useState } from 'react';
import { LuEllipsis, LuEye, LuFileText } from 'react-icons/lu';
import { formatDate } from '../../utils/dateFormatters.ts';
import { requestCode } from '../../utils/recordCodes.ts';
import type { RequisitionRecord, RequisitionTracking } from '../../api/requisitions/requisitions.ts';
import { requestStatusDisplay } from '../../utils/departmentHeadRequisition.ts';
import { PurchaseRequestsPagination } from './PurchaseRequestsPagination.tsx';

function itemSummary(record: RequisitionRecord) {
  return record.items.length ? record.items.map((item) => item.catalogue_item_name || 'Catalogue item').join(', ') : 'No items added';
}
function requestAmount(record: RequisitionRecord) {
  const amount = record.items.reduce((total, item) => {
    const unitPrice = Number(item.unit_price ?? 0);
    return total + (Number.isFinite(unitPrice) ? unitPrice : 0) * item.quantity;
  }, 0);
  return `UGX ${new Intl.NumberFormat('en-UG').format(amount)}`;
}

export function PurchaseRequestsTable({ records, trackingById, loading, error, firstIndex, pageSize, total, currentPage, pageCount, onPageChange, onClearFilters, onRetry, onViewRequest }: {
  records: RequisitionRecord[]; trackingById: Record<number, RequisitionTracking>; loading: boolean; error: string;
  firstIndex: number; pageSize: number; total: number; currentPage: number; pageCount: number; onPageChange: (page: number) => void;
  onClearFilters: () => void;
  onRetry: () => void;
  onViewRequest: (id: number, demo?: boolean) => void;
}) {
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const allVisibleSelected = records.length > 0 && records.every((record) => selectedIds.includes(record.id));

  function toggleRequest(id: number) {
    setSelectedIds((current) => current.includes(id) ? current.filter((selectedId) => selectedId !== id) : [...current, id]);
  }

  function toggleVisibleRequests() {
    setSelectedIds((current) => allVisibleSelected
      ? current.filter((id) => !records.some((record) => record.id === id))
      : [...new Set([...current, ...records.map((record) => record.id)])]);
  }

  return <section className="department-head-records" aria-label="Purchase requests">
    {loading ? <div className="department-head-empty" role="status"><strong>Loading purchase requests…</strong></div>
      : error ? <div className="department-head-empty" role="alert"><strong>Requests could not be loaded</strong><p>{error}</p><button className="purchase-button purchase-button-outline" type="button" onClick={onRetry}>Retry</button></div>
        : total ? <div className="department-head-requests-table-scroll"><table className="department-head-requests-table">
          <thead><tr>
            <th className="request-select-column"><input type="checkbox" aria-label="Select all visible requests" checked={allVisibleSelected} onChange={toggleVisibleRequests} /></th>
            <th>Request #</th><th>Item / Description</th><th>Amount</th><th>Department</th><th>Status</th><th>Date</th><th>Action</th>
          </tr></thead>
          <tbody>{records.map((record) => {
            const tracking = trackingById[record.id];
            const display = requestStatusDisplay(record, tracking);
            const statusLabel = display.label === 'Submitted' ? 'Pending' : display.label;
            return <tr key={record.id}>
              <td className="request-select-column"><input type="checkbox" aria-label={`Select request ${requestCode(record.id)}`} checked={selectedIds.includes(record.id)} onChange={() => toggleRequest(record.id)} /></td>
              <td><strong className="request-code">{requestCode(record.id)}</strong></td>
              <td><span className="request-description">{record.title || itemSummary(record)}</span><small className="request-item-summary">{itemSummary(record)}</small></td>
              <td className="request-amount">{requestAmount(record)}</td>
              <td>{record.department_name || 'Department not set'}</td>
              <td><span className={`department-head-status status-${display.color}`}>{statusLabel}</span></td>
              <td>{formatDate(record.updated_at)}</td>
              <td><span className="request-actions">
                <button className="department-head-row-action" type="button" aria-label={`View request ${requestCode(record.id)}`} onClick={() => onViewRequest(record.id)}><LuEye size={16} /></button>
                <button className="department-head-row-action" type="button" aria-label={`More options for ${requestCode(record.id)}`} onClick={() => onViewRequest(record.id)}><LuEllipsis size={16} /></button>
              </span></td>
            </tr>;
          })}</tbody>
        </table></div> : <div className="department-head-empty department-head-no-results" role="status"><LuFileText size={22} aria-hidden="true" /><strong>No matching requests</strong><p>Change your search or filters to see requests.</p><button className="purchase-button purchase-button-outline" type="button" onClick={onClearFilters}>Clear filters</button></div>}
    {!loading && !error && total > 0 && <PurchaseRequestsPagination currentPage={currentPage} pageCount={pageCount} firstIndex={firstIndex} pageSize={pageSize} total={total} onPageChange={onPageChange} />}
  </section>;
}
