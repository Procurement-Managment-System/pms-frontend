import { useEffect, useState } from 'react';
import { LuFlag } from 'react-icons/lu';
import {
  ISSUE_SEVERITIES,
  issueReference,
  issuesApi,
  type IssuePerson,
  type IssueSeverity,
  type IssueTarget,
} from '../../api/audit/workspace.ts';
import { auditUnavailableMessage } from '../../api/audit/auditor.ts';
import {
  Button,
  DatePicker,
  Dialog,
  FormField,
  Input,
  Select,
  Textarea,
} from '../../design-system/index.ts';
import { AuditNotice } from './auditorShared.tsx';
import { EvidenceFiles } from './issueParts.tsx';

type Field = 'title' | 'description' | 'owner' | 'due';
const today = () => new Date().toISOString().slice(0, 10);

/**
 * Raises an issue on a record or an Activity event. The record itself is never changed;
 * the owner is asked to reply by the due date.
 */
export function RaiseIssueDialog({
  target,
  onClose,
  onRaised,
}: {
  target: IssueTarget | null;
  onClose: () => void;
  onRaised: (reference: string, id: number) => void;
}) {
  const open = target !== null;
  const [title, setTitle] = useState('');
  const [severity, setSeverity] = useState<IssueSeverity>('medium');
  const [description, setDescription] = useState('');
  const [recommendation, setRecommendation] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [due, setDue] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [owners, setOwners] = useState<IssuePerson[]>([]);
  const [ownersError, setOwnersError] = useState('');
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);
  const fix = (field: Field) => setErrors((current) => ({ ...current, [field]: undefined }));

  useEffect(() => {
    if (!open) return undefined;
    const controller = new AbortController();
    issuesApi
      .owners(controller.signal)
      .then((people) => {
        if (controller.signal.aborted) return;
        setOwners(people);
        setOwnersError('');
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setOwnersError(auditUnavailableMessage(reason, 'issue owners'));
      });
    return () => controller.abort();
  }, [open]);

  const reset = () => {
    setTitle('');
    setSeverity('medium');
    setDescription('');
    setRecommendation('');
    setOwnerId('');
    setDue('');
    setFiles([]);
    setErrors({});
    setSubmitError('');
  };

  const close = () => {
    reset();
    onClose();
  };

  const submit = async () => {
    if (!target) return;
    const next: Partial<Record<Field, string>> = {};
    if (!title.trim()) next.title = 'Give the issue a title.';
    if (!description.trim()) next.description = 'Say what you found.';
    if (!ownerId) next.owner = 'Choose who must reply.';
    if (!due) next.due = 'Choose a due date.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    setSubmitError('');
    try {
      const created = await issuesApi.create({
        title: title.trim(),
        severity,
        description: description.trim(),
        recommendation: recommendation.trim(),
        owner_id: Number(ownerId),
        due_date: due,
        target,
        files,
      });
      reset();
      onRaised(issueReference(created), created.id);
    } catch (reason) {
      setSubmitError(auditUnavailableMessage(reason, 'raising issues'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      size="lg"
      className="auditor-dialog"
      title="Raise issue"
      description={target?.label}
      footer={
        <>
          <Button variant="outline" onClick={close}>
            Cancel
          </Button>
          <Button
            iconStart={<LuFlag aria-hidden="true" />}
            loading={saving}
            onClick={() => void submit()}
          >
            Raise issue
          </Button>
        </>
      }
    >
      <div className="auditor-stack">
        {ownersError && <AuditNotice>{ownersError}</AuditNotice>}
        <FormField label="Title" required error={errors.title}>
          <Input
            value={title}
            maxLength={200}
            onChange={(event) => {
              setTitle(event.target.value);
              fix('title');
            }}
          />
        </FormField>
        <FormField
          label="Severity"
          required
          hint={severity === 'critical' ? 'Critical alerts the CFO and board.' : undefined}
        >
          <div className="auditor-segmented" role="radiogroup" aria-label="Severity">
            {ISSUE_SEVERITIES.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={severity === option.value}
                className={`auditor-segmented__item auditor-segmented__item--${option.value}${
                  severity === option.value ? ' auditor-segmented__item--on' : ''
                }`}
                onClick={() => setSeverity(option.value)}
              >
                <span
                  className={`auditor-severity-dot auditor-severity-dot--${option.value}`}
                  aria-hidden="true"
                />
                {option.label}
              </button>
            ))}
          </div>
        </FormField>
        <FormField label="Finding" required error={errors.description}>
          <Textarea
            rows={4}
            maxLength={4000}
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              fix('description');
            }}
          />
        </FormField>
        <FormField label="Recommendation">
          <Textarea
            rows={3}
            maxLength={4000}
            value={recommendation}
            onChange={(event) => setRecommendation(event.target.value)}
          />
        </FormField>
        <div className="auditor-form-grid">
          <FormField label="Owner" required error={errors.owner}>
            <Select
              value={ownerId}
              placeholder="Choose a person"
              options={owners.map((person) => ({ value: String(person.id), label: person.name }))}
              onChange={(event) => {
                setOwnerId(event.target.value);
                fix('owner');
              }}
            />
          </FormField>
          <FormField label="Due" required error={errors.due}>
            <DatePicker
              value={due}
              min={today()}
              onChange={(event) => {
                setDue(event.target.value);
                fix('due');
              }}
            />
          </FormField>
        </div>
        <FormField label="Evidence">
          <EvidenceFiles files={files} onChange={setFiles} />
        </FormField>
        {submitError && <AuditNotice tone="danger">{submitError}</AuditNotice>}
      </div>
    </Dialog>
  );
}
