import { LuArrowDownRight } from 'react-icons/lu';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { Badge, Button } from '../../design-system/ui/index.ts';
import { formatDate, formatMoney } from '../../lib/format/index.ts';
import { requisitionAmount } from '../../lib/requisitions/index.ts';
import { requisitionStatus } from '../../lib/status/index.ts';
import { requestCode } from '../../utils/recordCodes.ts';
import { DashboardPanel } from '../dashboard/index.ts';
import { DataTable, type DataTableColumn } from '../data/index.ts';
import { StatusBadge } from '../status/StatusBadge.tsx';

export interface RequestListTableProps {
  title: string;
  requests: RequisitionRecord[];
  loading: boolean;
  /** Shown in place of the empty message when the requests could not be loaded. */
  error?: string;
  emptyMessage: string;
  onViewRequest: (id: number) => void;
  /** finance: cost, status and stage for reviewers; requester: department, category and items. */
  look?: 'requester' | 'finance';
}

type Column = DataTableColumn<RequisitionRecord>;

const view = (onViewRequest: (id: number) => void): Column => ({
  key: 'action',
  header: 'Action',
  cell: (item) => (
    <Button
      size="sm"
      variant="outline"
      iconEnd={<LuArrowDownRight aria-hidden="true" />}
      aria-label={`View request ${requestCode(item.id)}`}
      onClick={() => onViewRequest(item.id)}
    >
      View request
    </Button>
  ),
});

const title = (header: string): Column => ({
  key: 'title',
  header,
  cell: (item) => (
    <span className="flex flex-wrap items-center gap-1.5">
      <strong className="text-content">{item.title}</strong>
      {item.is_emergency && <Badge tone="danger">Emergency</Badge>}
    </span>
  ),
});

const status: Column = {
  key: 'status',
  header: 'Status',
  cell: (item) => <StatusBadge status={requisitionStatus(item.status)} />,
};

function columnsFor(look: 'requester' | 'finance', onViewRequest: (id: number) => void): Column[] {
  if (look === 'finance') {
    return [
      {
        key: 'id',
        header: 'Requisition #',
        className: 'font-semibold',
        cell: (item) => requestCode(item.id),
      },
      title('Title / Description'),
      {
        key: 'cost',
        header: 'Estimated Cost',
        align: 'end',
        cell: (item) => formatMoney(requisitionAmount(item), { missing: 'Pricing incomplete' }),
      },
      { key: 'department', header: 'Department', cell: (item) => item.department_name },
      {
        ...status,
        cell: (item) => (
          <>
            <StatusBadge status={requisitionStatus(item.status)} />
            {item.current_level_name && (
              <small className="mt-1 block text-muted">Stage: {item.current_level_name}</small>
            )}
          </>
        ),
      },
      {
        key: 'date',
        header: 'Date',
        className: 'whitespace-nowrap',
        cell: (item) => formatDate(item.created_at),
      },
      view(onViewRequest),
    ];
  }
  return [
    {
      key: 'id',
      header: 'Request ID',
      className: 'font-semibold',
      cell: (item) => requestCode(item.id),
    },
    title('Request'),
    { key: 'department', header: 'Department', cell: (item) => item.department_name },
    { key: 'category', header: 'Category', cell: (item) => item.request_type_display },
    {
      key: 'items',
      header: 'Items',
      align: 'end',
      cell: (item) => item.items.reduce((total, line) => total + line.quantity, 0),
    },
    {
      key: 'updated',
      header: 'Updated',
      className: 'whitespace-nowrap',
      cell: (item) => formatDate(item.updated_at),
    },
    status,
    view(onViewRequest),
  ];
}

/** The list of requisitions on the Requests and Emergencies pages. */
export function RequestListTable({
  title: heading,
  requests,
  loading,
  error,
  emptyMessage,
  onViewRequest,
  look = 'requester',
}: RequestListTableProps) {
  return (
    <DashboardPanel
      title={heading}
      description={loading ? 'Loading requests…' : `${requests.length} results`}
    >
      <DataTable
        label={heading}
        framed={false}
        minWidthClass="min-w-200"
        loading={loading && !requests.length}
        rows={requests}
        rowKey={(item) => item.id}
        empty={{ title: error || emptyMessage }}
        columns={columnsFor(look, onViewRequest)}
      />
    </DashboardPanel>
  );
}
