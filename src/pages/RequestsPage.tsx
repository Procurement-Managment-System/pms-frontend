import { useEffect, useMemo, useState } from 'react';
import { LuClipboardList, LuClock, LuPackageCheck, LuTriangleAlert } from 'react-icons/lu';
import {
  requisitionsApi,
  resolveRequesterVisibleStatuses,
  type RequisitionRecord,
} from '../api/requisitions/requisitions.ts';
import { RequestListTable } from '../components/Requests/RequestListTable.tsx';
import {
  DashboardFrame,
  DashboardMetricCard,
  SearchInput,
  Select,
  TableToolbar,
} from '../design-system/index.ts';
import { requestCode } from '../utils/recordCodes.ts';
import '../styles/requests/requests.css';
import '../styles/requests/requestLists.css';

interface RequestsPageProps {
  onViewRequest: (id: number) => void;
  requestTitle?: string;
  financeView?: boolean;
}

export function RequestsPage({
  onViewRequest,
  requestTitle = 'My requests',
  financeView = false,
}: RequestsPageProps) {
  const [requests, setRequests] = useState<RequisitionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All statuses');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    (financeView
      ? requisitionsApi.listAll(controller.signal)
      : requisitionsApi.list(controller.signal)
    )
      .then(async (records) => {
        const visible = financeView
          ? records
          : await resolveRequesterVisibleStatuses(records, controller.signal);
        if (!controller.signal.aborted) {
          setRequests(visible);
          setError('');
        }
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Unable to load requests.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [financeView, revision]);

  useEffect(() => {
    const refresh = () => setRevision((current) => current + 1);
    const refreshRequests = (event: Event) => {
      if ((event as CustomEvent<{ path: string }>).detail?.path === '/api/requisitions/') refresh();
    };
    const refreshWhenVisible = () => {
      if (!document.hidden) refresh();
    };
    const timer = window.setInterval(refreshWhenVisible, 30_000);
    window.addEventListener('greenhill:records-changed', refreshRequests);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('greenhill:records-changed', refreshRequests);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, []);

  const visibleRequests = useMemo(() => {
    const query = search.trim().toLowerCase();
    return requests.filter((item) => {
      const matchesSearch =
        !query ||
        [item.title, item.department_name, requestCode(item.id), item.request_type_display]
          .join(' ')
          .toLowerCase()
          .includes(query);
      const matchesStatus =
        status === 'All statuses' ||
        (status === 'Draft' && item.status === 'DRAFT') ||
        (status === 'Under review' && ['SUBMITTED', 'RECEIVED'].includes(item.status)) ||
        (status === 'Approved' && item.status === 'APPROVED') ||
        (status === 'Returned' && ['RETURNED', 'RETURNED_FOR_REVISION'].includes(item.status)) ||
        (status === 'Rejected' && item.status === 'REJECTED') ||
        (status === 'Delivered' && ['DELIVERED', 'VERIFIED', 'DISPUTED'].includes(item.status));
      return matchesSearch && matchesStatus;
    }).sort((left, right) => {
      const leftReceived = left.submitted_at || left.created_at;
      const rightReceived = right.submitted_at || right.created_at;
      const receivedDifference = Date.parse(rightReceived ?? '') - Date.parse(leftReceived ?? '');
      return (Number.isNaN(receivedDifference) ? 0 : receivedDifference) || right.id - left.id;
    });
  }, [requests, search, status]);
  const inProgress = requests.filter(
    (item) =>
      ![
        'DRAFT',
        'RETURNED',
        'RETURNED_FOR_REVISION',
        'REJECTED',
        'DELIVERED',
        'VERIFIED',
        'DISPUTED',
      ].includes(item.status),
  ).length;
  const returnedOrRejected = requests.filter((item) =>
    ['RETURNED', 'RETURNED_FOR_REVISION', 'REJECTED'].includes(item.status),
  ).length;
  const delivered = requests.filter((item) =>
    ['DELIVERED', 'VERIFIED', 'DISPUTED'].includes(item.status),
  ).length;
  const retry = () => {
    setLoading(true);
    setError('');
    setRevision((current) => current + 1);
  };

  return (
    <DashboardFrame title={requestTitle} className="request-list-page">
      {!financeView && (
        <section className="request-list-metrics" aria-label="Request summary">
          <DashboardMetricCard
            label="Total requests"
            value={loading ? '—' : requests.length}
            icon={LuClipboardList}
            tone="brand"
          />
          <DashboardMetricCard
            label="In progress"
            value={loading ? '—' : inProgress}
            icon={LuClock}
            tone="success"
          />
          <DashboardMetricCard
            label="Delivered"
            value={loading ? '—' : delivered}
            icon={LuPackageCheck}
            tone="warning"
          />
          <DashboardMetricCard
            label="Returned / rejected"
            value={loading ? '—' : returnedOrRejected}
            icon={LuTriangleAlert}
            tone="danger"
          />
        </section>
      )}
      <RequestListTable
        title="Requests"
        layout="list"
        look={financeView ? 'finance' : 'requester'}
        requests={visibleRequests}
        loading={loading}
        error={error || undefined}
        onRetry={retry}
        pageResetKey={JSON.stringify([search, status])}
        toolbar={
          <TableToolbar
            search={
              <SearchInput
                value={search}
                onValueChange={setSearch}
                placeholder="Search requests…"
                aria-label="Search requests"
              />
            }
            filters={
              <>
                <Select
                  value={status}
                  onChange={(event) => setStatus(event.target.value)}
                  aria-label="Filter by status"
                >
                  {[
                    'All statuses',
                    'Under review',
                    'Approved',
                    'Returned',
                    'Rejected',
                    'Draft',
                    'Delivered',
                  ].map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </Select>
              </>
            }
          />
        }
        emptyMessage={requests.length ? 'No requests match these filters.' : 'No requests yet.'}
        onViewRequest={onViewRequest}
      />
    </DashboardFrame>
  );
}
