import { useState } from 'react';
import {
  LuCheck,
  LuChevronRight,
  LuDownload,
  LuFileText,
  LuFlag,
  LuLock,
  LuTriangleAlert,
} from 'react-icons/lu';
import type { AuditActivityRecord } from '../../api/activity.ts';
import {
  auditRequestsApi,
  issueReference,
  roleName,
  type AuditIssue,
  type IssueTarget,
  type RequestFile,
  type RequestLink,
} from '../../api/audit/workspace.ts';
import type {
  RequisitionApprovalStage,
  RequisitionRecord,
} from '../../api/requisitions/requisitions.ts';
import { DataTable } from '../../components/data/index.ts';
import { Badge, Button, DashboardPanel } from '../../design-system/index.ts';
import { formatAmount, formatDate, formatDateTime } from '../../lib/format/index.ts';
import { requestCode } from '../../utils/recordCodes.ts';
import { AuditNotice, AuditTabs, AuditorFrame } from './auditorShared.tsx';
import { statusTone, useAuditResource } from './auditorHelpers.ts';
import { actionLabel, fieldChanges } from './auditTrailFormat.ts';
import { downloadFile } from './issueParts.tsx';

const HISTORY_PAGE = 20;
type PanelTab = 'changes' | 'files' | 'links';

const LINK_LABELS: Record<string, string> = {
  rfq: 'RFQ',
  quote: 'Quote',
  purchase_order: 'Purchase order',
  goods_receipt: 'Goods received',
  sage_sync: 'SAGE sync',
  invoice: 'Invoice',
  payment: 'Payment',
};

const itemName = (item: RequisitionRecord['items'][number]) =>
  item.catalogue_item_name || item.item_name || item.custom_name || 'Item';

const itemTotal = (item: RequisitionRecord['items'][number]) =>
  item.line_total ??
  (item.estimated_unit_cost != null ? Number(item.estimated_unit_cost) * item.quantity : null);

/** A request, read-only, with its full audit history, files and linked records. */
export function AuditRequestPage({
  id,
  onBack,
  onRaiseIssue,
  onOpenIssue,
}: {
  id: number;
  onBack: () => void;
  onRaiseIssue: (target: IssueTarget) => void;
  onOpenIssue: (id: number) => void;
}) {
  const code = requestCode(id);
  const record = useAuditResource(
    (signal) => auditRequestsApi.get(id, signal),
    [id],
    'this request',
  );
  const approvals = useAuditResource(
    (signal) => auditRequestsApi.approvals(id, signal),
    [id],
    'approvals',
  );
  const panel = useAuditResource(
    (signal) => auditRequestsApi.panel(id, signal),
    [id],
    'linked records',
  );
  const [historyPages, setHistoryPages] = useState(1);
  const history = useAuditResource(
    (signal) => auditRequestsApi.history(id, 1, HISTORY_PAGE * historyPages, signal),
    [id, historyPages],
    'the history',
  );
  const [tab, setTab] = useState<PanelTab>('changes');
  const data = record.data;
  const title = data ? `${code} · ${data.title}` : code;
  const files: RequestFile[] =
    panel.data?.files ??
    (data?.attachments ?? []).map((file) => ({
      id: file.id,
      name: file.original_name,
      source: 'requisition',
      uploaded_at: file.uploaded_at,
      download_url: `/api/audit/documents/${file.id}/download/?type=requisition`,
    }));
  const links = panel.data?.links ?? null;
  const openIssues = panel.data?.open_issues ?? [];

  return (
    <AuditorFrame
      title={title}
      back={{ label: 'Requests', onClick: onBack }}
      description={
        data && (
          <span className="auditor-badges">
            <Badge tone={statusTone(data.status)}>{data.status_display || data.status}</Badge>
            {data.is_emergency && <Badge tone="danger">Emergency</Badge>}
          </span>
        )
      }
      actions={
        <Button
          iconStart={<LuFlag aria-hidden="true" />}
          onClick={() =>
            onRaiseIssue({
              kind: 'record',
              record_type: 'requisition',
              record_id: String(id),
              label: data ? `${code} · ${data.title}` : code,
            })
          }
        >
          Raise issue
        </Button>
      }
    >
      {record.error && <AuditNotice>{record.error}</AuditNotice>}
      <div className="auditor-request-layout">
        <div className="auditor-stack">
          <DashboardPanel title="Details">
            <dl className="auditor-facts auditor-facts--row">
              <div>
                <dt>Requester</dt>
                <dd>{data?.requester_name || '—'}</dd>
              </div>
              <div>
                <dt>Department</dt>
                <dd>{data?.department_name || '—'}</dd>
              </div>
              <div>
                <dt>Total</dt>
                <dd className="tabular-nums">
                  {data?.estimated_total != null
                    ? `UGX ${formatAmount(data.estimated_total)}`
                    : '—'}
                </dd>
              </div>
              <div>
                <dt>Needed by</dt>
                <dd>{data?.required_date ? formatDate(data.required_date) : '—'}</dd>
              </div>
            </dl>
          </DashboardPanel>
          <DashboardPanel title="Items">
            <DataTable
              framed={false}
              label="Items"
              loading={record.loading && !data}
              rows={data?.items ?? []}
              rowKey={(row) => row.id}
              minWidthClass="min-w-0"
              empty={{ title: 'No items.' }}
              columns={[
                { key: 'item', header: 'Item', cell: (row) => <strong>{itemName(row)}</strong> },
                {
                  key: 'qty',
                  header: 'Qty',
                  cell: (row) => `${row.quantity} ${row.unit ?? ''}`.trim(),
                },
                {
                  key: 'total',
                  header: 'Estimate',
                  align: 'end',
                  className: 'tabular-nums',
                  cell: (row) => formatAmount(itemTotal(row)),
                },
              ]}
            />
          </DashboardPanel>
          <DashboardPanel title="Approvals">
            {approvals.error ? (
              <AuditNotice>{approvals.error}</AuditNotice>
            ) : (
              <Approvals stages={approvals.data?.stages ?? []} loading={approvals.loading} />
            )}
          </DashboardPanel>
        </div>
        <DashboardPanel
          title="History"
          action={
            <Badge tone="neutral" icon={<LuLock aria-hidden="true" />}>
              Locked
            </Badge>
          }
        >
          {openIssues.map((issue) => (
            <OpenIssue key={issue.id} issue={issue} onOpen={() => onOpenIssue(issue.id)} />
          ))}
          <AuditTabs<PanelTab>
            label="History sections"
            value={tab}
            onChange={setTab}
            items={[
              { value: 'changes', label: 'Changes', count: history.data?.count ?? null },
              { value: 'files', label: 'Files', count: files.length },
              { value: 'links', label: 'Links', count: links?.length ?? null },
            ]}
          />
          <div className="auditor-panel-body">
            {tab === 'changes' && (
              <>
                {history.data?.partial && (
                  <AuditNotice tone="info">
                    Showing this request only. Linked records need the server update.
                  </AuditNotice>
                )}
                {history.error && <AuditNotice>{history.error}</AuditNotice>}
                <HistoryList
                  events={history.data?.results ?? []}
                  loading={history.loading && !history.data}
                />
                {history.data && history.data.count > history.data.results.length && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setHistoryPages((value) => value + 1)}
                  >
                    See more
                  </Button>
                )}
              </>
            )}
            {tab === 'files' && <FileList files={files} />}
            {tab === 'links' &&
              (links ? (
                <LinkList links={links} />
              ) : (
                <AuditNotice tone="info">Linked records need the server update.</AuditNotice>
              ))}
          </div>
        </DashboardPanel>
      </div>
    </AuditorFrame>
  );
}

function OpenIssue({ issue, onOpen }: { issue: AuditIssue; onOpen: () => void }) {
  return (
    <button type="button" className="auditor-open-issue" onClick={onOpen}>
      <LuTriangleAlert aria-hidden="true" />
      <span>
        <strong>
          {issueReference(issue)} · {issue.title}
        </strong>
        <small>
          {issue.status === 'to_review' ? 'Replied' : 'Awaiting reply'}
          {issue.due_date ? ` · Due ${formatDate(issue.due_date)}` : ''}
        </small>
      </span>
    </button>
  );
}

function Approvals({ stages, loading }: { stages: RequisitionApprovalStage[]; loading: boolean }) {
  if (loading && !stages.length) return <p className="auditor-text-muted m-0">Loading…</p>;
  if (!stages.length) return <p className="auditor-text-muted m-0">No approvals yet.</p>;
  return (
    <ol className="auditor-timeline">
      {stages.map((stage) => (
        <li
          key={stage.id}
          className={`auditor-timeline__item auditor-timeline__item--${stage.state}`}
        >
          <span className="auditor-timeline__dot">
            {stage.state === 'completed' ? <LuCheck aria-hidden="true" /> : null}
          </span>
          <div>
            <strong>{stage.name}</strong>
            <small>
              {[
                stage.approver,
                stage.acted_at ? formatDate(stage.acted_at) : stageState(stage.state),
              ]
                .filter(Boolean)
                .join(' · ')}
            </small>
          </div>
        </li>
      ))}
    </ol>
  );
}

const stageState = (state: RequisitionApprovalStage['state']) =>
  ({
    completed: 'Approved',
    current: 'Waiting',
    rejected: 'Rejected',
    upcoming: 'Not yet',
    not_required: 'Not needed',
    not_reached: 'Not reached',
  })[state];

function HistoryList({ events, loading }: { events: AuditActivityRecord[]; loading: boolean }) {
  if (loading) return <p className="auditor-text-muted m-0">Loading…</p>;
  if (!events.length) return <p className="auditor-text-muted m-0">No history yet.</p>;
  return (
    <ol className="auditor-timeline">
      {events.map((event) => {
        const changes = fieldChanges(event);
        return (
          <li key={event.id} className="auditor-timeline__item">
            <span className="auditor-timeline__dot auditor-timeline__dot--event" aria-hidden="true">
              {(event.actor_name || 'S').charAt(0)}
            </span>
            <div>
              <strong>{event.actor_name || 'System'}</strong>
              <small>
                {[actionLabel(event), roleName(event.actor_role), formatDateTime(event.created_at)]
                  .filter(Boolean)
                  .join(' · ')}
              </small>
              {event.object_repr && <p className="auditor-timeline__text">{event.object_repr}</p>}
              {changes.length > 0 && (
                <span className="auditor-change-chips">
                  {changes.slice(0, 3).map((change) => (
                    <span key={change.field} className="auditor-change-chip">
                      {change.field} <del>{change.before}</del> → <ins>{change.after}</ins>
                    </span>
                  ))}
                </span>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function FileList({ files }: { files: RequestFile[] }) {
  const [error, setError] = useState('');
  if (!files.length) return <p className="auditor-text-muted m-0">No files.</p>;
  const download = async (file: RequestFile) => {
    setError('');
    try {
      await downloadFile(file.download_url, file.name);
    } catch {
      setError(`${file.name} could not be downloaded.`);
    }
  };
  return (
    <>
      {error && <AuditNotice>{error}</AuditNotice>}
      <ul className="auditor-rows">
        {files.map((file) => (
          <li key={`${file.source}-${file.id}`}>
            <span className="auditor-rows__icon">
              <LuFileText aria-hidden="true" />
            </span>
            <span className="auditor-rows__text">
              <strong>{file.name}</strong>
              <small>{file.uploaded_at ? formatDate(file.uploaded_at) : ''}</small>
            </span>
            <Button
              size="sm"
              variant="outline"
              iconStart={<LuDownload aria-hidden="true" />}
              onClick={() => void download(file)}
            >
              Download
            </Button>
          </li>
        ))}
      </ul>
    </>
  );
}

function LinkList({ links }: { links: RequestLink[] }) {
  if (!links.length) return <p className="auditor-text-muted m-0">Nothing linked yet.</p>;
  return (
    <ul className="auditor-rows">
      {links.map((link) => (
        <li key={`${link.type}-${link.id}`}>
          <span className="auditor-rows__icon">
            <LuFileText aria-hidden="true" />
          </span>
          <span className="auditor-rows__text">
            <strong>{link.reference}</strong>
            <small>{LINK_LABELS[link.type] ?? link.type}</small>
          </span>
          <Badge tone={statusTone(link.status)}>{link.status}</Badge>
          <LuChevronRight className="text-muted" aria-hidden="true" />
        </li>
      ))}
    </ul>
  );
}
