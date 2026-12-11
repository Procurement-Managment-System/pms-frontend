import { useMemo, useState } from 'react';
import { LuArrowLeft, LuBuilding2, LuCheck, LuEye, LuX } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { useApiCollection } from '../hooks/useApiCollection.ts';
import {
  adminConfigurationApi,
  type AdminConfigurationChange,
} from '../api/settings/systemSettings.ts';
import { notifyNotificationsChanged } from '../api/activity/notifications.ts';
import {
  Badge,
  Button,
  Drawer,
  IconButton,
  ListTable,
  SearchInput,
  Select,
  TableToolbar,
  Textarea,
} from '../design-system/index.ts';
import { formatDate } from '../lib/format/index.ts';

const schoolChangesPath = '/api/configuration/changes/?assigned=true&include_reviewed=true&kind=School';
const statuses = ['Pending review', 'Approved', 'Rejected'] as const;

type Props = {
  onOpenSchools: () => void;
  onOpenConfigurations: () => void;
  onBackToApproval?: () => void;
  showHeader?: boolean;
};

function statusTone(status: AdminConfigurationChange['status']) {
  if (status === 'Approved') return 'success' as const;
  if (status === 'Rejected') return 'danger' as const;
  if (status === 'Pending review') return 'warning' as const;
  return 'neutral' as const;
}

export function CfoSchoolApprovalsPage({
  onOpenSchools,
  onOpenConfigurations,
  onBackToApproval,
  showHeader = true,
}: Props) {
  const api = useApiCollection<AdminConfigurationChange>(schoolChangesPath);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [selectedId, setSelectedId] = useState<string>();
  const [note, setNote] = useState('');
  const [notice, setNotice] = useState('');
  const [clickedAction, setClickedAction] = useState<'approve' | 'reject' | null>(null);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return api.records.filter((change) => {
      const matchesStatus = !status || change.status === status;
      const matchesSearch = !query || [
        change.record.name,
        change.record.code,
        change.proposed_by_name,
      ].some((value) => value?.toLowerCase().includes(query));
      return matchesStatus && matchesSearch;
    });
  }, [api.records, search, status]);

  const selected = api.records.find((change) => change.id === selectedId);

  function openDetails(change: AdminConfigurationChange) {
    setSelectedId(change.id);
    setNote('');
    setNotice('');
    setClickedAction(null);
    api.setError('');
  }

  function closeDetails() {
    if (api.busy) return;
    setSelectedId(undefined);
    setNote('');
    setClickedAction(null);
  }

  async function decide(action: 'approve' | 'reject') {
    if (!selected) return;
    setClickedAction(action);
    if (action === 'reject' && !note.trim()) {
      api.setError('Enter a review note before rejecting this school.');
      setClickedAction(null);
      return;
    }
    setNotice('');
    const saved = await api.run(() =>
      adminConfigurationApi.reviewChange(selected.id, action, note.trim()),
    );
    setClickedAction(null);
    if (!saved) return;
    setNotice(
      action === 'approve'
        ? `${selected.record.name} was approved and is now available across the system.`
        : `${selected.record.name} was rejected. The administrator has been notified.`,
    );
    api.reload();
    notifyNotificationsChanged();
    window.dispatchEvent(
      new CustomEvent('greenhill:records-changed', {
        detail: { path: '/api/configuration/workspace/' },
      }),
    );
    setSelectedId(undefined);
    setNote('');
  }

  const actionError = api.error && api.records.length > 0 && !selected ? api.error : '';
  const columns = [
    {
      key: 'school',
      header: 'School',
      cell: (change: AdminConfigurationChange) => (
        <span className="flex min-w-0 flex-col">
          <strong className="truncate font-semibold">
            {change.record.name || change.record.code || 'School submission'}
          </strong>
          {change.record.code && (
            <span className="truncate text-xs text-muted">{change.record.code}</span>
          )}
        </span>
      ),
    },
    {
      key: 'proposer',
      header: 'Added by',
      cell: (change: AdminConfigurationChange) => change.proposed_by_name || 'System administrator',
      hideBelow: 'md' as const,
    },
    {
      key: 'effective',
      header: 'Effective date',
      cell: (change: AdminConfigurationChange) => formatDate(change.effective),
      className: 'whitespace-nowrap',
      hideBelow: 'lg' as const,
    },
    {
      key: 'status',
      header: 'Status',
      cell: (change: AdminConfigurationChange) => (
        <Badge tone={statusTone(change.status)}>{change.status}</Badge>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      align: 'end' as const,
      className: 'whitespace-nowrap',
      cell: (change: AdminConfigurationChange) => (
        <IconButton
          variant="outline"
          size="sm"
          icon={<LuEye aria-hidden="true" />}
          onClick={() => openDetails(change)}
          aria-label={`View details for ${change.record.name || change.record.code || 'school submission'}`}
          title="View details"
        />
      ),
    },
  ];

  return (
    <DashboardPageLayout
      showHeader={showHeader}
      eyebrow="Chief Financial Officer / Approvals"
      title="School approvals"
      description="Review schools submitted by the system administrator. Approved schools become available throughout GreenHill."
      className={`cfo-approvals-page ${showHeader ? '' : '!p-0'}`}
      controls={
        showHeader && onBackToApproval ? (
          <button
            type="button"
            className="secondary-button !inline-flex items-center gap-2"
            onClick={onBackToApproval}
          >
            <LuArrowLeft aria-hidden="true" /> Back to Approval
          </button>
        ) : undefined
      }
    >
      <div className="cfo-approval-tabs" aria-label="Approval type">
        <button type="button" aria-current="page" className="cfo-approval-tab" onClick={onOpenSchools}>
          School approvals
        </button>
        <button type="button" className="cfo-approval-tab" onClick={onOpenConfigurations}>
          Configuration approvals
        </button>
      </div>

      {notice && (
        <p role="status" className="rounded-xl border border-line bg-panel p-4 text-sm">
          {notice}
        </p>
      )}
      {actionError && (
        <p role="alert" className="rounded-xl border border-red-300 bg-panel p-4 text-sm text-red-600 dark:text-red-300">
          {actionError}
        </p>
      )}

      <ListTable
        label="School submissions"
        title="School submissions"
        countLabel={`${visible.length} ${visible.length === 1 ? 'school' : 'schools'}`}
        rows={visible}
        rowKey={(change) => change.id}
        columns={columns}
        loading={api.loading && api.records.length === 0}
        error={api.records.length === 0 ? api.error || null : null}
        onRetry={api.reload}
        pageSize={20}
        pageResetKey={JSON.stringify([search, status])}
        minWidthClass="min-w-[720px]"
        empty={{
          title: api.records.length ? 'No schools match these filters.' : 'No school submissions yet.',
        }}
        toolbar={
          <TableToolbar
            className="cfo-table-toolbar"
            search={
              <SearchInput
                value={search}
                onValueChange={setSearch}
                placeholder="School name, code or added by"
                aria-label="Search school submissions"
              />
            }
            filters={
              <Select
                aria-label="Filter school status"
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                options={[
                  { value: '', label: 'All decisions' },
                  ...statuses.map((value) => ({ value, label: value })),
                ]}
              />
            }
          />
        }
      />

      <Drawer
        open={Boolean(selected)}
        onClose={closeDetails}
        size="md"
        title={selected?.record.name || selected?.record.code || 'School details'}
        description={selected ? `${selected.status} · ${selected.approval_route || 'Chief Financial Officer'}` : undefined}
        closeLabel="Close school details"
      >
        {selected && (
          <div className="grid gap-5">
            {api.error && <p role="alert" className="m-0 text-sm text-danger-text">{api.error}</p>}

            <div className="flex items-center gap-3">
              <LuBuilding2 size={20} className="shrink-0 text-accent" aria-hidden="true" />
              <Badge tone={statusTone(selected.status)}>{selected.status}</Badge>
            </div>

            <dl className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
              {([
                ['School code', selected.record.code],
                ['Added by', selected.proposed_by_name],
                ['Head of school', selected.record.owner],
                ['Effective date', formatDate(selected.effective)],
                ['Delivery address', selected.record.value],
                ['School phone', String(selected.record.details?.phone ?? '')],
                ['Reason for change', selected.reason],
                ['Decision by', selected.reviewed_by_name],
                ['Decision note', selected.review_note],
              ] as [string, string][])
                .filter(([, value]) => value)
                .map(([label, value]) => (
                  <div
                    key={label}
                    className={
                      label === 'Delivery address' || label === 'Reason for change' || label === 'Decision note'
                        ? 'sm:col-span-2'
                        : ''
                    }
                  >
                    <dt className="mb-1 text-xs text-muted">{label}</dt>
                    <dd className="m-0 whitespace-pre-wrap break-words text-sm">{value}</dd>
                  </div>
                ))}
            </dl>

            {selected.status === 'Pending review' ? (
              <div className="grid gap-4 border-t border-line pt-5">
                <label className="grid gap-2 text-sm">
                  Review note
                  <Textarea
                    rows={4}
                    disabled={api.busy}
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder="Required when rejecting. Explain what needs to change."
                  />
                </label>
                <p className="m-0 text-xs text-muted">
                  Approval makes this school available to users. Rejection sends your reason back to the administrator.
                </p>
                <div className="flex flex-wrap gap-3">
                  <Button
                    iconStart={<LuCheck aria-hidden="true" />}
                    loading={api.busy && clickedAction === 'approve'}
                    disabled={api.busy}
                    onClick={() => void decide('approve')}
                  >
                    Approve school
                  </Button>
                  <Button
                    variant="danger"
                    iconStart={<LuX aria-hidden="true" />}
                    loading={api.busy && clickedAction === 'reject'}
                    disabled={api.busy}
                    onClick={() => void decide('reject')}
                  >
                    Reject school
                  </Button>
                </div>
              </div>
            ) : (
              <p className="m-0 rounded-lg border border-line bg-surface p-3 text-sm text-muted">
                Decision recorded by {selected.reviewed_by_name || 'the assigned approver'}.
              </p>
            )}
          </div>
        )}
      </Drawer>
    </DashboardPageLayout>
  );
}
