import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { LuCircleAlert, LuCircleCheck, LuMail, LuPlus, LuRefreshCw, LuTrash2, LuUsers } from 'react-icons/lu';
import {
  committeeApi,
  committeeUnavailableMessage,
  committeeUnavailableTitle,
  isCommitteeUnavailable,
  type CommitteeAssignment,
  type CommitteeAssignmentStatus,
  type CommitteeCriteriaPayload,
  type CommitteeCriterion,
  type CommitteeDecision,
  type CommitteeOverview,
  type CommitteeSection,
} from '../../api/procurement/committee.ts';
import type { ProcurementSolicitationRecord } from '../../api/procurement/evaluations.ts';
import { Badge, Dialog, Input, Select, Textarea, type BadgeTone } from '../../design-system/ui/index.ts';
import { formatDate, formatDateTime, formatMoney } from '../../lib/format/index.ts';
import { criteriaProblems, draftFromScores, weightedTotal, type CriteriaDraft } from '../../lib/procurement/committeeScoring.ts';

const panel = 'rounded-xl border border-line bg-panel p-4 sm:p-5';
/** What Procurement is told after an invite or resend: only claim "emailed" when the server says the email went. */
const emailFailed = 'The invitation was saved, but the email could not be sent. Check that email is set up, then resend.';
type Notice = { text: string; tone: 'success' | 'warning' };
function deliveryNotice(assignment: CommitteeAssignment | undefined, sent: string): Notice {
  if (assignment?.delivery_status === 'SENT') return { text: sent, tone: 'success' };
  if (assignment?.delivery_status === 'FAILED') return { text: emailFailed, tone: 'warning' };
  return { text: 'The invitation was saved.', tone: 'success' };
}
/** The newest assignment for an email address (an address can have an older, removed assignment). */
function latestFor(overview: CommitteeOverview, email: string) {
  return overview.assignments.filter((item) => item.member_email.toLowerCase() === email.toLowerCase()).sort((a, b) => b.id - a.id)[0];
}
const warning = 'flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200';
const primary = 'inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50';
const secondary = 'inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-content hover:bg-surface disabled:opacity-50';
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const statusBadge: Record<CommitteeAssignmentStatus, { label: string; tone: BadgeTone }> = {
  INVITED: { label: 'Invited', tone: 'neutral' },
  OPENED: { label: 'Opened link', tone: 'info' },
  IN_PROGRESS: { label: 'Scoring', tone: 'info' },
  SUBMITTED: { label: 'Submitted', tone: 'success' },
  RECUSED: { label: 'Recused', tone: 'warning' },
  REVOKED: { label: 'Removed', tone: 'neutral' },
  EXPIRED: { label: 'Link expired', tone: 'danger' },
};
const decisionLabel: Record<CommitteeDecision, string> = { award: 'Award', reject: 'Reject all', rebid: 'Rebid' };

let rowCounter = 0;
const newRow = (section: CommitteeSection): CriteriaDraft => ({ key: `new-${(rowCounter += 1)}`, section, name: '', weight: '', guidance: '' });

export interface CommitteePanelProps {
  /** The closed RFQ or tender of the selected requisition, or null. */
  solicitation: ProcurementSolicitationRecord | null;
  /** Called after the committee's recommendation is recorded, so the page reloads evaluations. */
  onAssignmentsChanged?: (assigned: boolean) => void;
  onRecommendationRecorded?: () => void;
  onOpenAward?: () => void;
  /** Criteria set in the Criteria step. When given, they are the only place criteria are edited. */
  initialCriteria?: CommitteeCriteriaPayload;
  /** Opens the Criteria step, where criteria are changed. */
  onEditCriteria?: () => void;
}

export function CommitteePanel({ solicitation, onAssignmentsChanged, onRecommendationRecorded, onOpenAward, initialCriteria, onEditCriteria }: CommitteePanelProps) {
  const [overview, setOverview] = useState<CommitteeOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [noticeTone, setNoticeTone] = useState<Notice['tone']>('success');
  const [busy, setBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const solicitationId = solicitation?.id ?? null;

  useEffect(() => {
    const controller = new AbortController();
    if (solicitationId === null) return () => controller.abort();
    void Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      setOverview(null); setUnavailable(false); setError(''); setNotice(''); setLoading(true);
      return committeeApi.get(solicitationId, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        // An answer without the overview's shape means the server did not answer properly.
        if (!data || typeof data !== 'object' || !Array.isArray(data.assignments) || !Array.isArray(data.criteria)) setUnavailable(true);
        else setOverview(data);
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        if (isCommitteeUnavailable(reason)) setUnavailable(true);
        else setError(reason instanceof Error ? reason.message : 'The committee could not be loaded.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    });
    return () => controller.abort();
  }, [solicitationId, reloadKey]);

  /** Runs a committee action that answers with the updated overview. */
  async function act(action: () => Promise<CommitteeOverview>, success: string | ((updated: CommitteeOverview) => Notice)) {
    setBusy(true); setError(''); setNotice('');
    try {
      const updated = await action();
      setOverview(updated);
      onAssignmentsChanged?.(updated.assignments.some((member) =>
        ['INVITED', 'OPENED', 'IN_PROGRESS', 'SUBMITTED'].includes(member.status)));
      const result = typeof success === 'string' ? { text: success, tone: 'success' as const } : success(updated);
      setNotice(result.text); setNoticeTone(result.tone);
      return true;
    } catch (reason) {
      if (isCommitteeUnavailable(reason)) setUnavailable(true);
      else setError(reason instanceof Error ? reason.message : 'That could not be saved.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  const header = <div className="flex flex-wrap items-start justify-between gap-3">
    <div className="flex items-start gap-3"><span className="rounded-lg bg-accent/10 p-2 text-accent"><LuUsers size={19} aria-hidden="true"/></span><div><h3 className="m-0 text-base font-bold">Evaluation committee</h3><p className="mb-0 mt-1 text-sm text-muted">Set the criteria, invite members by email, follow their progress and record the committee's recommendation.</p></div></div>
    {solicitationId !== null && <button type="button" className={secondary} onClick={() => setReloadKey((value) => value + 1)} disabled={loading}><LuRefreshCw size={13} aria-hidden="true"/>Refresh</button>}
  </div>;

  if (!solicitation) return <section className={`${panel} space-y-4`}>{header}<p className="m-0 rounded-lg bg-surface p-4 text-sm text-muted">A committee can be set up once this requisition's RFQ or tender has closed.</p></section>;
  if (unavailable) return <section className={`${panel} space-y-4`}>{header}<div role="status" className={warning}><span className="flex items-start gap-2"><LuCircleAlert className="mt-0.5 shrink-0" size={16}/><span><strong className="block">{committeeUnavailableTitle}</strong>{committeeUnavailableMessage}</span></span><button type="button" className={secondary} onClick={() => setReloadKey((value) => value + 1)}><LuRefreshCw size={13} aria-hidden="true"/>Try again</button></div></section>;

  return <section className={`${panel} space-y-5`} aria-label="Evaluation committee">
    {header}
    {error && <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"><LuCircleAlert className="mt-0.5 shrink-0" size={16}/>{error}</div>}
    {notice && noticeTone === 'warning' && <div role="status" className={warning}><span className="flex items-start gap-2"><LuCircleAlert className="mt-0.5 shrink-0" size={16}/>{notice}</span></div>}
    {notice && noticeTone === 'success' && <div role="status" className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"><LuCircleCheck size={16}/>{notice}</div>}
    {loading && !overview && <p role="status" className="m-0 text-sm text-muted">Loading the committee…</p>}
    {overview && <>
      {initialCriteria?.criteria.length && !overview.criteria_locked
        ? <CriteriaFromStep overview={overview} criteria={initialCriteria} busy={busy} onEdit={onEditCriteria} onSave={(payload) => act(() => committeeApi.saveCriteria(solicitation.id, payload), 'The committee will score against these criteria.')} />
        : <CriteriaSection key={`criteria-${solicitation.id}-${overview.criteria.map((item) => item.id).join('.')}`} overview={overview} initial={initialCriteria} busy={busy} onSave={(payload) => act(() => committeeApi.saveCriteria(solicitation.id, payload), 'Criteria and weights saved.')} />}
      <MembersSection overview={overview} busy={busy}
        onInvite={(member) => act(() => committeeApi.invite(solicitation.id, member), (updated) => deliveryNotice(latestFor(updated, member.email), `Invitation emailed to ${member.email}.`))}
        onResend={(assignment) => act(() => committeeApi.resend(solicitation.id, assignment.id), (updated) => deliveryNotice(updated.assignments.find((item) => item.id === assignment.id), `A new link was emailed to ${assignment.member_email}. The old link no longer works.`))}
        onRevoke={(assignment) => act(() => committeeApi.revoke(solicitation.id, assignment.id), `${assignment.member_name} was removed from the committee. Their link no longer works.`)} />
      <ResultsSection overview={overview} busy={busy} onOpenAward={onOpenAward}
        onRecord={async (payload) => { if (await act(() => committeeApi.recordRecommendation(solicitation.id, payload), 'The committee recommendation was recorded. It now supports the award.')) onRecommendationRecorded?.(); }} />
    </>}
  </section>;
}

/** The same criteria, compared without ids or formatting, so "50" and "50.00" match. */
const criteriaKey = (technical: string, commercial: string, rows: Array<Pick<CommitteeCriterion, 'section' | 'name' | 'weight' | 'guidance'>>) =>
  JSON.stringify([Number(technical), Number(commercial), ...rows.map((row) => [row.section, row.name.trim(), Number(row.weight), row.guidance.trim()])]);

/**
 * Criteria are edited once, in the Criteria step. Here they are shown read-only and handed to the
 * committee with one click, or updated when they have changed since.
 */
function CriteriaFromStep({ overview, criteria, busy, onEdit, onSave }: {
  overview: CommitteeOverview;
  criteria: CommitteeCriteriaPayload;
  busy: boolean;
  onEdit?: () => void;
  onSave: (payload: CommitteeCriteriaPayload) => Promise<boolean>;
}) {
  const [deadline, setDeadline] = useState(overview.deadline?.slice(0, 10) ?? '');
  const saved = overview.criteria.length > 0;
  const changed = saved && criteriaKey(criteria.technical_weight, criteria.commercial_weight, criteria.criteria)
    !== criteriaKey(overview.technical_weight, overview.commercial_weight, overview.criteria);
  const deadlineChanged = (overview.deadline?.slice(0, 10) ?? '') !== deadline;
  const save = () => onSave({ ...criteria, deadline: deadline ? `${deadline}T17:00:00+03:00` : null });

  return <section className="space-y-3" aria-labelledby="committee-criteria-heading">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h4 id="committee-criteria-heading" className="m-0 text-sm font-bold">1. Criteria and weights</h4>
        <p className="mb-0 mt-1 text-xs text-muted">From the Criteria step. Technical {Number(criteria.technical_weight)}% · Commercial {Number(criteria.commercial_weight)}%. They lock as soon as a member opens their link.</p>
      </div>
      {onEdit && <button type="button" className={secondary} onClick={onEdit}>Change in the Criteria step</button>}
    </div>
    <div className="overflow-x-auto rounded-lg border border-line"><table className="w-full min-w-[520px] text-left text-sm"><thead className="bg-surface text-xs uppercase text-muted"><tr><th className="px-3 py-2">Section</th><th className="px-3 py-2">Criterion</th><th className="px-3 py-2 text-right">Weight in section</th></tr></thead>
      <tbody className="divide-y divide-line">{criteria.criteria.map((item, index) => <tr key={`${item.section}-${index}`}><td className="px-3 py-2 capitalize text-muted">{item.section}</td><td className="px-3 py-2"><strong className="block">{item.name}</strong>{item.guidance && <small className="text-xs text-muted">{item.guidance}</small>}</td><td className="px-3 py-2 text-right tabular-nums">{Number(item.weight)}%</td></tr>)}</tbody></table></div>
    {changed && <p role="status" className="m-0 rounded-lg border border-warning-border bg-warning-bg p-3 text-sm text-warning-text">These criteria changed in the Criteria step after the committee received them. Update the committee before members open their links.</p>}
    <div className="flex flex-wrap items-end justify-between gap-3">
      <label className="text-xs font-semibold">Scores due (optional)<Input type="date" value={deadline} onChange={(event) => setDeadline(event.target.value)} className="mt-1 w-full"/></label>
      {!saved ? <button type="button" className={primary} disabled={busy} onClick={() => void save()}>Use these criteria</button>
        : changed || deadlineChanged ? <button type="button" className={primary} disabled={busy} onClick={() => void save()}>Update committee criteria</button>
          : <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-success-text"><LuCircleCheck size={15} aria-hidden="true"/>The committee has these criteria</span>}
    </div>
  </section>;
}

function CriteriaSection({ overview, initial, busy, onSave }: { overview: CommitteeOverview; initial?: CommitteeCriteriaPayload; busy: boolean; onSave: (payload: Parameters<typeof committeeApi.saveCriteria>[1]) => Promise<boolean> }) {
  const seed = !overview.criteria.length && initial?.criteria.length ? initial : null;
  const [technicalWeight, setTechnicalWeight] = useState(overview.criteria.length ? String(Number(overview.technical_weight)) : seed?.technical_weight ?? '');
  const [commercialWeight, setCommercialWeight] = useState(overview.criteria.length ? String(Number(overview.commercial_weight)) : seed?.commercial_weight ?? '');
  const [deadline, setDeadline] = useState(overview.deadline?.slice(0, 10) ?? '');
  const [rows, setRows] = useState<CriteriaDraft[]>(() => overview.criteria.length
    ? overview.criteria.map((item) => ({ key: String(item.id), section: item.section, name: item.name, weight: String(Number(item.weight)), guidance: item.guidance }))
    : seed ? seed.criteria.map((item) => ({ ...newRow(item.section), name: item.name, weight: item.weight, guidance: item.guidance }))
      : [newRow('technical'), newRow('commercial')]);
  const [problems, setProblems] = useState<string[]>([]);
  const locked = overview.criteria_locked;

  const update = (key: string, field: keyof CriteriaDraft, value: string) => setRows((current) => current.map((row) => row.key === key ? { ...row, [field]: value } : row));

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = criteriaProblems(rows, technicalWeight, commercialWeight);
    setProblems(found);
    if (found.length) return;
    await onSave({
      technical_weight: technicalWeight,
      commercial_weight: commercialWeight,
      deadline: deadline ? `${deadline}T17:00:00+03:00` : null,
      criteria: rows.map(({ section, name, weight, guidance }) => ({ section, name: name.trim(), weight, guidance: guidance.trim() })),
    });
  }

  if (locked) return <div className="space-y-2">
    <h4 className="m-0 text-sm font-bold">1. Criteria and weights</h4>
    <p className="m-0 text-xs text-muted">Locked because a member has opened their link. Technical {Number(overview.technical_weight)}% · Commercial {Number(overview.commercial_weight)}%{overview.deadline ? ` · Scores due ${formatDate(overview.deadline)}` : ''}</p>
    <div className="overflow-x-auto rounded-lg border border-line"><table className="w-full min-w-[520px] text-left text-sm"><thead className="bg-surface text-xs uppercase text-muted"><tr><th className="px-3 py-2">Section</th><th className="px-3 py-2">Criterion</th><th className="px-3 py-2 text-right">Weight in section</th></tr></thead><tbody className="divide-y divide-line">{overview.criteria.map((item) => <tr key={item.id}><td className="px-3 py-2 capitalize text-muted">{item.section}</td><td className="px-3 py-2"><strong className="block">{item.name}</strong>{item.guidance && <small className="text-xs text-muted">{item.guidance}</small>}</td><td className="px-3 py-2 text-right tabular-nums">{Number(item.weight)}%</td></tr>)}</tbody></table></div>
  </div>;

  return <form onSubmit={(event) => void save(event)} className="space-y-3" noValidate aria-label="Criteria and weights">
    <div><h4 className="m-0 text-sm font-bold">1. Criteria and weights</h4><p className="mb-0 mt-1 text-xs text-muted">Use the criteria published in the RFQ. They lock as soon as a member opens their link.</p></div>
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="text-xs font-semibold">Technical weight (%)<Input type="number" min="0" max="100" value={technicalWeight} onChange={(event) => setTechnicalWeight(event.target.value)} className="mt-1 w-full"/></label>
      <label className="text-xs font-semibold">Commercial weight (%)<Input type="number" min="0" max="100" value={commercialWeight} onChange={(event) => setCommercialWeight(event.target.value)} className="mt-1 w-full"/></label>
      <label className="text-xs font-semibold">Scores due (optional)<Input type="date" value={deadline} onChange={(event) => setDeadline(event.target.value)} className="mt-1 w-full"/></label>
    </div>
    <div className="overflow-x-auto rounded-lg border border-line"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-surface text-xs uppercase text-muted"><tr><th className="w-36 px-3 py-2">Section</th><th className="px-3 py-2">Criterion and guidance for members</th><th className="w-32 px-3 py-2">Weight in section (%)</th><th className="w-12 px-3 py-2"><span className="sr-only">Remove</span></th></tr></thead>
      <tbody className="divide-y divide-line">{rows.map((row, index) => <tr key={row.key} className="align-top">
        <td className="p-2"><Select aria-label={`Section of criterion ${index + 1}`} value={row.section} onChange={(event) => update(row.key, 'section', event.target.value)} className="w-full"><option value="technical">Technical</option><option value="commercial">Commercial</option></Select></td>
        <td className="space-y-1.5 p-2"><Input aria-label={`Name of criterion ${index + 1}`} placeholder="e.g. Meets the specification" value={row.name} onChange={(event) => update(row.key, 'name', event.target.value)} className="w-full"/><Input aria-label={`Guidance for criterion ${index + 1}`} placeholder="What a high score means (optional)" value={row.guidance} onChange={(event) => update(row.key, 'guidance', event.target.value)} className="w-full"/></td>
        <td className="p-2"><Input aria-label={`Weight of criterion ${index + 1}`} type="number" min="0" max="100" value={row.weight} onChange={(event) => update(row.key, 'weight', event.target.value)} className="w-full"/></td>
        <td className="p-2"><button type="button" aria-label={`Remove criterion ${index + 1}`} disabled={rows.length === 1} onClick={() => setRows((current) => current.filter((item) => item.key !== row.key))} className="rounded-md p-2 text-muted hover:bg-surface hover:text-rose-500 disabled:opacity-40"><LuTrash2 size={15}/></button></td>
      </tr>)}</tbody></table></div>
    {problems.length > 0 && <ul role="alert" className="m-0 list-disc space-y-1 pl-5 text-sm text-rose-700 dark:text-rose-300">{problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>}
    <div className="flex flex-wrap justify-between gap-2">
      <div className="flex gap-2"><button type="button" className={secondary} onClick={() => setRows((current) => [...current, newRow('technical')])}><LuPlus size={13}/>Technical criterion</button><button type="button" className={secondary} onClick={() => setRows((current) => [...current, newRow('commercial')])}><LuPlus size={13}/>Commercial criterion</button></div>
      <button type="submit" className={primary} disabled={busy}>Save criteria</button>
    </div>
  </form>;
}

function MembersSection({ overview, busy, onInvite, onResend, onRevoke }: {
  overview: CommitteeOverview;
  busy: boolean;
  onInvite: (member: { full_name: string; email: string }) => Promise<boolean>;
  onResend: (assignment: CommitteeAssignment) => Promise<boolean>;
  onRevoke: (assignment: CommitteeAssignment) => Promise<boolean>;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [formError, setFormError] = useState('');
  const [removing, setRemoving] = useState<CommitteeAssignment | null>(null);
  const active = overview.assignments.filter((item) => item.status !== 'REVOKED');
  const counted = active.filter((item) => item.status !== 'RECUSED');
  const submitted = counted.filter((item) => item.status === 'SUBMITTED').length;
  const ready = overview.criteria.length > 0;

  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!name.trim()) { setFormError('Enter the member’s name.'); return; }
    if (!emailPattern.test(cleanEmail)) { setFormError('Enter a valid email address.'); return; }
    if (active.some((item) => item.member_email.toLowerCase() === cleanEmail)) { setFormError('That person is already on this committee.'); return; }
    setFormError('');
    if (await onInvite({ full_name: name.trim(), email: cleanEmail })) { setName(''); setEmail(''); }
  }

  return <div className="space-y-3 border-t border-line pt-4">
    <div className="flex flex-wrap items-end justify-between gap-2"><div><h4 className="m-0 text-sm font-bold">2. Members</h4><p className="mb-0 mt-1 text-xs text-muted">Each member gets a private link by email. They declare any conflict before they can see the bids.</p></div><span className="text-xs font-semibold text-muted">{submitted} of {counted.length} submitted{overview.minimum_members ? ` · at least ${overview.minimum_members} needed` : ''}</span></div>
    {!ready ? <p className="m-0 rounded-lg bg-surface p-3 text-sm text-muted">Save the criteria first; members are scored against them.</p> :
      <form onSubmit={(event) => void invite(event)} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end" noValidate aria-label="Invite a committee member">
        {!!overview.available_members?.length && <label className="text-xs font-semibold sm:col-span-3">
          Previous committee members
          <Select className="mt-1 w-full" value={overview.available_members.some((member) => member.email === email) ? email : ''}
            onChange={(event) => {
              const member = overview.available_members?.find((entry) => entry.email === event.target.value);
              setName(member?.full_name ?? '');
              setEmail(member?.email ?? '');
            }}>
            <option value="">Enter a new member below</option>
            {overview.available_members.map((member) =>
              <option key={member.email} value={member.email}>{member.full_name} ? {member.email}</option>)}
          </Select>
        </label>}
        <label className="text-xs font-semibold">Member name<Input value={name} onChange={(event) => setName(event.target.value)} autoComplete="off" className="mt-1 w-full"/></label>
        <label className="text-xs font-semibold">Email address<Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="off" className="mt-1 w-full"/></label>
        <button type="submit" className={primary} disabled={busy}><LuMail size={15} aria-hidden="true"/>Send invitation</button>
        {formError && <p role="alert" className="m-0 text-sm text-rose-700 sm:col-span-3 dark:text-rose-300">{formError}</p>}
      </form>}
    {overview.assignments.length === 0 ? <p className="m-0 text-sm text-muted">No members invited yet.</p> :
      <ul className="m-0 divide-y divide-line rounded-lg border border-line p-0">{overview.assignments.map((item) => { const badge = statusBadge[item.status]; const closed = ['SUBMITTED', 'RECUSED', 'REVOKED'].includes(item.status); return <li key={item.id} className="flex list-none flex-wrap items-start justify-between gap-3 p-3">
        <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><strong className="text-sm">{item.member_name}</strong><Badge tone={badge.tone}>{badge.label}</Badge>{item.delivery_status === 'FAILED' && <Badge tone="danger">Email failed</Badge>}</div>
          <p className="mb-0 mt-1 text-xs text-muted">{item.member_email} · invited {formatDate(item.invited_at)}{item.submitted_at ? ` · submitted ${formatDateTime(item.submitted_at)}` : !closed ? ` · link valid until ${formatDate(item.link_expires_at)}` : ''}</p>
          {item.status === 'RECUSED' && item.declaration?.details && <p className="mb-0 mt-1 text-xs text-amber-700 dark:text-amber-300">Conflict: {item.declaration.details}</p>}</div>
        {!closed && <div className="flex gap-2"><button type="button" className={secondary} disabled={busy} onClick={() => void onResend(item)}>Send new link</button><button type="button" className={secondary} disabled={busy} onClick={() => setRemoving(item)}>Remove</button></div>}
      </li>; })}</ul>}
    <Dialog open={removing !== null} onClose={() => setRemoving(null)} size="sm" title="Remove this member?"
      description={removing ? `${removing.member_name} (${removing.member_email})` : undefined}
      footer={<div className="flex justify-end gap-2"><button type="button" className={secondary} onClick={() => setRemoving(null)}>Cancel</button><button type="button" className={primary} disabled={busy} onClick={() => { const target = removing; setRemoving(null); if (target) void onRevoke(target); }}>Remove member</button></div>}>
      <p className="m-0 text-sm">Their link stops working and any scores they saved are not counted. The removal is kept in the audit trail.</p>
    </Dialog>
  </div>;
}

function ResultsSection({ overview, busy, onRecord, onOpenAward }: {
  overview: CommitteeOverview;
  busy: boolean;
  onRecord: (payload: { decision: CommitteeDecision; quote: number | null; justification: string }) => Promise<void>;
  onOpenAward?: () => void;
}) {
  const ranked = useMemo(() => [...overview.consolidated].sort((a, b) => a.rank - b.rank), [overview.consolidated]);
  const [decision, setDecision] = useState<CommitteeDecision>('award');
  const [pickedQuote, setQuote] = useState<number | null>(null);
  const quote = pickedQuote ?? ranked[0]?.quote ?? null;
  const [justification, setJustification] = useState('');
  const [formError, setFormError] = useState('');
  const [openMember, setOpenMember] = useState<number | null>(null);
  const submittedMembers = overview.assignments.filter((item) => item.status === 'SUBMITTED');
  const complete = overview.status === 'COMPLETE' || overview.status === 'RECOMMENDED';
  const supplierFor = (id: number | null) => ranked.find((row) => row.quote === id)?.supplier_name ?? (id ? `Quote ${id}` : '—');

  async function record(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (decision === 'award' && !quote) { setFormError('Choose the quotation the committee recommends.'); return; }
    if (!justification.trim()) { setFormError('Summarise the committee’s reasons.'); return; }
    setFormError('');
    await onRecord({ decision, quote: decision === 'award' ? quote : null, justification: justification.trim() });
  }

  return <div className="space-y-3 border-t border-line pt-4">
    <div><h4 className="m-0 text-sm font-bold">3. Results</h4><p className="mb-0 mt-1 text-xs text-muted">{complete ? 'Every member has submitted or recused. These totals are final.' : 'Totals so far, from the members who have submitted. They are final once everyone has submitted or recused.'}</p></div>
    {ranked.length === 0 ? <p className="m-0 rounded-lg bg-surface p-3 text-sm text-muted">Results appear here when the first member submits.</p> :
      <div className="overflow-x-auto rounded-lg border border-line"><table className="w-full min-w-[640px] text-left text-sm"><thead className="bg-surface text-xs uppercase text-muted"><tr><th className="px-3 py-2">Rank</th><th className="px-3 py-2">Supplier</th><th className="px-3 py-2 text-right">Quoted</th><th className="px-3 py-2 text-right">Technical</th><th className="px-3 py-2 text-right">Commercial</th><th className="px-3 py-2 text-right">Weighted total</th><th className="px-3 py-2 text-right">Award votes</th></tr></thead>
        <tbody className="divide-y divide-line">{ranked.map((row) => <tr key={row.quote}><td className="px-3 py-2 font-semibold">#{row.rank}</td><td className="px-3 py-2 font-semibold">{row.supplier_name}</td><td className="whitespace-nowrap px-3 py-2 text-right">{formatMoney(row.amount, { currency: row.currency })}</td><td className="px-3 py-2 text-right tabular-nums">{Number(row.technical_score).toFixed(2)}</td><td className="px-3 py-2 text-right tabular-nums">{Number(row.commercial_score).toFixed(2)}</td><td className="px-3 py-2 text-right font-bold tabular-nums">{Number(row.weighted_total).toFixed(2)}</td><td className="px-3 py-2 text-right tabular-nums">{row.award_votes} / {row.evaluator_count}</td></tr>)}</tbody></table></div>}

    {submittedMembers.length > 0 && <div className="space-y-2"><h5 className="m-0 text-xs font-bold uppercase tracking-wide text-muted">Each member's evaluation</h5>
      {submittedMembers.map((member) => { const draft = draftFromScores(member.scores); const open = openMember === member.id; return <div key={member.id} className="rounded-lg border border-line bg-surface">
        <button type="button" aria-expanded={open} onClick={() => setOpenMember(open ? null : member.id)} className="flex w-full flex-wrap items-center justify-between gap-2 p-3 text-left"><span className="text-sm font-semibold">{member.member_name}</span><span className="text-xs text-muted">{member.recommendation ? `${decisionLabel[member.recommendation.decision]}${member.recommendation.decision === 'award' ? `: ${supplierFor(member.recommendation.quote)}` : ''}` : 'No recommendation'} · {open ? 'Hide scores' : 'Show scores'}</span></button>
        {open && <div className="space-y-3 border-t border-line p-3">
          {member.recommendation?.justification && <p className="m-0 whitespace-pre-wrap text-sm">{member.recommendation.justification}</p>}
          <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-xs"><thead className="text-muted"><tr><th className="py-1 pr-3">Criterion</th>{ranked.map((row) => <th key={row.quote} className="py-1 pr-3">{row.supplier_name}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">{overview.criteria.map((criterion) => <tr key={criterion.id} className="align-top"><td className="py-1.5 pr-3 font-semibold">{criterion.name}<span className="block font-normal capitalize text-muted">{criterion.section} · {Number(criterion.weight)}%</span></td>{ranked.map((row) => { const score = member.scores.find((item) => item.quote === row.quote && item.criterion === criterion.id); return <td key={row.quote} className="py-1.5 pr-3"><strong className="tabular-nums">{score ? Number(score.score) : '—'}</strong>{score?.comment && <span className="block text-muted">{score.comment}</span>}</td>; })}</tr>)}
              <tr><td className="py-1.5 pr-3 font-bold">Weighted total</td>{ranked.map((row) => { const total = weightedTotal(draft, row.quote, overview.criteria, overview.technical_weight, overview.commercial_weight); return <td key={row.quote} className="py-1.5 pr-3 font-bold tabular-nums">{total === null ? '—' : total.toFixed(2)}</td>; })}</tr></tbody></table></div>
        </div>}
      </div>; })}</div>}

    {overview.recommendation ? <article className="rounded-lg border border-emerald-300 bg-emerald-50/60 p-4 dark:border-emerald-900 dark:bg-emerald-950/20">
      <p className="m-0 text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Committee recommendation recorded</p>
      <h5 className="mb-0 mt-1 text-base font-bold">{decisionLabel[overview.recommendation.decision]}{overview.recommendation.decision === 'award' ? `: ${supplierFor(overview.recommendation.quote)}` : ''}</h5>
      <p className="mb-0 mt-1 text-xs text-muted">{overview.recommendation.recorded_by_name} · {formatDateTime(overview.recommendation.recorded_at)}</p>
      <p className="mb-0 mt-2 whitespace-pre-wrap text-sm">{overview.recommendation.justification}</p>
      {overview.recommendation.decision === 'award' && onOpenAward && <button type="button" className={`${primary} mt-3`} onClick={onOpenAward}>Continue to award</button>}
    </article> : complete ? <form onSubmit={(event) => void record(event)} className="space-y-3 rounded-lg border border-line p-3" noValidate aria-label="Record the committee recommendation">
      <h5 className="m-0 text-sm font-bold">Record the committee's recommendation</h5>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold">Decision<Select value={decision} onChange={(event) => setDecision(event.target.value as CommitteeDecision)} className="mt-1 w-full"><option value="award">Award</option><option value="rebid">Rebid</option><option value="reject">Reject all bids</option></Select></label>
        {decision === 'award' && <label className="text-xs font-semibold">Recommended quotation<Select value={quote ?? ''} onChange={(event) => setQuote(event.target.value ? Number(event.target.value) : null)} className="mt-1 w-full">{ranked.map((row) => <option key={row.quote} value={row.quote}>#{row.rank} {row.supplier_name} · {Number(row.weighted_total).toFixed(2)}</option>)}</Select></label>}
      </div>
      <label className="block text-xs font-semibold" htmlFor="committee-justification">Reasons<Textarea id="committee-justification" rows={3} maxLength={2000} value={justification} onChange={(event) => setJustification(event.target.value)} placeholder="Summarise the committee's findings." className="mt-1 w-full"/></label>
      {formError && <p role="alert" className="m-0 text-sm text-rose-700 dark:text-rose-300">{formError}</p>}
      <div className="flex justify-end"><button type="submit" className={primary} disabled={busy}>Record recommendation</button></div>
    </form> : <p className="m-0 text-xs text-muted">The recommendation can be recorded once every member has submitted or recused{overview.minimum_members ? ` and at least ${overview.minimum_members} have submitted` : ''}.</p>}
  </div>;
}
