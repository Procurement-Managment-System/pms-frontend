import { useState } from 'react';
import { LuCalendarClock, LuCheck, LuDownload, LuFileText } from 'react-icons/lu';
import {
  issueReference,
  issuesApi,
  roleName,
  type AuditIssueDetail,
  type IssueFile,
  type IssueReply,
} from '../../api/audit/workspace.ts';
import { auditUnavailableMessage } from '../../api/audit/auditor.ts';
import {
  Badge,
  Button,
  DashboardPanel,
  DatePicker,
  Dialog,
  FormField,
  Textarea,
} from '../../design-system/index.ts';
import { formatDate, formatDateTime } from '../../lib/format/index.ts';
import { AuditNotice, AuditorFrame } from './auditorShared.tsx';
import { useAuditResource } from './auditorHelpers.ts';
import { actionLabel } from './auditTrailFormat.ts';
import { EvidenceFiles, IssueFlag } from './issueParts.tsx';
import { STATUS_TEXT, downloadFile, severityText, severityTone } from './issueFormatting.ts';

const REPLY_TITLE: Record<IssueReply['kind'], string> = {
  owner_reply: 'Reply',
  follow_up_request: 'Follow-up',
  closing_note: 'Closing note',
};

const today = () => new Date().toISOString().slice(0, 10);

/** One issue: what was found, what should happen, the owner's reply and what happened since. */
export function IssuePage({
  id,
  onBack,
  onOpenRecord,
  onChanged,
  backLabel = 'Issues',
}: {
  id: number;
  onBack: () => void;
  onOpenRecord: (issue: AuditIssueDetail) => void;
  onChanged: () => void;
  backLabel?: string;
}) {
  const [revision, setRevision] = useState(0);
  const issue = useAuditResource(
    (signal) => issuesApi.get(id, signal),
    [id, revision],
    'this issue',
  );
  const [dialog, setDialog] = useState<'follow-up' | 'close' | null>(null);
  const data = issue.data;
  // The server says what this user may do; older servers: the auditor acts once the owner replied.
  const canFollowUp = data ? (data.permissions?.follow_up ?? data.status === 'to_review') : false;
  const canClose = data ? (data.permissions?.close ?? data.status === 'to_review') : false;
  const reference = data ? issueReference(data) : `ISS-${String(id).padStart(4, '0')}`;

  const done = () => {
    setDialog(null);
    setRevision((value) => value + 1);
    onChanged();
  };

  return (
    <AuditorFrame
      back={{ label: backLabel, onClick: onBack }}
      title={data ? `${reference} · ${data.title}` : reference}
      description={
        data ? (
          <span className="auditor-badges">
            <Badge tone={severityTone(data.severity)}>{severityText(data.severity)}</Badge>
            <Badge tone={data.status === 'closed' ? 'neutral' : 'info'}>
              {STATUS_TEXT[data.status]}
            </Badge>
            <IssueFlag issue={data} />
          </span>
        ) : undefined
      }
      actions={
        canFollowUp || canClose ? (
          <>
            {canFollowUp && (
              <Button
                variant="outline"
                iconStart={<LuCalendarClock aria-hidden="true" />}
                onClick={() => setDialog('follow-up')}
              >
                Follow up
              </Button>
            )}
            {canClose && (
              <Button iconStart={<LuCheck aria-hidden="true" />} onClick={() => setDialog('close')}>
                Close
              </Button>
            )}
          </>
        ) : undefined
      }
    >
      {issue.error && (
        <AuditNotice>
          {issue.error}{' '}
          <Button size="sm" variant="ghost" onClick={issue.reload}>
            Try again
          </Button>
        </AuditNotice>
      )}
      {!data && !issue.error && <p className="auditor-text-muted">Loading…</p>}
      {data && (
        <div className="auditor-request-layout">
          <div className="auditor-stack">
            <DashboardPanel title="Finding">
              <div className="auditor-panel-body">
                <dl className="auditor-facts auditor-facts--row">
                  <div>
                    <dt>Record</dt>
                    <dd>
                      {data.record_reference && /requisition/i.test(data.record_type) ? (
                        <button
                          type="button"
                          className="auditor-link"
                          onClick={() => onOpenRecord(data)}
                        >
                          {data.record_reference}
                        </button>
                      ) : (
                        data.record_reference || '—'
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Owner</dt>
                    <dd>{data.owner?.name ?? '—'}</dd>
                  </div>
                  <div>
                    <dt>Due</dt>
                    <dd className={data.overdue ? 'auditor-text-danger' : undefined}>
                      {data.due_date ? formatDate(data.due_date) : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt>Raised</dt>
                    <dd>
                      {[data.created_by?.name, data.created_at ? formatDate(data.created_at) : '']
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </dd>
                  </div>
                </dl>
                <p className="auditor-prose">{data.description}</p>
              </div>
            </DashboardPanel>
            <DashboardPanel title="Recommendation">
              <div className="auditor-panel-body">
                <p className="auditor-prose">{data.recommendation || '—'}</p>
              </div>
            </DashboardPanel>
            <DashboardPanel title="Evidence">
              <div className="auditor-panel-body">
                <Files files={data.evidence} empty="No evidence attached." />
              </div>
            </DashboardPanel>
            <DashboardPanel title="Reply">
              <div className="auditor-panel-body">
                {data.replies.length ? (
                  <ul className="auditor-replies">
                    {data.replies.map((reply) => (
                      <li key={reply.id} className={`auditor-reply auditor-reply--${reply.kind}`}>
                        <strong>{reply.author?.name ?? 'Unknown'}</strong>
                        <small>
                          {[
                            reply.kind === 'owner_reply' ? '' : REPLY_TITLE[reply.kind],
                            roleName(reply.author?.role),
                            formatDateTime(reply.created_at),
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </small>
                        <p className="auditor-prose">{reply.message}</p>
                        {reply.evidence.length > 0 && <Files files={reply.evidence} empty="" />}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="auditor-text-muted m-0">
                    {data.owner ? `Waiting for ${data.owner.name} to reply.` : 'No reply yet.'}
                  </p>
                )}
              </div>
            </DashboardPanel>
          </div>
          <DashboardPanel title="Timeline">
            <div className="auditor-panel-body">
              {data.timeline.length ? (
                <ol className="auditor-timeline">
                  {data.timeline.map((event) => (
                    <li key={event.id} className="auditor-timeline__item">
                      <span
                        className="auditor-timeline__dot auditor-timeline__dot--event"
                        aria-hidden="true"
                      >
                        {(event.actor_name || 'S').charAt(0)}
                      </span>
                      <div>
                        <strong>{event.actor_name || 'System'}</strong>
                        <small>
                          {[actionLabel(event), formatDateTime(event.created_at)].join(' · ')}
                        </small>
                        {event.object_repr && (
                          <p className="auditor-timeline__text">{event.object_repr}</p>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="auditor-text-muted m-0">Nothing yet.</p>
              )}
            </div>
          </DashboardPanel>
        </div>
      )}
      {data && (
        <>
          <FollowUpDialog
            open={dialog === 'follow-up'}
            issue={data}
            onClose={() => setDialog(null)}
            onDone={done}
          />
          <CloseDialog
            open={dialog === 'close'}
            issue={data}
            onClose={() => setDialog(null)}
            onDone={done}
          />
        </>
      )}
    </AuditorFrame>
  );
}

function Files({ files, empty }: { files: IssueFile[]; empty: string }) {
  const [error, setError] = useState('');
  if (!files.length) return empty ? <p className="auditor-text-muted m-0">{empty}</p> : null;
  return (
    <>
      {error && <AuditNotice>{error}</AuditNotice>}
      <ul className="auditor-rows">
        {files.map((file) => (
          <li key={file.id}>
            <span className="auditor-rows__icon">
              <LuFileText aria-hidden="true" />
            </span>
            <span className="auditor-rows__text">
              <strong>{file.name}</strong>
            </span>
            <Button
              size="sm"
              variant="outline"
              iconStart={<LuDownload aria-hidden="true" />}
              onClick={() => {
                setError('');
                downloadFile(file.download_url, file.name).catch(() =>
                  setError(`${file.name} could not be downloaded.`),
                );
              }}
            >
              Download
            </Button>
          </li>
        ))}
      </ul>
    </>
  );
}

function FollowUpDialog({
  open,
  issue,
  onClose,
  onDone,
}: {
  open: boolean;
  issue: AuditIssueDetail;
  onClose: () => void;
  onDone: () => void;
}) {
  const [message, setMessage] = useState('');
  const [due, setDue] = useState('');
  const [errors, setErrors] = useState<{ message?: string; due?: string }>({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const next: typeof errors = {};
    if (!message.trim()) next.message = 'Say what you still need.';
    if (!due) next.due = 'Choose a new due date.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    setSubmitError('');
    try {
      await issuesApi.followUp(issue.id, message.trim(), due);
      setMessage('');
      setDue('');
      onDone();
    } catch (reason) {
      setSubmitError(auditUnavailableMessage(reason, 'follow-ups'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Follow up"
      description={issue.owner ? `Sent to ${issue.owner.name}.` : undefined}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={saving} onClick={() => void submit()}>
            Send
          </Button>
        </>
      }
    >
      <div className="auditor-stack">
        <FormField label="Message" required error={errors.message}>
          <Textarea
            rows={4}
            maxLength={2000}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
        </FormField>
        <FormField label="New due date" required error={errors.due}>
          <DatePicker value={due} min={today()} onChange={(event) => setDue(event.target.value)} />
        </FormField>
        {submitError && <AuditNotice tone="danger">{submitError}</AuditNotice>}
      </div>
    </Dialog>
  );
}

function CloseDialog({
  open,
  issue,
  onClose,
  onDone,
}: {
  open: boolean;
  issue: AuditIssueDetail;
  onClose: () => void;
  onDone: () => void;
}) {
  const [message, setMessage] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!message.trim()) {
      setError('Say why the issue is closed.');
      return;
    }
    setError('');
    setSaving(true);
    setSubmitError('');
    try {
      await issuesApi.close(issue.id, message.trim(), files);
      setMessage('');
      setFiles([]);
      onDone();
    } catch (reason) {
      setSubmitError(auditUnavailableMessage(reason, 'closing issues'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Close issue"
      description={`${issueReference(issue)} · ${issue.title}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            iconStart={<LuCheck aria-hidden="true" />}
            loading={saving}
            onClick={() => void submit()}
          >
            Close issue
          </Button>
        </>
      }
    >
      <div className="auditor-stack">
        <FormField label="Closing note" required error={error}>
          <Textarea
            rows={4}
            maxLength={2000}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
        </FormField>
        <FormField label="Evidence">
          <EvidenceFiles files={files} onChange={setFiles} />
        </FormField>
        {submitError && <AuditNotice tone="danger">{submitError}</AuditNotice>}
      </div>
    </Dialog>
  );
}
