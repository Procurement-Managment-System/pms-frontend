import { useState } from 'react';
import { LuDownload } from 'react-icons/lu';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import {
  fulfilmentApi,
  type MilestoneDecision,
  type MilestoneStatus,
  type ServiceMilestone,
} from '../../api/requisitions/fulfilment.ts';
import { Badge, Button, Card, DashboardFrame, FormField, RadioGroup, Textarea } from '../../design-system/index.ts';
import { formatDate, formatMoney } from '../../lib/format/index.ts';
import { sumAmounts } from '../../utils/contractLines.ts';

const STATUS: Record<MilestoneStatus, { label: string; tone: 'neutral' | 'warning' | 'success' | 'danger' | 'info' }> = {
  NOT_STARTED: { label: 'Not started', tone: 'neutral' },
  AWAITING_CONFIRMATION: { label: 'Awaiting your confirmation', tone: 'warning' },
  CONFIRMED: { label: 'Confirmed', tone: 'success' },
  RETURNED: { label: 'Returned to supplier', tone: 'info' },
  REJECTED: { label: 'Not delivered', tone: 'danger' },
};

const DECISIONS: { value: MilestoneDecision; label: string; description: string; action: string }[] = [
  { value: 'CONFIRMED', label: 'Delivered in full', description: 'The milestone is confirmed and its invoice can be paid.', action: 'Confirm delivery' },
  { value: 'RETURNED', label: 'Partly delivered', description: 'Return it to the supplier with what is still missing.', action: 'Return to supplier' },
  { value: 'REJECTED', label: 'Not delivered', description: 'Reject the evidence. Procurement is notified.', action: 'Reject evidence' },
];

interface Props {
  request: RequisitionRecord;
  milestone: ServiceMilestone;
  onBack: () => void;
  /** Called after the decision is saved, so the request can be reloaded. */
  onDone: (message: string) => void;
}

/** The requester confirms whether a service milestone the supplier marked done was delivered. */
export function ConfirmServiceDelivery({ request, milestone, onBack, onDone }: Props) {
  const contract = request.contract;
  const milestones = contract?.milestones ?? [milestone];
  const position = milestones.findIndex((item) => item.id === milestone.id) + 1;
  const [decision, setDecision] = useState<MilestoneDecision | null>(null);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const chosen = DECISIONS.find((item) => item.value === decision);
  const confirmedTotal = sumAmounts(milestones.filter((item) => item.status === 'CONFIRMED').map((item) => item.amount));
  const contractTotal = contract?.value ?? sumAmounts(milestones.map((item) => item.amount));
  const status = STATUS[milestone.status] ?? STATUS.NOT_STARTED;

  async function submit() {
    if (!contract || saving) return;
    if (!decision) return setError('Choose whether the milestone was delivered.');
    if (decision !== 'CONFIRMED' && !comment.trim()) return setError('Say what is missing or why the service was not delivered.');
    setSaving(true);
    setError('');
    try {
      await fulfilmentApi.confirmMilestone(contract.id, milestone.id, { decision, comment: comment.trim() });
      onDone(decision === 'CONFIRMED'
        ? `“${milestone.title}” is confirmed. Its invoice can now be paid.`
        : decision === 'RETURNED'
          ? `“${milestone.title}” was returned to the supplier.`
          : `The evidence for “${milestone.title}” was rejected. Procurement has been notified.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Your decision could not be saved. Try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <DashboardFrame
      title="Confirm service delivery"
      description={`REQ-${String(request.id).padStart(4, '0')} · ${request.title || 'Requisition'}`}
      back={{ label: `REQ-${String(request.id).padStart(4, '0')}`, onClick: onBack }}
    >
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="grid gap-4 lg:col-span-2">
          <Card as="section" padding="md" aria-labelledby="milestone-heading" className="grid gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="milestone-heading" className="m-0 text-lg font-semibold text-content">{milestone.title}</h2>
                <Badge tone={status.tone}>{status.label}</Badge>
              </div>
              <p className="mb-0 mt-1 text-sm text-muted">
                Milestone {position || 1} of {milestones.length}{contract ? ` · Contract ${contract.reference}` : ''}{contract?.supplier_name ? ` · ${contract.supplier_name}` : ''}
              </p>
            </div>
            <dl className="m-0 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-muted">Supplier marked done</dt><dd className="m-0 mt-1 font-semibold text-content">{formatDate(milestone.marked_done_at, { missing: 'Not yet' })}</dd></div>
              <div><dt className="text-muted">Due date</dt><dd className="m-0 mt-1 font-semibold text-content">{formatDate(milestone.due_date)}</dd></div>
              <div><dt className="text-muted">Milestone amount</dt><dd className="m-0 mt-1 font-semibold text-content">{formatMoney(milestone.amount, { currency: contract?.currency })}</dd></div>
              {contract?.terms && <div><dt className="text-muted">Acceptance criteria</dt><dd className="m-0 mt-1 whitespace-pre-wrap text-content">{contract.terms}</dd></div>}
            </dl>
          </Card>

          <Card as="section" padding="md" aria-labelledby="evidence-heading" className="grid gap-3">
            <h2 id="evidence-heading" className="m-0 text-base font-semibold text-content">Supplier evidence ({milestone.evidence?.length ?? 0})</h2>
            {milestone.evidence?.length ? milestone.evidence.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line p-3">
                <div className="min-w-0">
                  <p className="m-0 font-semibold text-content">{item.title}</p>
                  {item.description && <p className="mb-0 mt-1 text-sm text-muted">{item.description}</p>}
                </div>
                {item.download_url && (
                  <Button size="sm" variant="outline" iconStart={<LuDownload aria-hidden="true" />} onClick={() => { void fulfilmentApi.downloadEvidence(item).catch(() => setError('The evidence could not be downloaded.')); }}>
                    {item.file_name || 'Download'}
                  </Button>
                )}
              </div>
            )) : <p className="m-0 text-sm text-muted">The supplier has not attached evidence for this milestone.</p>}
          </Card>

          <Card as="section" padding="md" aria-labelledby="decision-heading" className="grid gap-4">
            <h2 id="decision-heading" className="m-0 text-base font-semibold text-content">Your decision</h2>
            <RadioGroup
              legend="Was this milestone delivered as agreed?"
              options={DECISIONS.map(({ value, label, description }) => ({ value, label, description }))}
              value={decision}
              onValueChange={(value) => { setDecision(value as MilestoneDecision); setError(''); }}
              required
            />
            <FormField label="Comment" hint={decision && decision !== 'CONFIRMED' ? 'Required: say what is missing or wrong.' : 'Optional when confirming.'} required={Boolean(decision && decision !== 'CONFIRMED')}>
              <Textarea value={comment} onChange={(event) => { setComment(event.target.value); setError(''); }} maxLength={1000} />
            </FormField>
            {error && <p className="m-0 text-sm text-danger-text" role="alert">{error}</p>}
            <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-3">
              <Button variant="outline" onClick={onBack}>Cancel</Button>
              <Button variant={decision === 'REJECTED' ? 'danger' : 'primary'} loading={saving} disabled={!contract || saving} onClick={() => void submit()}>
                {chosen?.action ?? 'Confirm delivery'}
              </Button>
            </div>
          </Card>
        </div>

        <div className="grid gap-4">
          <Card as="section" padding="md" aria-labelledby="milestones-heading" className="grid gap-3">
            <h2 id="milestones-heading" className="m-0 text-base font-semibold text-content">Contract milestones</h2>
            <ol className="m-0 grid list-none gap-3 p-0">
              {milestones.map((item) => {
                const itemStatus = STATUS[item.status] ?? STATUS.NOT_STARTED;
                return (
                  <li key={item.id} className={`rounded-lg border p-3 ${item.id === milestone.id ? 'border-accent' : 'border-line'}`}>
                    <p className="m-0 text-sm font-semibold text-content">{item.title}</p>
                    <p className="mb-2 mt-1 text-xs text-muted">Due {formatDate(item.due_date)} · {formatMoney(item.amount, { currency: contract?.currency })}</p>
                    <Badge tone={itemStatus.tone}>{itemStatus.label}</Badge>
                  </li>
                );
              })}
            </ol>
            <p className="m-0 border-t border-line pt-3 text-sm text-content">
              Confirmed <strong>{formatMoney(confirmedTotal, { currency: contract?.currency })}</strong> of {formatMoney(contractTotal, { currency: contract?.currency })}
            </p>
          </Card>
          <Card as="section" padding="md" aria-label="What happens next">
            <p className="m-0 text-sm text-muted">When you confirm, the supplier’s invoice for this milestone is matched and goes to Finance for payment.</p>
          </Card>
        </div>
      </div>
    </DashboardFrame>
  );
}
