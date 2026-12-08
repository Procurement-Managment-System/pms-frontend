import { useState, type Key } from 'react';
import { LuEllipsis, LuEye } from 'react-icons/lu';
import { requestCode } from '../../utils/recordCodes.ts';
import type {
  RequisitionRecord,
  RequisitionTracking,
} from '../../api/requisitions/requisitions.ts';
import { requisitionDisplayStatus } from '../../lib/status/index.ts';
import { formatDate, formatMoney } from '../../lib/format/index.ts';
import { Button, IconButton } from '../../design-system/ui/index.ts';
import { DataTable } from '../data/index.ts';
import { StatusBadge } from '../status/StatusBadge.tsx';
import { requestAmount as calculateRequestAmount } from '../../utils/approvalQueue.ts';

function itemSummary(record: RequisitionRecord) {
  return record.items.length
    ? record.items.map((item) => item.catalogue_item_name || 'Catalogue item').join(', ')
    : 'No items added';
}

function requestAmount(record: RequisitionRecord) {
  return formatMoney(calculateRequestAmount(record), { missing: 'Budget price unavailable' });
}

export function PurchaseRequestsTable({
  records,
  trackingById,
  loading,
  error,
  firstIndex,
  pageSize,
  total,
  currentPage,
  pageCount,
  onPageChange,
  onClearFilters,
  onRetry,
  onViewRequest,
}: {
  records: RequisitionRecord[];
  trackingById: Record<number, RequisitionTracking>;
  loading: boolean;
  error: string;
  firstIndex: number;
  pageSize: number;
  total: number;
  currentPage: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  onClearFilters: () => void;
  onRetry: () => void;
  onViewRequest: (id: number, demo?: boolean) => void;
}) {
  const [selected, setSelected] = useState<Key[]>([]);
  return (
    <DataTable
      label="Purchase requests"
      minWidthClass="min-w-190"
      rows={records}
      rowKey={(record) => record.id}
      loading={loading}
      error={error ? `Requests could not be loaded. ${error}` : null}
      onRetry={onRetry}
      empty={{
        title: 'No matching requests',
        description: 'Change your search or filters to see requests.',
        action: (
          <Button variant="outline" size="sm" onClick={onClearFilters}>
            Clear filters
          </Button>
        ),
      }}
      selection={{
        selected,
        onChange: setSelected,
        rowLabel: (record) => `Select request ${requestCode(record.id)}`,
      }}
      summary={
        total > 0 &&
        `Showing ${firstIndex + 1}–${Math.min(firstIndex + pageSize, total)} of ${total} requests`
      }
      pagination={{ page: currentPage, pageCount, onPageChange }}
      columns={[
        {
          key: 'code',
          header: 'Request #',
          className: 'font-semibold',
          cell: (record) => requestCode(record.id),
        },
        {
          key: 'description',
          header: 'Item / Description',
          cell: (record) => (
            <>
              <span className="block font-medium">{record.title || itemSummary(record)}</span>
              <small className="text-muted">{itemSummary(record)}</small>
            </>
          ),
        },
        {
          key: 'amount',
          header: 'Amount',
          align: 'end',
          className: 'whitespace-nowrap',
          cell: requestAmount,
        },
        {
          key: 'department',
          header: 'Department',
          cell: (record) => [record.physical_campus_name, record.campus, record.section_name, record.shop_name, record.department_name]
            .filter(Boolean).join(' / ') || 'Department not set',
        },
        {
          key: 'status',
          header: 'Status',
          cell: (record) => (
            <StatusBadge status={requisitionDisplayStatus(record, trackingById[record.id])} />
          ),
        },
        {
          key: 'date',
          header: 'Date',
          className: 'whitespace-nowrap text-muted',
          cell: (record) => formatDate(record.updated_at),
        },
        {
          key: 'action',
          header: 'Action',
          cell: (record) => (
            <span className="flex items-center gap-1">
              <IconButton
                aria-label={`View request ${requestCode(record.id)}`}
                icon={<LuEye />}
                size="sm"
                variant="ghost"
                onClick={() => onViewRequest(record.id)}
              />
              <IconButton
                aria-label={`More options for ${requestCode(record.id)}`}
                icon={<LuEllipsis />}
                size="sm"
                variant="ghost"
                onClick={() => onViewRequest(record.id)}
              />
            </span>
          ),
        },
      ]}
    />
  );
}
