import { useEffect, useState } from 'react';
import { LuDownload, LuEye, LuFile, LuFileText, LuFileWarning } from 'react-icons/lu';
import {
  auditorApi,
  auditUnavailableMessage,
  type AuditDocument,
  type AuditRecordDetail,
} from '../../api/audit/auditor.ts';
import { download } from '../../api/client.ts';
import { Badge, Button, DashboardPanel } from '../../design-system/index.ts';
import { formatDate, formatDateTime } from '../../lib/format/index.ts';

/** Evidence grouped by stage, missing required documents in place, and an in-page preview. */
export function DocumentsTab({ record }: { record: AuditRecordDetail }) {
  const documents = record.documents;
  const firstAvailable =
    documents.find((document) => !document.missing && document.id != null) ?? null;
  const [selected, setSelected] = useState<AuditDocument | null>(firstAvailable);
  const [loaded, setLoaded] = useState<{
    id: number;
    url?: string;
    type?: string;
    error?: string;
  } | null>(null);
  const groups = [...new Set(documents.map((document) => document.stage))];
  const required = documents.filter((document) => document.required).length;
  const attachedRequired = documents.filter(
    (document) => document.required && !document.missing,
  ).length;

  useEffect(() => {
    if (!selected?.id) return undefined;
    const controller = new AbortController();
    const id = selected.id;
    let url = '';
    auditorApi
      .documentFile(id, controller.signal)
      .then((blob) => {
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(blob);
        setLoaded({ id, url, type: blob.type || selected.content_type || '' });
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setLoaded({ id, error: auditUnavailableMessage(reason, 'this document') });
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [selected]);

  const current = loaded && selected && loaded.id === selected.id ? loaded : null;
  const preview = current?.url ? { url: current.url, type: current.type ?? '' } : null;
  const previewError = current?.error ?? '';

  const downloadDocument = (document: AuditDocument) => {
    if (document.id != null)
      void download(`/api/audit/documents/${document.id}/download/`, document.name);
  };

  return (
    <div className="auditor-grid auditor-grid--list-preview">
      <DashboardPanel
        title="Supporting documents"
        description={
          required
            ? `${attachedRequired} of ${required} required attached`
            : `${record.documents_attached} attached`
        }
      >
        {documents.length ? (
          groups.map((group) => (
            <div key={group}>
              <p className="auditor-doc-group">{group}</p>
              {documents
                .filter((document) => document.stage === group)
                .map((document) => (
                  <div
                    key={`${group}-${document.id ?? document.name}`}
                    className={`auditor-doc ${document.missing ? 'auditor-doc--missing' : ''} ${selected === document ? 'auditor-doc--selected' : ''}`}
                  >
                    <span
                      className={`auditor-icon ${document.missing ? 'auditor-icon--danger' : ''}`}
                    >
                      {document.missing ? (
                        <LuFileWarning aria-hidden="true" />
                      ) : document.content_type?.startsWith('image/') ? (
                        <LuFile aria-hidden="true" />
                      ) : (
                        <LuFileText aria-hidden="true" />
                      )}
                    </span>
                    <span className="auditor-doc__name">
                      <strong>{document.name}</strong>
                      <small>
                        {document.missing
                          ? (document.requirement ?? 'Required document not attached')
                          : [document.uploaded_by, formatDate(document.uploaded_at)]
                              .filter(Boolean)
                              .join(' · ')}
                      </small>
                    </span>
                    {document.missing ? (
                      <Badge tone="danger">Missing</Badge>
                    ) : (
                      <span className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          aria-label={`Preview ${document.name}`}
                          onClick={() => setSelected(document)}
                        >
                          <LuEye aria-hidden="true" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          aria-label={`Download ${document.name}`}
                          onClick={() => downloadDocument(document)}
                        >
                          <LuDownload aria-hidden="true" />
                        </Button>
                      </span>
                    )}
                  </div>
                ))}
            </div>
          ))
        ) : (
          <p className="auditor-empty">No documents are attached to this record.</p>
        )}
      </DashboardPanel>
      <DashboardPanel
        title={selected?.name ?? 'Preview'}
        action={
          selected && (
            <Button
              size="sm"
              variant="outline"
              iconStart={<LuDownload aria-hidden="true" />}
              onClick={() => downloadDocument(selected)}
            >
              Download
            </Button>
          )
        }
      >
        <div className="auditor-preview">
          {!selected ? (
            <p className="auditor-empty">Select a document to preview it.</p>
          ) : previewError ? (
            <p className="auditor-empty">{previewError}</p>
          ) : !preview ? (
            <p className="auditor-empty" role="status">
              Loading preview…
            </p>
          ) : preview.type.startsWith('image/') ? (
            <img src={preview.url} alt={selected.name} />
          ) : preview.type === 'application/pdf' ? (
            <iframe src={preview.url} title={selected.name} />
          ) : (
            <p className="auditor-empty">
              This file type cannot be previewed. Download it to open it.
            </p>
          )}
        </div>
        {selected && (
          <dl className="auditor-kv mt-4">
            <dt>Uploaded by</dt>
            <dd>{selected.uploaded_by ?? '—'}</dd>
            <dt>Uploaded</dt>
            <dd>{formatDateTime(selected.uploaded_at)}</dd>
            <dt>Version</dt>
            <dd>{selected.version ?? '—'}</dd>
            <dt>File</dt>
            <dd>
              {[
                selected.content_type,
                selected.size != null
                  ? `${Math.max(1, Math.round(selected.size / 1024))} KB`
                  : null,
              ]
                .filter(Boolean)
                .join(' · ') || '—'}
            </dd>
          </dl>
        )}
      </DashboardPanel>
    </div>
  );
}
