import { useEffect, useState } from 'react';
import {
  LuDownload,
  LuExternalLink,
  LuFileImage,
  LuFileSpreadsheet,
  LuFileText,
  LuTrash2,
} from 'react-icons/lu';
import { ModalShell } from '../../design-system/ui/Dialog/ModalShell.tsx';
import './attachmentPreview.css';

/**
 * Supporting-document previews: a card per file with a thumbnail, and a larger view in a dialog.
 *
 * Only what the browser can show by itself is previewed: images, and PDFs through the browser's
 * own PDF viewer. Word, Excel and other files get an icon. Where the browser cannot show a PDF
 * inline (some phones), the <object> fallback shows the icon and the dialog offers "Open".
 */

export interface PreviewFile {
  /** Stable key for the list. */
  key: string;
  name: string;
  /** Size in bytes, when known. */
  size?: number;
  /** MIME type, when known. The file extension is used otherwise. */
  type?: string;
  /** Address the browser can load (an object URL for local files). Without it only the icon shows. */
  url?: string | null;
  /** Shows a download button when the list has `onDownload`. */
  downloadable?: boolean;
  /** The preview is still being fetched. */
  loading?: boolean;
}

export type PreviewKind = 'image' | 'pdf' | 'spreadsheet' | 'document';

const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg']);

export function previewKind(name: string, type = ''): PreviewKind {
  const extension = name.split('.').at(-1)?.toLowerCase() ?? '';
  if (type.startsWith('image/') || IMAGE_EXTENSIONS.has(extension)) return 'image';
  if (type === 'application/pdf' || extension === 'pdf') return 'pdf';
  if (['xls', 'xlsx', 'csv'].includes(extension)) return 'spreadsheet';
  return 'document';
}

export function formatFileSize(bytes?: number) {
  if (bytes === undefined || !Number.isFinite(bytes)) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Object URLs for local files, released again when the files change or the component unmounts. */
export function useLocalFilePreviews(files: File[]): PreviewFile[] {
  const [previews, setPreviews] = useState<PreviewFile[]>([]);
  useEffect(() => {
    const next = files.map((file, index) => ({
      key: `${file.name}-${file.lastModified}-${index}`,
      name: file.name,
      size: file.size,
      type: file.type,
      url: URL.createObjectURL(file),
    }));
    setPreviews(next);
    return () => next.forEach((preview) => URL.revokeObjectURL(preview.url));
  }, [files]);
  return previews;
}

function KindIcon({ kind, size = 28 }: { kind: PreviewKind; size?: number }) {
  const Icon = kind === 'image' ? LuFileImage : kind === 'spreadsheet' ? LuFileSpreadsheet : LuFileText;
  return <Icon size={size} aria-hidden="true" />;
}

function kindLabel(kind: PreviewKind, name: string) {
  if (kind === 'image') return 'Image';
  if (kind === 'pdf') return 'PDF';
  return (name.split('.').at(-1) ?? 'File').toUpperCase();
}

function Thumbnail({ file, kind }: { file: PreviewFile; kind: PreviewKind }) {
  if (file.loading) {
    return (
      <span className="attachment-preview-thumb-icon">
        <KindIcon kind={kind} />
        <small>Loading preview…</small>
      </span>
    );
  }
  if (file.url && kind === 'image') {
    return <img className="attachment-preview-thumb-image" src={file.url} alt="" loading="lazy" />;
  }
  if (file.url && kind === 'pdf') {
    return (
      <object
        className="attachment-preview-thumb-pdf"
        data={`${file.url}#toolbar=0&navpanes=0&scrollbar=0&view=FitH`}
        type="application/pdf"
        aria-hidden="true"
        tabIndex={-1}
      >
        <span className="attachment-preview-thumb-icon"><KindIcon kind={kind} /></span>
      </object>
    );
  }
  return (
    <span className="attachment-preview-thumb-icon">
      <KindIcon kind={kind} />
      <small>No preview</small>
    </span>
  );
}

interface AttachmentPreviewListProps {
  files: PreviewFile[];
  /** Shows a remove button on each card. */
  onRemove?: (index: number) => void;
  /** Shows a download button on cards marked `downloadable`. */
  onDownload?: (index: number) => void;
  className?: string;
  /** Compact file rows share the same preview dialog and download handling. */
  layout?: 'cards' | 'list';
}

export function AttachmentPreviewList({ files, onRemove, onDownload, className, layout = 'cards' }: AttachmentPreviewListProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const opened = openIndex === null ? null : files[openIndex];
  const openedKind = opened ? previewKind(opened.name, opened.type) : null;
  if (!files.length) return null;

  return (
    <>
      <ul className={`attachment-preview-grid ${layout === 'list' ? 'attachment-preview-list' : ''} ${className ?? ''}`} aria-label="Supporting documents">
        {files.map((file, index) => {
          const kind = previewKind(file.name, file.type);
          const viewable = Boolean(file.url) && (kind === 'image' || kind === 'pdf');
          const details = [kindLabel(kind, file.name), formatFileSize(file.size)].filter(Boolean).join(' · ');
          return (
            <li key={file.key} className="attachment-preview-card">
              {layout === 'list' ? <span className="attachment-preview-list-icon"><KindIcon kind={kind} size={22} /></span> : viewable ? (
                <button
                  type="button"
                  className="attachment-preview-thumb"
                  onClick={() => setOpenIndex(index)}
                  aria-label={`Preview ${file.name}`}
                >
                  <Thumbnail file={file} kind={kind} />
                </button>
              ) : (
                <div className="attachment-preview-thumb">
                  <Thumbnail file={file} kind={kind} />
                </div>
              )}
              <div className="attachment-preview-meta">
                <div className="min-w-0">
                  {layout === 'list' && viewable ? <button type="button" className="attachment-preview-name attachment-preview-list-open" title={file.name} onClick={() => setOpenIndex(index)} aria-label={`Preview ${file.name}`}>{file.name}</button> : <p className="attachment-preview-name" title={file.name}>{file.name}</p>}
                  {details && <p className="attachment-preview-details">{details}</p>}
                </div>
                {onDownload && file.downloadable && (
                  <button
                    type="button"
                    className="attachment-preview-download"
                    onClick={() => onDownload(index)}
                    aria-label={`Download ${file.name}`}
                  >
                    <LuDownload size={15} aria-hidden="true" />
                  </button>
                )}
                {onRemove && (
                  <button
                    type="button"
                    className="attachment-preview-remove"
                    onClick={() => {
                      setOpenIndex(null);
                      onRemove(index);
                    }}
                    aria-label={`Remove ${file.name}`}
                  >
                    <LuTrash2 size={15} aria-hidden="true" />
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <ModalShell
        open={Boolean(opened)}
        onClose={() => setOpenIndex(null)}
        title={opened?.name ?? ''}
        description={opened ? [kindLabel(openedKind!, opened.name), formatFileSize(opened.size)].filter(Boolean).join(' · ') : undefined}
        closeLabel="Close preview"
        frameClassName="attachment-preview-dialog m-auto w-(--modal-width) rounded-card"
        footer={opened?.url ? (
          <a className="attachment-preview-open" href={opened.url} target="_blank" rel="noreferrer">
            <LuExternalLink size={15} aria-hidden="true" />Open in new tab
          </a>
        ) : undefined}
      >
        {opened?.url && openedKind === 'image' && (
          <img className="attachment-preview-full-image" src={opened.url} alt={opened.name} />
        )}
        {opened?.url && openedKind === 'pdf' && (
          <object className="attachment-preview-full-pdf" data={opened.url} type="application/pdf" aria-label={opened.name}>
            <p className="attachment-preview-fallback">
              This browser can't show the PDF here. Use “Open in new tab” to view it.
            </p>
          </object>
        )}
      </ModalShell>
    </>
  );
}
