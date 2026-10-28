import { LuFileText } from 'react-icons/lu';
import type { RequisitionRecord, RequisitionTracking } from '../../api/requisitions/requisitions.ts';
import { requestStatusDisplay } from '../../utils/departmentHeadRequisition.ts';
import { PurchaseRequestsPagination } from './PurchaseRequestsPagination.tsx';

function requestCode(id: number) { return `REQ-${String(id).padStart(4, '0')}`; }
function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Unknown' : date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}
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
export function PurchaseRequestsTable({ records, trackingById, loading, error, showingSampleData, demoRecordIds = [], firstIndex, pageSize, total, currentPage, pageCount, onPageChange, onClearFilters, onViewRequest }: {
  records: RequisitionRecord[]; trackingById: Record<number, RequisitionTracking>; loading: boolean; error: string;
  showingSampleData?: boolean; demoRecordIds?: number[];
  firstIndex: number; pageSize: number; total: number; currentPage: number; pageCount: number; onPageChange: (page: number) => void;
  onClearFilters: () => void;
  onViewRequest: (id: number, demo?: boolean) => void;
}) {
  return <section className="department-head-records" aria-label="Purchase requests">
    <div className="department-head-record-header" aria-hidden="true"><span>Request / items</span><span>Department</span><span>Amount</span><span>Progress</span><span>Updated</span><span>Action</span></div>
    {loading ? <div className="department-head-empty" role="status"><strong>Loading purchase requests…</strong></div>
      : error ? <div className="department-head-empty" role="alert"><strong>Requests could not be loaded</strong><p>{error}</p></div>
        : total ? records.map((record) => {
          const tracking = trackingById[record.id];
          const display = requestStatusDisplay(record, tracking);
          return <div className="department-head-record-row" key={record.id}>
            <div className="department-head-request-name"><strong>{requestCode(record.id)}{showingSampleData && demoRecordIds.includes(record.id) ? ' · DEMO' : ''}</strong><span>{record.title} • {itemSummary(record)}</span></div>
            <span>{record.department_name || 'Department not set'}</span><span>{requestAmount(record)}</span>
            <span className="department-head-request-progress"><b className={`department-head-status status-${display.color}`}>{display.label}</b>
              {record.status === 'SUBMITTED' && <small>{tracking?.current_level_name || record.current_level_name || 'Approval in progress'}{tracking?.pending_approvers?.length ? ` · ${tracking.pending_approvers.map((approver) => approver.name).join(', ')}` : ''}</small>}
            </span>
            <span>{formatDate(record.updated_at)}</span>
            <span className="department-head-row-actions">
              {demoRecordIds.includes(record.id)
                ? <button className="department-head-row-action" type="button" onClick={() => onViewRequest(record.id, true)}>View demo</button>
                : <button className="department-head-row-action" type="button" onClick={() => onViewRequest(record.id)}>View request</button>}
            </span>
          </div>;
        }) : <div className="department-head-empty department-head-no-results" role="status"><LuFileText size={22} aria-hidden="true" /><strong>No matching requests</strong><p>Change your search or filters to see requests.</p><button className="purchase-button purchase-button-outline" type="button" onClick={onClearFilters}>Clear filters</button></div>}
    {!loading && !error && total > 0 && <PurchaseRequestsPagination currentPage={currentPage} pageCount={pageCount} firstIndex={firstIndex} pageSize={pageSize} total={total} onPageChange={onPageChange} />}
  </section>;
}
