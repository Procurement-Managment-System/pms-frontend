import { useEffect, useMemo, useState } from 'react';
import { LuFlag, LuPaperclip, LuUpload, LuX } from 'react-icons/lu';
import {
  auditorApi,
  auditUnavailableMessage,
  recordTypeLabel,
  type AuditFormOptions,
  type AuditRecordRef,
  type Severity,
} from '../../api/audit/auditor.ts';
import {
  Button,
  DatePicker,
  Dialog,
  FormField,
  RadioGroup,
  SearchInput,
  Select,
  Textarea,
} from '../../design-system/index.ts';
import { todayInKampala } from '../../lib/format/index.ts';
import { AuditNotice } from './auditorShared.tsx';

const SEVERITIES: { value: Severity; label: string; description: string }[] = [
  { value: 'low', label: 'Low', description: 'Minor control gap' },
  { value: 'medium', label: 'Medium', description: 'Needs a response' },
  { value: 'high', label: 'High', description: 'Possible loss or fraud' },
];

type Errors = Partial<Record<'record' | 'type' | 'responder' | 'description' | 'due', string>>;

/**
 * Flags a transaction for investigation. Creates an audit exception only; the procurement
 * record itself is never changed.
 */
export function FlagExceptionDialog({
  open,
  record: initialRecord,
  initialSearch = '',
  onClose,
  onFlagged,
}: {
  open: boolean;
  record: AuditRecordRef | null;
  initialSearch?: string;
  onClose: () => void;
  onFlagged: (reference: string) => void;
}) {
  const [record, setRecord] = useState<AuditRecordRef | null>(initialRecord);
  const [search, setSearch] = useState(initialSearch);
  const [matches, setMatches] = useState<AuditRecordRef[]>([]);
  const [options, setOptions] = useState<AuditFormOptions | null>(null);
  const [optionsError, setOptionsError] = useState('');
  const [type, setType] = useState('');
  const [severity, setSeverity] = useState<Severity>('medium');
  const [responder, setResponder] = useState('');
  const [description, setDescription] = useState('');
  const [due, setDue] = useState('');
  const [documents, setDocuments] = useState<{
    key: string;
    items: { id: number; name: string }[];
  }>({ key: '', items: [] });
  const [evidence, setEvidence] = useState<number[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);
  /** Updates a field and drops its error, so a corrected field stops showing as invalid. */
  const fix = (field: keyof Errors) => setErrors((current) => ({ ...current, [field]: undefined }));

  useEffect(() => {
    if (!open) return undefined;
    const controller = new AbortController();
    auditorApi
      .formOptions(controller.signal)
      .then((value) => !controller.signal.aborted && setOptions(value))
      .catch(
        (reason: unknown) =>
          !controller.signal.aborted &&
          setOptionsError(auditUnavailableMessage(reason, 'exception options')),
      );
    return () => controller.abort();
  }, [open]);

  // Search for a record when none was chosen before opening.
  useEffect(() => {
    if (!open || record || !search.trim()) return undefined;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      auditorApi
        .records({ search: search.trim(), page: 1, page_size: 6 }, controller.signal)
        .then((page) => !controller.signal.aborted && setMatches(page.results))
        .catch(() => !controller.signal.aborted && setMatches([]));
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, record, search]);

  // The chosen record's documents can be attached as evidence.
  useEffect(() => {
    if (!open || !record) return undefined;
    const key = `${record.type}-${record.id}`;
    const controller = new AbortController();
    auditorApi
      .record(record.type, record.id, controller.signal)
      .then((detail) => {
        if (controller.signal.aborted) return;
        setDocuments({
          key,
          items: detail.documents
            .filter((document) => !document.missing && document.id != null)
            .map((document) => ({ id: document.id as number, name: document.name })),
        });
      })
      .catch(() => !controller.signal.aborted && setDocuments({ key, items: [] }));
    return () => controller.abort();
  }, [open, record]);
  const recordDocuments =
    record && documents.key === `${record.type}-${record.id}` ? documents.items : [];
  const visibleMatches = !record && search.trim() ? matches : [];

  const responders = useMemo(
    () =>
      (options?.responders ?? []).map((person) => ({
        value: String(person.id),
        label: person.role ? `${person.name} · ${person.role}` : person.name,
      })),
    [options],
  );

  const submit = async () => {
    const next: Errors = {};
    if (!record) next.record = 'Choose the procurement record.';
    if (!type) next.type = 'Choose the exception type.';
    if (!responder) next.responder = 'Choose who should respond.';
    if (description.trim().length < 20)
      next.description = 'Describe what you found (at least 20 characters).';
    if (!due) next.due = 'Set a response date.';
    else if (due < todayInKampala()) next.due = 'The response date cannot be in the past.';
    setErrors(next);
    if (Object.keys(next).length || !record) return;
    setSaving(true);
    setSubmitError('');
    try {
      const created = await auditorApi.flagException({
        record_type: record.type,
        record_id: record.id,
        type,
        severity,
        description: description.trim(),
        responder_id: Number(responder),
        response_due: due,
        evidence_document_ids: evidence,
        files,
      });
      onFlagged(created?.reference ?? 'Exception');
    } catch (reason) {
      setSubmitError(auditUnavailableMessage(reason, 'flagging exceptions'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      className="auditor-dialog"
      title="Flag exception"
      description="The procurement record is not changed. The exception is sent for a response."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            iconStart={<LuFlag aria-hidden="true" />}
            loading={saving}
            onClick={() => void submit()}
          >
            Flag exception
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {optionsError && <AuditNotice>{optionsError}</AuditNotice>}
        <FormField label="Procurement record" required error={errors.record}>
          {record ? (
            <div className="flex items-center justify-between gap-3 rounded-control border border-line px-3 py-2">
              <span>
                <strong>{record.reference}</strong> · {record.title}
                <span className="auditor-sub">{recordTypeLabel(record.type)}</span>
              </span>
              <Button size="sm" variant="ghost" onClick={() => setRecord(null)}>
                Change
              </Button>
            </div>
          ) : (
            <SearchInput
              value={search}
              onValueChange={setSearch}
              placeholder="Search by reference or item…"
            />
          )}
        </FormField>
        {visibleMatches.length > 0 && (
          <div
            className="auditor-list -mt-2 rounded-card border border-line px-3"
            role="listbox"
            aria-label="Matching records"
          >
            {visibleMatches.map((match) => (
              <button
                key={`${match.type}-${match.id}`}
                type="button"
                role="option"
                aria-selected="false"
                className="auditor-list-row"
                onClick={() => {
                  setRecord(match);
                  fix('record');
                }}
              >
                <span>
                  <strong>{match.reference}</strong>
                  <small>
                    {match.title} · {recordTypeLabel(match.type)}
                  </small>
                </span>
              </button>
            ))}
          </div>
        )}
        <div className="auditor-form-grid">
          <FormField label="Exception type" required error={errors.type}>
            <Select
              value={type}
              onChange={(event) => {
                setType(event.target.value);
                fix('type');
              }}
              placeholder="Choose a type"
              options={options?.exception_types ?? []}
            />
          </FormField>
          <FormField label="Response requested from" required error={errors.responder}>
            <Select
              value={responder}
              onChange={(event) => {
                setResponder(event.target.value);
                fix('responder');
              }}
              placeholder="Choose a person"
              options={responders}
            />
          </FormField>
        </div>
        <RadioGroup
          legend="Severity"
          required
          orientation="horizontal"
          value={severity}
          onValueChange={(value) => setSeverity(value as Severity)}
          options={SEVERITIES}
        />
        <FormField label="What did you find?" required error={errors.description}>
          <Textarea
            rows={4}
            maxLength={2000}
            showCount
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              fix('description');
            }}
          />
        </FormField>
        <fieldset className="m-0 border-0 p-0">
          <legend className="mb-2 text-sm font-semibold">Evidence</legend>
          <div className="auditor-chips">
            {recordDocuments.map((document) => {
              const chosen = evidence.includes(document.id);
              return (
                <Button
                  key={document.id}
                  size="sm"
                  variant={chosen ? 'secondary' : 'outline'}
                  aria-pressed={chosen}
                  iconStart={<LuPaperclip aria-hidden="true" />}
                  onClick={() =>
                    setEvidence((current) =>
                      chosen
                        ? current.filter((id) => id !== document.id)
                        : [...current, document.id],
                    )
                  }
                >
                  {document.name}
                </Button>
              );
            })}
            {files.map((file) => (
              <span key={file.name} className="auditor-chip">
                <LuPaperclip aria-hidden="true" />
                {file.name}
                <button
                  type="button"
                  aria-label={`Remove ${file.name}`}
                  onClick={() => setFiles((current) => current.filter((item) => item !== file))}
                >
                  <LuX aria-hidden="true" />
                </button>
              </span>
            ))}
            <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-control border border-line px-3 text-xs font-semibold">
              <LuUpload aria-hidden="true" /> Upload file
              <input
                type="file"
                className="sr-only"
                multiple
                accept=".pdf,.png,.jpg,.jpeg,.xlsx,.xls,.csv,.docx"
                onChange={(event) => {
                  const chosen = Array.from(event.target.files ?? []).filter(
                    (file) => file.size <= 10 * 1024 * 1024,
                  );
                  setFiles((current) => [...current, ...chosen]);
                  event.target.value = '';
                }}
              />
            </label>
          </div>
          <p className="mb-0 mt-1 text-xs text-muted">
            Select documents from the record, or upload files up to 10 MB each.
          </p>
        </fieldset>
        <div className="auditor-form-grid">
          <FormField label="Response due" required error={errors.due}>
            <DatePicker
              value={due}
              min={todayInKampala()}
              onChange={(event) => {
                setDue(event.target.value);
                fix('due');
              }}
            />
          </FormField>
        </div>
        {submitError && <AuditNotice tone="danger">{submitError}</AuditNotice>}
      </div>
    </Dialog>
  );
}
