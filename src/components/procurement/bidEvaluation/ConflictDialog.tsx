import { useState } from 'react';
import { Button, Dialog, Textarea } from '../../../design-system/ui/index.ts';
import { ChoiceCards } from './ChoiceCards.tsx';

export type ConflictStatus = 'none' | 'declared' | 'recused';

export interface ConflictDialogProps {
  open: boolean;
  requisitionCode: string;
  supplierNames: string[];
  saving: boolean;
  error: string;
  onCancel: () => void;
  onSubmit: (declaration: { status: ConflictStatus; details: string }) => void;
}

const listNames = (names: string[]) => names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`;

/** The conflict of interest check, asked the first time the officer goes to score a requisition. */
export function ConflictDialog(props: ConflictDialogProps) {
  return props.open ? <ConflictDialogContent {...props} /> : null;
}

function ConflictDialogContent({ open, requisitionCode, supplierNames, saving, error, onCancel, onSubmit }: ConflictDialogProps) {
  const [status, setStatus] = useState<ConflictStatus>('none');
  const [details, setDetails] = useState('');
  const [problem, setProblem] = useState('');

  function confirm() {
    if (status !== 'none' && !details.trim()) { setProblem('Describe the interest or your reason for stepping aside.'); return; }
    setProblem('');
    onSubmit({ status, details: details.trim() });
  }

  return <Dialog open={open} onClose={onCancel} title={`Before you score ${requisitionCode}`}
    description={supplierNames.length ? `Do you have any personal or business link to ${listNames(supplierNames)}?` : 'Do you have any personal or business link to the bidders?'}
    footer={<div className="flex flex-wrap items-center justify-between gap-3"><p className="m-0 text-xs text-muted">Saved to the requisition and the audit trail.</p><div className="flex gap-2"><Button variant="outline" onClick={onCancel}>Cancel</Button><Button loading={saving} onClick={confirm}>Confirm and continue</Button></div></div>}>
    <div className="space-y-4">
      <ChoiceCards label="Your declaration" columnsClassName="grid-cols-1" value={status} onValueChange={setStatus} options={[
        { value: 'none', title: 'No conflict', description: 'I have no interest in any of these suppliers.' },
        { value: 'declared', title: 'I have a conflict', description: 'Explain it below. You won’t be able to score.' },
        { value: 'recused', title: 'I’m stepping aside', description: 'Someone else should evaluate this requisition.' },
      ]} />
      <label className="block text-sm font-semibold" htmlFor="conflict-details">Details {status === 'none' ? '(optional)' : '(required)'}
        <Textarea id="conflict-details" rows={3} maxLength={2000} value={details} onChange={(event) => setDetails(event.target.value)} placeholder={status === 'none' ? 'Add any context…' : 'Describe the interest or your reason for stepping aside.'} className="mt-1.5 w-full" />
      </label>
      {(problem || error) && <p role="alert" className="m-0 text-sm text-danger-text">{problem || error}</p>}
    </div>
  </Dialog>;
}
