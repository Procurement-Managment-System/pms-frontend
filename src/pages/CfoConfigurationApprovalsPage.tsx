import { useMemo, useState } from 'react';
import { LuArrowLeft, LuCheck, LuEye, LuX } from 'react-icons/lu';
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

const configurationChangesPath = '/api/configuration/changes/?assigned=true&include_reviewed=true';
const statuses = ['Pending review', 'Approved', 'Rejected'] as const;

type Props = {
  focusChangeId?: string | null;
  /** Budget holders reuse this page for changes assigned to them, without the CFO's tabs. */
  eyebrow?: string;
  description?: string;
  onOpenSchools?: () => void;
  onOpenConfigurations?: () => void;
  onBackToApproval?: () => void;
};

function statusTone(status: AdminConfigurationChange['status']) {
  if (status === 'Approved') return 'success' as const;
  if (status === 'Rejected') return 'danger' as const;
  if (status === 'Pending review') return 'warning' as const;
  return 'neutral' as const;
}

export function CfoConfigurationApprovalsPage({
  focusChangeId,
  eyebrow = 'Chief Financial Officer / Oversight',
  description = 'Review system administrator changes and approve them before they become active.',
  onOpenSchools,
  onOpenConfigurations,
  onBackToApproval,
}: Props) {
  const api = useApiCollection<AdminConfigurationChange>(configurationChangesPath);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>();
  const [note, setNote] = useState('');
  const [clickedAction, setClickedAction] = useState<'approve' | 'reject' | null>(null);

  const [previousFocus, setPreviousFocus] = useState(focusChangeId);
  if (focusChangeId !== previousFocus) {
    setPreviousFocus(focusChangeId);
    setSelectedId(undefined);
  }
  const activeId = selectedId ?? focusChangeId;

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return api.records.filter((change) => {
      const matchesStatus = !status || change.status === status;
      const matchesSearch = !query || [
        change.tab,
        change.record.name,
        change.record.code,
        change.record.scope,
        change.proposed_by_name,
        change.reason,
      ].some((value) => value?.toLowerCase().includes(query));
      return matchesStatus && matchesSearch;
    });
  }, [api.records, search, status]);

  const selected = api.records.find((change) => change.id === activeId);

  function closeDetails() {
    if (api.busy) return;
    setSelectedId(undefined);
    setNote('');
    setClickedAction(null);
  }

  function openDetails(change: AdminConfigurationChange) {
    setSelectedId(change.id);
    setNote('');
    setClickedAction(null);
    api.setError('');
  }

  async function decide(action: 'approve' | 'reject') {
    if (!selected) return;
    setClickedAction(action);
    if (action === 'reject' && !note.trim()) {
      api.setError('Enter a review note before rejecting this configuration.');
      setClickedAction(null);
      return;
    }
    const saved = await api.run(() =>
      adminConfigurationApi.reviewChange(selected.id, action, note.trim()),
    );
    setClickedAction(null);
    if (!saved) return;
    api.reload();
    notifyNotificationsChanged();
    window.dispatchEvent(
      new CustomEvent('greenhill:records-changed', {
        detail: { path: '/api/configuration/workspace/' },
      }),
    );
    setNote('');
  }

  const actionError = api.error && api.records.length > 0 && !selected ? api.error : '';
  const columns = [
    {
      key: 'configuration',
      header: 'Configuration',
      cell: (change: AdminConfigurationChange) => (
        <span className="flex min-w-0 flex-col">
          <strong className="truncate font-semibold">
            {change.record.name || change.record.code || change.tab}
          </strong>
          {change.record.code && (
            <span className="truncate text-xs text-muted">{change.record.code}</span>
          )}
        </span>
      ),
    },
    {
      key: 'module',
      header: 'Module',
      cell: (change: AdminConfigurationChange) => change.tab,
      hideBelow: 'md' as const,
    },
    {
      key: 'proposer',
      header: 'Proposed by',
      cell: (change: AdminConfigurationChange) => change.proposed_by_name || 'System administrator',
      hideBelow: 'lg' as const,
    },
    {
      key: 'effective',
      header: 'Effective date',
      cell: (change: AdminConfigurationChange) => formatDate(change.effective),
      className: 'whitespace-nowrap',
      hideBelow: 'md' as const,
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
          aria-label={`View details for ${change.record.name || change.record.code || change.tab}`}
          title="View details"
        />
      ),
    },
  ];

  return (
    <DashboardPageLayout
      eyebrow={eyebrow}
      title="Configuration approvals"
      description={description}
      className="cfo-approvals-page"
      controls={onBackToApproval ? (
        <Button
          variant="primary"
          iconStart={<LuArrowLeft aria-hidden="true" />}
          onClick={onBackToApproval}
        >
          Back to Approval
        </Button>
      ) : undefined}
    >
      {onOpenSchools && onOpenConfigurations && <div className="cfo-approval-tabs" aria-label="Approval type">
        <button type="button" className="cfo-approval-tab" onClick={onOpenSchools}>
          School approvals
        </button>
        <button
          type="button"
          aria-current="page"
          className="cfo-approval-tab"
          onClick={onOpenConfigurations}
        >
          Configuration approvals
        </button>
      </div>}

      {actionError && (
        <p role="alert" className="rounded-xl border border-red-300 bg-panel p-4 text-sm text-red-600">
          {actionError}
        </p>
      )}

      <ListTable
        label="Configuration changes"
        title="Submitted changes"
        countLabel={`${visible.length} ${visible.length === 1 ? 'change' : 'changes'}`}
        rows={visible}
        rowKey={(change) => change.id}
        columns={columns}
        loading={api.loading && api.records.length === 0}
        error={api.records.length === 0 ? api.error || null : null}
        onRetry={api.reload}
        pageSize={10}
        pageResetKey={JSON.stringify([search, status])}
        minWidthClass="min-w-[720px]"
        empty={{
          title: api.records.length ? 'No changes match these filters.' : 'No submitted configurations yet.',
        }}
        toolbar={
          <TableToolbar
            className="cfo-table-toolbar"
            search={
              <SearchInput
                value={search}
                onValueChange={setSearch}
                placeholder="Search module, record, proposer…"
                aria-label="Search configuration changes"
              />
            }
            filters={
              <Select
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                aria-label="Filter configuration changes by status"
                options={[
                  { value: '', label: 'All statuses' },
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
        title={selected?.record.name || selected?.record.code || selected?.tab || 'Configuration details'}
        description={selected ? `${selected.tab} · ${selected.status}` : undefined}
        closeLabel="Close configuration details"
      >
        {selected && (
          <div className="grid gap-5">
            {api.error && <p role="alert" className="m-0 text-sm text-danger-text">{api.error}</p>}

            <div>
              <Badge tone={statusTone(selected.status)}>{selected.status}</Badge>
              <p className="mt-2 text-sm text-muted">
                Approval route: {selected.approval_route || 'Chief Financial Officer'}
              </p>
            </div>

            <dl className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
              {([
                ['Record code', selected.record.code],
                ['Scope', selected.record.scope],
                ['Proposed by', selected.proposed_by_name || 'System administrator'],
                ['Effective date', formatDate(selected.effective)],
                ['Reason', selected.reason],
                ['Decision note', selected.review_note],
              ] as [string, string | undefined][])
                .filter(([, value]) => value)
                .map(([label, value]) => (
                  <div
                    key={label}
                    className={label === 'Reason' || label === 'Decision note' ? 'sm:col-span-2' : ''}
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
                    rows={3}
                    disabled={api.busy}
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder="Required when rejecting. Explain what needs to change."
                  />
                </label>
                <p className="m-0 text-xs text-muted">
                  Approving applies this configuration. Rejecting returns it to the system administrator with your note.
                </p>
                <div className="flex flex-wrap gap-3">
                  <Button
                    iconStart={<LuCheck aria-hidden="true" />}
                    loading={api.busy && clickedAction === 'approve'}
                    disabled={api.busy}
                    onClick={() => void decide('approve')}
                  >
                    Approve and apply
                  </Button>
                  <Button
                    variant="danger"
                    iconStart={<LuX aria-hidden="true" />}
                    loading={api.busy && clickedAction === 'reject'}
                    disabled={api.busy}
                    onClick={() => void decide('reject')}
                  >
                    Reject
                  </Button>
                </div>
              </div>
            ) : (
              <p className="m-0 rounded-lg border border-line bg-surface p-3 text-sm text-muted">
                Decision recorded by {selected.reviewed_by_name || 'the approver'}.
              </p>
            )}
          </div>
        )}
      </Drawer>
    </DashboardPageLayout>
  );
}
