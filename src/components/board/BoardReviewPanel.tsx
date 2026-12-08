import { useCallback, useEffect, useState } from 'react';
import {
  LuBan,
  LuCheck,
  LuCopy,
  LuInfo,
  LuMail,
  LuPlus,
  LuRefreshCw,
  LuSend,
  LuShieldCheck,
  LuTrash2,
  LuUserPlus,
  LuUsers,
} from 'react-icons/lu';
import {
  boardInvitationsApi,
  type BoardInvitation,
  type BoardReviewOverview,
} from '../../api/board/boardInvitations.ts';
import {
  Badge,
  Button,
  Dialog,
  FormField,
  IconButton,
  Input,
  DatePicker,
  Select,
  Textarea,
  type BadgeTone,
} from '../../design-system/ui/index.ts';
import { formatDate, formatDateTime } from '../../lib/format/index.ts';

const initials = (name: string) =>
  name
    .replace(/^(dr|mr|mrs|ms|prof|rev|hon)\.?\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || '?';

const errorText = (reason: unknown, fallback: string) =>
  reason instanceof Error && reason.message ? reason.message : fallback;

function invitationBadge(invitation: BoardInvitation): { tone: BadgeTone; label: string } {
  if (invitation.status === 'ACCEPTED') return { tone: 'success', label: 'Has access' };
  if (invitation.status === 'REVOKED') return { tone: 'danger', label: 'Revoked' };
  if (invitation.status === 'EXPIRED') return { tone: 'neutral', label: 'Link expired' };
  if (invitation.delivery_status === 'FAILED') return { tone: 'danger', label: 'Email not sent' };
  return { tone: 'warning', label: 'Invite sent' };
}

function Avatar({ name, muted = false }: { name: string; muted?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`grid size-9 shrink-0 place-items-center rounded-pill text-xs font-bold ${
        muted ? 'bg-table text-muted' : 'bg-accent-soft text-accent'
      }`}
    >
      {initials(name)}
    </span>
  );
}

/**
 * The CFO's Board review panel on an escalated request: who on the Board can already see it,
 * who was invited, and buttons to invite, resend, share a new link or revoke access.
 * Renders nothing for requests that are not escalated to the Board.
 */
export function BoardReviewPanel({ requestId }: { requestId: number }) {
  const [overview, setOverview] = useState<BoardReviewOverview | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [due, setDue] = useState('');
  async function saveDeadline() {
    setBoardActionBusy(true); setError('');
    try { setOverview(await boardInvitationsApi.deadline(requestId, due)); setNotice('Board deadline saved.'); setDue(''); }
    catch (error) { setError(errorText(error, 'Could not set deadline.')); }
    finally { setBoardActionBusy(false); }
  }
  const [answers, setAnswers] = useState<Record<number,string>>({});
  const [boardActionBusy, setBoardActionBusy] = useState(false);
  async function remind(memberId: number) {
    setBoardActionBusy(true); setError('');
    try { setOverview(await boardInvitationsApi.remind(requestId, memberId)); setNotice('Reminder recorded.'); }
    catch (error) { setError(errorText(error, 'Could not send reminder.')); }
    finally { setBoardActionBusy(false); }
  }
  async function respond(questionId: number) {
    setBoardActionBusy(true); setError('');
    try { setOverview(await boardInvitationsApi.respond(requestId, questionId, answers[questionId] ?? '')); }
    catch (error) { setError(errorText(error, 'Could not record response.')); }
    finally { setBoardActionBusy(false); }
  }

  const load = useCallback(
    (signal?: AbortSignal) =>
      boardInvitationsApi
        .overview(requestId, signal)
        .then((result) => {
          if (!signal?.aborted) setOverview(result);
        })
        .catch((reason: unknown) => {
          if (!signal?.aborted) setError(errorText(reason, 'Board review details could not be loaded.'));
        }),
    [requestId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  async function act(invitation: BoardInvitation, action: 'resend' | 'revoke' | 'link') {
    if (
      action === 'revoke' &&
      !window.confirm(`Remove ${invitation.full_name}'s access to this request? Their link will stop working.`)
    )
      return;
    setBusyId(invitation.id);
    setError('');
    setNotice('');
    try {
      const result = await boardInvitationsApi.act(requestId, invitation.id, action);
      setOverview(result);
      if (action === 'link' && result.link) {
        await navigator.clipboard?.writeText(result.link).catch(() => undefined);
        setNotice(`New link for ${invitation.full_name} copied. The earlier link no longer works.`);
      } else if (action === 'resend') {
        setNotice(`Invitation sent to ${invitation.email} again.`);
      } else {
        setNotice(`${invitation.full_name} no longer has access to this request.`);
      }
    } catch (reason) {
      setError(errorText(reason, 'That change could not be saved.'));
    } finally {
      setBusyId(null);
    }
  }

  // Nothing to show until the backend provides Board invitations, or for requests that are not
  // escalated. A failed first load is not shown either, so request screens stay unchanged.
  if (!overview || (!overview.eligible && !overview.ballot?.closed)) return null;

  const accepted = overview.invitations.filter((item) => item.status === 'ACCEPTED').length;
  const pending = overview.invitations.filter((item) => item.status === 'PENDING').length;
  const withAccess = overview.members.length + accepted;
  const latestDecision = overview.decisions[0];

  return (
    <section className="rounded-card border border-line bg-panel p-4 shadow-card" aria-label="Board review">
      <div className="mb-3 flex items-start justify-between gap-3">
        <h2 className="m-0 flex items-center gap-2 text-base font-bold">
          <LuUsers aria-hidden="true" className="text-accent" />
          Board review
        </h2>
        {overview.at_board_stage ? (
          <Badge tone="brand">{overview.board_stage || 'Awaiting Board'}</Badge>
        ) : (
          <Badge tone="neutral">Not at Board stage yet</Badge>
        )}
      </div>

      {overview.ballot && overview.ballot.assigned_count > 0 && (
        <div className="mb-3 rounded-control border border-line p-3 text-sm">
          <div className="flex justify-between"><strong>Voting progress</strong><span>{overview.ballot.votes_cast} / {overview.ballot.assigned_count}</span></div>
          <progress className="w-full" max={overview.ballot.assigned_count} value={overview.ballot.votes_cast}/>
          <p className="text-muted">Required majority: {overview.ballot.required_majority} affirmative votes</p>
          <p>{overview.ballot.closed ? `Board outcome: ${overview.ballot.outcome}` : 'Awaiting Board outcome'}</p>
        </div>
      )}
      {overview.eligible && <div className="mb-3 rounded-control border border-line p-3 text-sm">
        <strong>Voting deadline</strong><p className="text-muted">{overview.decision_due ?? 'Not set'}</p>
        <div className="flex gap-2"><DatePicker aria-label="Board voting deadline" value={due} onChange={e=>setDue(e.target.value)}/><Button size="sm" disabled={!due || boardActionBusy} onClick={()=>void saveDeadline()}>Save deadline</Button></div>
      </div>}
      {overview.reasons.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {overview.reasons.map((reason) => (
            <Badge key={reason} tone={/budget/i.test(reason) ? 'danger' : 'info'}>
              {reason}
            </Badge>
          ))}
        </div>
      )}

      <div className="mb-1 flex items-center justify-between text-sm">
        <span className="text-muted">People with access</span>
        <strong>
          {withAccess}
          {pending > 0 ? ` · ${pending} invited` : ''}
        </strong>
      </div>

      {error && (
        <p role="alert" className="my-2 rounded-control border border-danger-border bg-danger-bg p-2 text-xs text-danger-text">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="my-2 rounded-control border border-success-border bg-success-bg p-2 text-xs text-success-text">
          {notice}
        </p>
      )}

      <ul className="m-0 list-none p-0">
        {overview.members.map((member) => (
          <li key={`m-${member.id}`} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
            <Avatar name={member.name} />
            <div className="min-w-0 flex-1">
              <strong className="block truncate text-sm">{member.name}</strong>
              <span className="block truncate text-xs text-muted">{member.email}</span>
            </div>
            <Badge tone="success" icon={<LuCheck />}>
              {member.vote_recorded ? "Vote recorded" : "Board member"}
            </Badge>
            {overview.at_board_stage && member.assigned && !member.vote_recorded && !overview.ballot?.closed && <Button size="sm" variant="outline" disabled={boardActionBusy} onClick={()=>void remind(member.id)}>Remind</Button>}
          </li>
        ))}
        {overview.invitations.map((invitation) => {
          const badge = invitationBadge(invitation);
          const open = invitation.status === 'PENDING' || invitation.status === 'EXPIRED';
          const busy = busyId === invitation.id;
          return (
            <li key={`i-${invitation.id}`} className="border-b border-line py-3 last:border-b-0">
              <div className="flex items-center gap-3">
                <Avatar name={invitation.full_name} muted={invitation.status === 'REVOKED'} />
                <div className="min-w-0 flex-1">
                  <strong className="block truncate text-sm">{invitation.full_name}</strong>
                  <span className="block truncate text-xs text-muted">{invitation.email}</span>
                </div>
                <Badge tone={badge.tone} icon={badge.tone === 'warning' ? <LuMail /> : undefined}>
                  {invitation.vote_recorded ? "Vote recorded" : badge.label}
                </Badge>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2 pl-12">
                <span className="text-xs text-muted">
                  {invitation.status === 'ACCEPTED'
                    ? `Joined ${formatDateTime(invitation.accepted_at)}`
                    : invitation.status === 'REVOKED'
                      ? `Revoked ${formatDate(invitation.revoked_at)}`
                      : `Sent ${formatDate(invitation.last_sent_at ?? invitation.invited_at)} · ${
                          invitation.status === 'EXPIRED' ? 'expired' : 'expires'
                        } ${formatDate(invitation.expires_at)}`}
                </span>
                {invitation.status !== 'REVOKED' && (
                  <span className="flex gap-1">
                    {open && (
                      <>
                        <IconButton
                          size="sm"
                          variant="outline"
                          icon={<LuRefreshCw />}
                          aria-label={`Resend invitation to ${invitation.full_name}`}
                          title="Resend"
                          disabled={busy}
                          onClick={() => void act(invitation, 'resend')}
                        />
                        <IconButton
                          size="sm"
                          variant="outline"
                          icon={<LuCopy />}
                          aria-label={`Copy a new link for ${invitation.full_name}`}
                          title="Copy new link"
                          disabled={busy}
                          onClick={() => void act(invitation, 'link')}
                        />
                      </>
                    )}
                    <IconButton
                      size="sm"
                      variant="outline"
                      className="text-danger-text"
                      icon={<LuBan />}
                      aria-label={`Revoke access for ${invitation.full_name}`}
                      title="Revoke"
                      disabled={busy}
                      onClick={() => void act(invitation, 'revoke')}
                    />
                  </span>
                )}
              </div>
              {invitation.delivery_status === 'FAILED' && invitation.status === 'PENDING' && (
                <p className="m-0 mt-1 pl-12 text-xs text-danger-text">
                  {invitation.last_error || 'The email could not be sent.'} Copy a new link to share it another way.
                </p>
              )}
            </li>
          );
        })}
      </ul>

      {!!overview.clarifications?.length && <div className="mt-3 grid gap-3"><h3 className="font-semibold">Board clarification requests</h3>
        {overview.clarifications.map(q=><div key={q.id} className="rounded-control border border-line p-3"><strong>{q.member}</strong><p>{q.question}</p>
          {q.resolved_at ? <p className="text-muted">{q.response}</p> : <><Textarea value={answers[q.id] ?? ''} onChange={e=>setAnswers(old=>({...old,[q.id]:e.target.value}))} placeholder="Response to Board member"/><Button size="sm" disabled={boardActionBusy || !answers[q.id]?.trim()} onClick={()=>void respond(q.id)}>Send response</Button></>}
        </div>)}</div>}
      {latestDecision && (
        <div className="mt-3 rounded-control bg-table p-3 text-xs">
          <strong className="block text-sm">
            Board decision: {latestDecision.decision === 'approved' ? 'Approved' : latestDecision.decision === 'rejected' ? 'Rejected' : latestDecision.decision}
          </strong>
          <span className="text-muted">
            {latestDecision.reviewer} · {formatDateTime(latestDecision.at)}
          </span>
          {latestDecision.comment && <p className="m-0 mt-1">{latestDecision.comment}</p>}
        </div>
      )}

      <Button className="mt-3" fullWidth iconStart={<LuUserPlus />} disabled={!overview.eligible || !!overview.ballot?.votes_cast} onClick={() => setInviteOpen(true)}>
        Invite board members
      </Button>
      <p className="m-0 mt-2 flex items-start gap-1.5 text-xs text-muted">
        <LuInfo className="mt-0.5 shrink-0" aria-hidden="true" />
        {overview.at_board_stage
          ? 'Invited people can only see this request.'
          : 'Invited people can only see this request, and can open it once it reaches the Board stage.'}
      </p>

      {inviteOpen && (
        <InviteBoardMembersDialog
          overview={overview}
          onClose={() => setInviteOpen(false)}
          onSent={(result, count) => {
            setOverview(result);
            setInviteOpen(false);
            setError('');
            setNotice(`${count} invitation${count === 1 ? '' : 's'} sent.`);
          }}
        />
      )}
    </section>
  );
}

type Row = { full_name: string; email: string };

function InviteBoardMembersDialog({
  overview,
  onClose,
  onSent,
}: {
  overview: BoardReviewOverview;
  onClose: () => void;
  onSent: (overview: BoardReviewOverview, count: number) => void;
}) {
  const request = overview.requisition;
  const [rows, setRows] = useState<Row[]>([{ full_name: '', email: '' }]);
  const [days, setDays] = useState('7');
  const [due, setDue] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const filled = rows.filter((row) => row.full_name.trim() || row.email.trim());
  const valid =
    filled.length > 0 &&
    filled.every((row) => row.full_name.trim() && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(row.email.trim()));

  function update(index: number, patch: Partial<Row>) {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  async function send() {
    if (!valid) {
      setError('Give each person a name and a valid email address.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const result = await boardInvitationsApi.invite(request.id, {
        invitees: filled.map((row) => ({ full_name: row.full_name.trim(), email: row.email.trim() })),
        expires_in_days: Number(days),
        decision_due: due || null,
        message: message.trim(),
      });
      onSent(result, filled.length);
    } catch (reason) {
      setError(errorText(reason, 'The invitations could not be sent.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      size="lg"
      onClose={onClose}
      title="Invite board members"
      description={`They'll get a personal link to set up an account. Their access covers ${request.reference} only.`}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button iconStart={<LuSend />} loading={saving} disabled={!valid} onClick={() => void send()}>
            Send {filled.length > 1 ? `${filled.length} invitations` : 'invitation'}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <div className="rounded-control border border-line p-3 text-sm">
          <strong className="block">
            {request.reference} · {request.title}
          </strong>
          <span className="text-xs text-muted">
            {[request.department, request.school].filter(Boolean).join(' · ') || 'Escalated request'}
          </span>
        </div>

        {error && (
          <p role="alert" className="m-0 rounded-control border border-danger-border bg-danger-bg p-2 text-sm text-danger-text">
            {error}
          </p>
        )}

        <fieldset className="m-0 grid gap-3 border-0 p-0">
          <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">People to invite</legend>
          {rows.map((row, index) => (
            <div key={index} className="grid items-end gap-2 sm:grid-cols-[1fr_1.3fr_auto]">
              <FormField label="Full name" required>
                <Input
                  value={row.full_name}
                  onChange={(event) => update(index, { full_name: event.target.value })}
                  placeholder="e.g. Rose Nakato"
                  autoComplete="off"
                />
              </FormField>
              <FormField label="Email address" required>
                <Input
                  type="email"
                  value={row.email}
                  onChange={(event) => update(index, { email: event.target.value })}
                  placeholder="name@example.com"
                  autoComplete="off"
                />
              </FormField>
              <IconButton
                variant="ghost"
                icon={<LuTrash2 />}
                aria-label={`Remove person ${index + 1}`}
                disabled={rows.length === 1}
                onClick={() => setRows((current) => current.filter((_, i) => i !== index))}
              />
            </div>
          ))}
          {rows.length < 10 && (
            <Button
              variant="ghost"
              size="sm"
              className="justify-self-start text-accent"
              iconStart={<LuPlus />}
              onClick={() => setRows((current) => [...current, { full_name: '', email: '' }])}
            >
              Add another person
            </Button>
          )}
          {overview.members.length > 0 && (
            <p className="m-0 text-xs text-muted">
              Board members who already have access ({overview.members.map((member) => member.name).join(', ')}) don't
              need an invitation.
            </p>
          )}
        </fieldset>

        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Link expires after">
            <Select value={days} onChange={(event) => setDays(event.target.value)}>
              <option value="3">3 days</option>
              <option value="7">7 days</option>
              <option value="14">14 days</option>
              <option value="30">30 days</option>
            </Select>
          </FormField>
          <FormField label="Decision needed by" hint="Optional. Shown in the email.">
            <Input type="date" value={due} onChange={(event) => setDue(event.target.value)} />
          </FormField>
        </div>

        <FormField label="Message to the Board" hint="Optional. Included in the email.">
          <Textarea
            rows={3}
            maxLength={2000}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Why this request needs the Board's decision"
          />
        </FormField>

        <p className="m-0 flex items-start gap-1.5 text-xs text-muted">
          <LuShieldCheck className="mt-0.5 shrink-0" aria-hidden="true" />
          Each link works once and only for the email it was sent to. Every invitation, sign-in and decision is
          saved in the audit trail.
        </p>
      </div>
    </Dialog>
  );
}
