import { useEffect, useState } from 'react';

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

const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg']);

export type PreviewKind = 'image' | 'pdf' | 'spreadsheet' | 'document';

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
    // Object URLs are browser resources: allocate them and publish their matching previews together in this effect.
    // eslint-disable-next-line react/set-state-in-effect
    setPreviews(next);
    return () => next.forEach((preview) => URL.revokeObjectURL(preview.url));
  }, [files]);
  return previews;
}
