import { useMemo, useState } from 'react';
import { LuSend } from 'react-icons/lu';
import {
  auditorApi,
  auditUnavailableMessage,
  type AuditFindingDetail,
  type AuditRecordRef,
  type Severity,
} from '../../api/audit/auditor.ts';
import {
  Badge,
  Button,
  DashboardPanel,
  DatePicker,
  FormField,
  Input,
  RadioGroup,
  Select,
  Textarea,
} from '../../design-system/index.ts';
import { todayInKampala } from '../../lib/format/index.ts';
import { AuditNotice, AuditorFrame } from './auditorShared.tsx';
import { useAuditResource } from './auditorHelpers.ts';

import { EvidenceEditor, LinkedRecordsEditor } from './FindingFormPanels.tsx';

export interface FindingPrefill {
  title?: string;
  requirement?: string;
  condition?: string;
  records?: AuditRecordRef[];
  exceptions?: { id: number; reference: string }[];
}

type Field = 'title' | 'area' | 'risk' | 'condition' | 'recommendation' | 'responsible' | 'due';

interface FindingFormPageProps {
  findingId: number | null;
  prefill?: FindingPrefill;
  onCancel: () => void;
  onSaved: (message: string) => void;
}

/** Loads a saved finding first, so the form starts from its values. */
export function FindingFormPage(props: FindingFormPageProps) {
  const existing = useAuditResource<AuditFindingDetail | null>(
    (signal) =>
      props.findingId ? auditorApi.finding(props.findingId, signal) : Promise.resolve(null),
    [props.findingId],
    'this finding',
  );
  if (props.findingId && !existing.data) {
    return (
      <AuditorFrame title="Finding" back={{ label: 'Findings', onClick: props.onCancel }}>
        {existing.error ? (
          <AuditNotice>
            {existing.error}{' '}
            <button type="button" className="auditor-link" onClick={existing.reload}>
              Try again
            </button>
          </AuditNotice>
        ) : (
          <p className="auditor-empty" role="status">
            Loading finding…
          </p>
        )}
      </AuditorFrame>
    );
  }
  return <FindingForm {...props} finding={existing.data} />;
}

function FindingForm({
  finding,
  prefill,
  onCancel,
  onSaved,
}: FindingFormPageProps & { finding: AuditFindingDetail | null }) {
  const options = useAuditResource(
    (signal) => auditorApi.formOptions(signal),
    [],
    'finding options',
  );
  const [title, setTitle] = useState(finding?.title ?? prefill?.title ?? '');
  const [area, setArea] = useState(finding?.area ?? '');
  const [requirement, setRequirement] = useState(
    finding?.requirement ?? prefill?.requirement ?? '',
  );
  const [risk, setRisk] = useState<Severity | ''>(finding?.risk ?? '');
  const [condition, setCondition] = useState(finding?.condition ?? prefill?.condition ?? '');
  const [cause, setCause] = useState(finding?.cause ?? '');
  const [effect, setEffect] = useState(finding?.effect ?? '');
  const [recommendation, setRecommendation] = useState(finding?.recommendation ?? '');
  const [responsible, setResponsible] = useState(
    finding?.responsible_id == null ? '' : String(finding.responsible_id),
  );
  const [due, setDue] = useState(finding?.response_due ?? '');
  const [records, setRecords] = useState<AuditRecordRef[]>(
    finding?.records ?? prefill?.records ?? [],
  );
  const [exceptions, setExceptions] = useState(finding?.exceptions ?? prefill?.exceptions ?? []);
  const [evidence, setEvidence] = useState<AuditFindingDetail['evidence']>(finding?.evidence ?? []);
  const [files, setFiles] = useState<File[]>([]);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState<'draft' | 'issue' | null>(null);

  const editable = !finding || finding.status === 'draft';

  const responders = useMemo(
    () =>
      (options.data?.responders ?? []).map((person) => ({
        value: String(person.id),
        label: person.role ? `${person.name} · ${person.role}` : person.name,
      })),
    [options.data],
  );

  const save = async (issue: boolean) => {
    const next: Partial<Record<Field, string>> = {};
    if (!title.trim()) next.title = 'Enter a short title.';
    if (!area) next.area = 'Choose the audit area.';
    if (!risk) next.risk = 'Choose a risk rating.';
    if (issue) {
      if (condition.trim().length < 20)
        next.condition = 'Describe what was found (at least 20 characters).';
      if (!recommendation.trim()) next.recommendation = 'Enter a recommendation.';
      if (!responsible) next.responsible = 'Choose the responsible manager.';
      if (!due) next.due = 'Set a response date.';
    }
    if (due && due < todayInKampala() && (!finding || finding.response_due !== due))
      next.due = 'The response date cannot be in the past.';
    setErrors(next);
    if (Object.keys(next).length || !risk) return;
    setSaving(issue ? 'issue' : 'draft');
    setSubmitError('');
    try {
      const saved = await auditorApi.saveFinding(
        {
          title: title.trim(),
          area,
          requirement,
          risk,
          condition: condition.trim(),
          cause: cause.trim(),
          effect: effect.trim(),
          recommendation: recommendation.trim(),
          responsible_id: responsible ? Number(responsible) : null,
          response_due: due,
          records: records.map(({ type, id }) => ({ type, id })),
          exception_ids: exceptions.map((item) => item.id),
          kept_evidence_ids: evidence.map((item) => item.id),
          files,
          issue,
        },
        finding?.id,
      );
      onSaved(
        issue
          ? `${saved?.reference ?? 'Finding'} issued to management`
          : `${saved?.reference ?? 'Finding'} saved as a draft`,
      );
    } catch (reason) {
      setSubmitError(auditUnavailableMessage(reason, 'saving findings'));
    } finally {
      setSaving(null);
    }
  };

  const status = finding ? finding.status_label : 'Draft';
  return (
    <AuditorFrame
      title={finding ? `${finding.reference} · ${finding.title}` : 'Record finding'}
      back={{ label: 'Findings', onClick: onCancel }}
      actions={
        <Badge tone={finding && finding.status !== 'draft' ? 'info' : 'neutral'}>{status}</Badge>
      }
    >
      {options.error && <AuditNotice>{options.error}</AuditNotice>}
      {!editable && (
        <AuditNotice tone="info">
          This finding has been issued to management, so it can no longer be edited.
        </AuditNotice>
      )}
      <fieldset disabled={!editable || saving !== null} className="m-0 min-w-0 border-0 p-0">
        <div className="auditor-grid auditor-grid--side">
          <div className="auditor-stack">
            <DashboardPanel title="Finding">
              <div className="auditor-form-grid">
                <FormField label="Title" required error={errors.title} className="is-full">
                  <Input
                    value={title}
                    maxLength={200}
                    onChange={(event) => setTitle(event.target.value)}
                  />
                </FormField>
                <FormField label="Audit area" required error={errors.area}>
                  <Select
                    value={area}
                    onChange={(event) => setArea(event.target.value)}
                    placeholder="Choose an area"
                    options={options.data?.finding_areas ?? []}
                  />
                </FormField>
                <FormField
                  label="Requirement"
                  hint="The rule or policy that should have been followed"
                >
                  <Input
                    value={requirement}
                    maxLength={200}
                    onChange={(event) => setRequirement(event.target.value)}
                  />
                </FormField>
                <RadioGroup
                  className="is-full"
                  legend="Risk rating"
                  required
                  orientation="horizontal"
                  error={errors.risk}
                  value={risk || null}
                  onValueChange={(value) => setRisk(value as Severity)}
                  options={[
                    { value: 'low', label: 'Low' },
                    { value: 'medium', label: 'Medium' },
                    { value: 'high', label: 'High' },
                  ]}
                />
              </div>
            </DashboardPanel>
            <DashboardPanel title="Observation">
              <div className="auditor-form-grid">
                <FormField
                  label="Condition – what was found"
                  required
                  error={errors.condition}
                  className="is-full"
                >
                  <Textarea
                    rows={3}
                    maxLength={4000}
                    value={condition}
                    onChange={(event) => setCondition(event.target.value)}
                  />
                </FormField>
                <FormField label="Cause">
                  <Textarea
                    rows={3}
                    maxLength={2000}
                    value={cause}
                    onChange={(event) => setCause(event.target.value)}
                  />
                </FormField>
                <FormField label="Effect / risk">
                  <Textarea
                    rows={3}
                    maxLength={2000}
                    value={effect}
                    onChange={(event) => setEffect(event.target.value)}
                  />
                </FormField>
                <FormField
                  label="Recommendation"
                  required
                  error={errors.recommendation}
                  className="is-full"
                >
                  <Textarea
                    rows={3}
                    maxLength={2000}
                    value={recommendation}
                    onChange={(event) => setRecommendation(event.target.value)}
                  />
                </FormField>
              </div>
            </DashboardPanel>
            {finding?.management_response && (
              <DashboardPanel title="Management response">
                <p className="m-0 whitespace-pre-line">{finding.management_response}</p>
              </DashboardPanel>
            )}
          </div>

          <div className="auditor-stack">
            <LinkedRecordsEditor
              records={records}
              exceptions={exceptions}
              editable={editable}
              onRecordsChange={setRecords}
              onExceptionsChange={setExceptions}
            />
            <EvidenceEditor
              evidence={evidence}
              files={files}
              editable={editable}
              onEvidenceChange={setEvidence}
              onFilesChange={setFiles}
            />

            <DashboardPanel title="Management response">
              <div className="flex flex-col gap-4">
                <FormField label="Responsible manager" required error={errors.responsible}>
                  <Select
                    value={responsible}
                    onChange={(event) => setResponsible(event.target.value)}
                    placeholder="Choose a manager"
                    options={responders}
                  />
                </FormField>
                <FormField label="Response due" required error={errors.due}>
                  <DatePicker
                    value={due}
                    min={todayInKampala()}
                    onChange={(event) => setDue(event.target.value)}
                  />
                </FormField>
              </div>
            </DashboardPanel>
          </div>
        </div>
      </fieldset>
      {submitError && <AuditNotice tone="danger">{submitError}</AuditNotice>}
      <div className="auditor-form-actions">
        <Button variant="outline" onClick={onCancel}>
          {editable ? 'Cancel' : 'Back to findings'}
        </Button>
        {editable && (
          <div>
            <Button
              variant="outline"
              loading={saving === 'draft'}
              disabled={saving !== null}
              onClick={() => void save(false)}
            >
              Save draft
            </Button>
            <Button
              iconStart={<LuSend aria-hidden="true" />}
              loading={saving === 'issue'}
              disabled={saving !== null}
              onClick={() => void save(true)}
            >
              Issue finding
            </Button>
          </div>
        )}
      </div>
    </AuditorFrame>
  );
}
