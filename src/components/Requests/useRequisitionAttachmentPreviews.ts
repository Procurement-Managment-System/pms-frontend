import { useCallback, useEffect, useState } from 'react';
import { download, fetchFile } from '../../api/client.ts';
import type { RequisitionAttachment } from '../../api/requisitions/requisitions.ts';
import { previewKind, type PreviewFile } from './attachmentPreviews.ts';

const PREVIEW_TYPES = { image: '', pdf: 'application/pdf' } as const;

/**
 * Preview cards for a request's uploaded documents. Images and PDFs are fetched with the session
 * from the attachment's `download_url` and shown from a local blob address; other files can be
 * downloaded. Without `download_url` (older backend) the cards show an icon only.
 */
export function useRequisitionAttachmentPreviews(attachments: RequisitionAttachment[] | undefined, withoutAuth = false) {
  const [result, setResult] = useState<{ attachments: typeof attachments; withoutAuth: boolean; urls: Record<number, string | null> }>();
  const blobUrls = result?.attachments === attachments && result?.withoutAuth === withoutAuth ? result.urls : {};

  useEffect(() => {
    const controller = new AbortController();
    const created: string[] = [];
    const updateUrl = (id: number, url: string | null) =>
      setResult((previous) => {
        const urls = previous?.attachments === attachments && previous?.withoutAuth === withoutAuth ? previous.urls : {};
        return { attachments, withoutAuth, urls: { ...urls, [id]: url } };
      });
    for (const attachment of attachments ?? []) {
      const kind = previewKind(attachment.original_name);
      if (!attachment.download_url || (kind !== 'image' && kind !== 'pdf')) continue;
      fetchFile(attachment.download_url, withoutAuth, controller.signal)
        .then((blob) => {
          if (controller.signal.aborted) return;
          // The PDF viewer needs the right type even if the server sends a generic one.
          const typed = kind === 'pdf' && blob.type !== PREVIEW_TYPES.pdf ? new Blob([blob], { type: PREVIEW_TYPES.pdf }) : blob;
          const url = URL.createObjectURL(typed);
          created.push(url);
          updateUrl(attachment.id, url);
        })
        .catch(() => {
          if (!controller.signal.aborted) updateUrl(attachment.id, null);
        });
    }
    return () => {
      controller.abort();
      created.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [attachments, withoutAuth]);

  const previews: PreviewFile[] = (attachments ?? []).map((attachment) => {
    const kind = previewKind(attachment.original_name);
    const fetched = attachment.id in blobUrls;
    return {
      key: String(attachment.id),
      name: attachment.original_name || 'Document',
      url: blobUrls[attachment.id] ?? null,
      downloadable: Boolean(attachment.download_url),
      loading: Boolean(attachment.download_url) && (kind === 'image' || kind === 'pdf') && !fetched,
    };
  });

  const downloadAttachment = useCallback(
    (index: number) => {
      const attachment = attachments?.[index];
      if (attachment?.download_url) void download(attachment.download_url, attachment.original_name, withoutAuth).catch(() => undefined);
    },
    [attachments, withoutAuth],
  );

  return { previews, downloadAttachment };
}
