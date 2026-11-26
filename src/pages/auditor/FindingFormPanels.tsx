import { useState } from 'react';
import { LuFileText, LuFlag, LuPaperclip, LuPlus, LuUpload, LuX } from 'react-icons/lu';
import { auditorApi, type AuditRecordRef } from '../../api/audit/auditor.ts';
import { Button, DashboardPanel, SearchInput } from '../../design-system/index.ts';
import { useAuditResource } from './auditorHelpers.ts';

const MAX_FILE = 10 * 1024 * 1024;

type ExceptionLink = { id: number; reference: string };

/** The records and exceptions a finding refers to, with a search to link more records. */
export function LinkedRecordsEditor({
  records,
  exceptions,
  editable,
  onRecordsChange,
  onExceptionsChange,
}: {
  records: AuditRecordRef[];
  exceptions: ExceptionLink[];
  editable: boolean;
  onRecordsChange: (records: AuditRecordRef[]) => void;
  onExceptionsChange: (exceptions: ExceptionLink[]) => void;
}) {
  const [search, setSearch] = useState('');
  const [linking, setLinking] = useState(false);
  const matches = useAuditResource(
    (signal) =>
      linking && search.trim()
        ? auditorApi
            .records({ search: search.trim(), page: 1, page_size: 6 }, signal)
            .then((page) => page.results)
        : Promise.resolve([]),
    [linking, search.trim()],
    'procurement records',
  );
  const available = (matches.data ?? []).filter(
    (match) => !records.some((record) => record.type === match.type && record.id === match.id),
  );

  return (
    <DashboardPanel title="Linked records">
      <div className="auditor-chips">
        {records.map((record) => (
          <span key={`${record.type}-${record.id}`} className="auditor-chip">
            <LuFileText aria-hidden="true" />
            {record.reference}
            {editable && (
              <button
                type="button"
                aria-label={`Remove ${record.reference}`}
                onClick={() => onRecordsChange(records.filter((item) => item !== record))}
              >
                <LuX aria-hidden="true" />
              </button>
            )}
          </span>
        ))}
        {exceptions.map((item) => (
          <span key={item.id} className="auditor-chip">
            <LuFlag aria-hidden="true" />
            {item.reference}
            {editable && (
              <button
                type="button"
                aria-label={`Remove ${item.reference}`}
                onClick={() => onExceptionsChange(exceptions.filter((entry) => entry !== item))}
              >
                <LuX aria-hidden="true" />
              </button>
            )}
          </span>
        ))}
        {!records.length && !exceptions.length && (
          <span className="text-sm text-muted">No records linked yet.</span>
        )}
      </div>
      {editable &&
        (linking ? (
          <div className="mt-3">
            <SearchInput
              value={search}
              onValueChange={setSearch}
              placeholder="Search records…"
              aria-label="Search records to link"
              autoFocus
            />
            <div className="auditor-list mt-2">
              {available.map((match) => (
                <button
                  key={`${match.type}-${match.id}`}
                  type="button"
                  className="auditor-list-row"
                  onClick={() => {
                    onRecordsChange([...records, match]);
                    setSearch('');
                    setLinking(false);
                  }}
                >
                  <span>
                    <strong>{match.reference}</strong>
                    <small>{match.title}</small>
                  </span>
                </button>
              ))}
              {matches.error && <p className="auditor-empty">{matches.error}</p>}
            </div>
          </div>
        ) : (
          <Button
            className="mt-3"
            size="sm"
            variant="outline"
            iconStart={<LuPlus aria-hidden="true" />}
            onClick={() => setLinking(true)}
          >
            Link record
          </Button>
        ))}
    </DashboardPanel>
  );
}

/** Evidence already saved with the finding plus new uploads (10 MB each at most). */
export function EvidenceEditor({
  evidence,
  files,
  editable,
  onEvidenceChange,
  onFilesChange,
}: {
  evidence: { id: number; name: string; size: number | null }[];
  files: File[];
  editable: boolean;
  onEvidenceChange: (evidence: { id: number; name: string; size: number | null }[]) => void;
  onFilesChange: (files: File[]) => void;
}) {
  const [fileError, setFileError] = useState('');
  const items = [
    ...evidence.map((item) => ({
      key: `kept-${item.id}`,
      name: item.name,
      remove: () => onEvidenceChange(evidence.filter((entry) => entry !== item)),
    })),
    ...files.map((file) => ({
      key: `new-${file.name}`,
      name: file.name,
      remove: () => onFilesChange(files.filter((entry) => entry !== file)),
    })),
  ];

  return (
    <DashboardPanel title="Evidence">
      {items.map((item) => (
        <div key={item.key} className="auditor-doc">
          <span className="auditor-icon">
            <LuPaperclip aria-hidden="true" />
          </span>
          <span className="auditor-doc__name">
            <strong>{item.name}</strong>
          </span>
          {editable && (
            <Button
              size="sm"
              variant="outline"
              aria-label={`Remove ${item.name}`}
              onClick={item.remove}
            >
              <LuX aria-hidden="true" />
            </Button>
          )}
        </div>
      ))}
      {editable && (
        <label className="flex cursor-pointer flex-col items-center gap-1 rounded-card border border-dashed border-brand-200 p-4 text-center text-xs text-muted">
          <LuUpload size={20} aria-hidden="true" />
          <span>
            Drop files or <strong className="text-accent">browse</strong>
          </span>
          <span>PDF, images or spreadsheets, up to 10 MB</span>
          <input
            type="file"
            multiple
            className="sr-only"
            accept=".pdf,.png,.jpg,.jpeg,.xlsx,.xls,.csv,.docx"
            onChange={(event) => {
              const chosen = Array.from(event.target.files ?? []);
              const tooLarge = chosen.filter((file) => file.size > MAX_FILE);
              setFileError(
                tooLarge.length
                  ? `${tooLarge.map((file) => file.name).join(', ')} is larger than 10 MB.`
                  : '',
              );
              onFilesChange([...files, ...chosen.filter((file) => file.size <= MAX_FILE)]);
              event.target.value = '';
            }}
          />
        </label>
      )}
      {fileError && <p className="mb-0 mt-2 text-xs text-danger-text">{fileError}</p>}
    </DashboardPanel>
  );
}
