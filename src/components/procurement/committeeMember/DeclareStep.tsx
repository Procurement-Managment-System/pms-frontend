import { useEffect, useRef, useState, type FormEvent } from 'react';
import { LuArrowLeft, LuArrowRight, LuCheck, LuTriangleAlert } from 'react-icons/lu';
import { committeeMemberApi, type CommitteeMemberAssignment } from '../../../api/procurement/committee.ts';
import { Button, Card, Checkbox, Dialog, Textarea } from '../../../design-system/ui/index.ts';
import { initials } from '../../../design-system/ui/Avatar/initials.ts';
import { formatDate } from '../../../lib/format/index.ts';
import { ChoiceCards } from '../bidEvaluation/ChoiceCards.tsx';

export interface DeclareStepProps {
  token: string;
  assignment: CommitteeMemberAssignment;
  onSaved: (value: CommitteeMemberAssignment) => void;
  onBack: () => void;
}

export function SuppliersStep({ bidders, onContinue, onRetry }: {
  bidders: CommitteeMemberAssignment['bidders'];
  onContinue: () => void;
  onRetry: () => void;
}) {
  return (
    <Card as="section" aria-labelledby="committee-suppliers-heading" className="space-y-4">
      <div>
        <h2 id="committee-suppliers-heading" className="m-0 text-lg font-bold">Suppliers who submitted bids</h2>
        <p className="mb-0 mt-1 text-sm text-muted">Review these supplier names before you declare any conflict of interest.</p>
      </div>
      {bidders?.length ? (
        <ul className="m-0 list-none divide-y divide-line rounded-card border border-line p-0" aria-label="Bidding suppliers">
          {bidders.map((bidder) => (
            <li key={bidder.id ?? bidder.name} className="flex items-center gap-3 px-3 py-2.5">
              <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-control bg-accent-soft text-xs font-bold text-accent-ink">{initials(bidder.name)}</span>
              <strong className="min-w-0 break-words text-sm">{bidder.name}</strong>
            </li>
          ))}
        </ul>
      ) : (
        <p role="status" className="m-0 text-sm text-muted">
          {bidders ? 'No suppliers have submitted bids for this solicitation. Contact the procurement officer.' : 'The supplier list is unavailable. Try loading it again.'}
        </p>
      )}
      <div className="flex justify-end border-t border-line pt-4">
        {bidders?.length ? <Button iconEnd={<LuArrowRight />} onClick={onContinue}>Continue to declaration</Button> :
          <Button variant="outline" onClick={onRetry}>Reload suppliers</Button>}
      </div>
    </Card>
  );
}

/** Record the member's decision after they have seen the bidder list. */
export function DeclareStep({ token, assignment, onSaved, onBack }: DeclareStepProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [choice, setChoice] = useState<'none' | 'recused' | null>(null);
  const [details, setDetails] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmRecusal, setConfirmRecusal] = useState(false);
  const criteriaCount = assignment.criteria.length;
  useEffect(() => { heading.current?.focus(); }, []);

  async function save() {
    setSaving(true); setError('');
    try {
      onSaved(await committeeMemberApi.declare(token, { status: choice!, details: details.trim() }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Your declaration could not be saved.');
    } finally {
      setSaving(false); setConfirmRecusal(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!choice) { setError('Choose whether you have a conflict of interest.'); return; }
    if (choice === 'recused' && !details.trim()) { setError('Describe the conflict, for the record.'); return; }
    if (choice === 'none' && !confirmed) { setError('Confirm the declaration before you continue.'); return; }
    setError('');
    if (choice === 'recused') setConfirmRecusal(true);
    else void save();
  }

  return <div className="grid gap-4 lg:grid-cols-3">
    <Card as="section" className="lg:col-span-2">
      <form className="space-y-4" onSubmit={submit} noValidate aria-label="Conflict of interest declaration">
        <div><h2 ref={heading} tabIndex={-1} className="m-0 text-lg font-bold">Declare a conflict of interest</h2>
          <p className="mb-0 mt-1 text-sm text-muted">Do you, your family or a business you’re part of have any link to a supplier on the list?</p></div>
        <ChoiceCards label="Your declaration" value={choice} onValueChange={(value) => { setChoice(value); setError(''); }} options={[
          { value: 'none', title: 'No, I have no link to them', description: 'You’ll go straight on to scoring.', icon: <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-control bg-success-bg text-success-text"><LuCheck /></span> },
          { value: 'recused', title: 'Yes, I have a link', description: 'You’ll be stepped aside. The procurement officer is told, and you won’t see the bids.', icon: <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-control bg-warning-bg text-warning-text"><LuTriangleAlert /></span> },
        ]} />
        {choice === 'recused' && <label className="block text-sm font-semibold" htmlFor="conflict-details">Describe the conflict<Textarea id="conflict-details" rows={3} maxLength={2000} value={details} onChange={(event) => setDetails(event.target.value)} className="mt-1.5 w-full" /></label>}
        {choice === 'none' && <div className="rounded-card border border-line bg-surface p-3"><Checkbox label="I confirm this is true. If a conflict comes up while I’m scoring, I’ll tell the procurement officer straight away." checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /></div>}
        {error && <p role="alert" className="m-0 text-sm text-danger-text">{error}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <Button type="button" variant="outline" disabled={saving} iconStart={<LuArrowLeft />} onClick={onBack}>Back to suppliers</Button>
          <Button type="submit" loading={saving} iconEnd={choice === 'recused' ? undefined : <LuArrowRight />}>{choice === 'recused' ? 'Step aside' : 'Continue to scoring'}</Button>
        </div>
        <Dialog open={confirmRecusal} onClose={() => setConfirmRecusal(false)} size="sm" title="Step aside from this evaluation?"
          footer={<div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setConfirmRecusal(false)}>Cancel</Button><Button loading={saving} onClick={() => void save()}>Step aside</Button></div>}>
          <p className="m-0 text-sm">You won’t be able to see or score the bids for {assignment.solicitation.reference}, and this can’t be changed from your link.</p>
        </Dialog>
      </form>
    </Card>
    <Card as="section" padding="sm" className="h-fit space-y-3 text-sm" aria-label="How this works">
      <h2 className="m-0 text-base font-bold">How this works</h2>
      <ol className="mt-0 list-decimal space-y-1 pl-5 marker:text-muted">
        <li>Declare any conflict (now)</li>
        <li>Score each bid 0–100 on {criteriaCount} {criteriaCount === 1 ? 'criterion' : 'criteria'}</li>
        <li>Review your ranking, recommend, submit</li>
      </ol>
      <p className="m-0 text-muted">Your work saves automatically. You can close this page and come back with the same link until {formatDate(assignment.link_expires_at)}.</p>
    </Card>
  </div>;
}
