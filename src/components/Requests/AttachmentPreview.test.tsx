import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AttachmentPreviewList } from './AttachmentPreview.tsx';
import { formatFileSize, previewKind, type PreviewFile } from './attachmentPreviews.ts';

const files: PreviewFile[] = [
  { key: 'a', name: 'quotation.PNG', size: 4096, url: 'blob:quotation-image' },
  { key: 'b', name: 'quotation.pdf', size: 2 * 1024 * 1024, url: 'blob:quotation-pdf' },
  { key: 'c', name: 'specification.docx', size: 900, url: 'blob:specification' },
];

describe('previewKind', () => {
  it('previews images and PDFs and gives other files an icon', () => {
    expect(previewKind('photo.JPG')).toBe('image');
    expect(previewKind('scan', 'image/webp')).toBe('image');
    expect(previewKind('quote.pdf')).toBe('pdf');
    expect(previewKind('budget.xlsx')).toBe('spreadsheet');
    expect(previewKind('spec.docx')).toBe('document');
  });

  it('formats sizes', () => {
    expect(formatFileSize(900)).toBe('900 B');
    expect(formatFileSize(4096)).toBe('4 KB');
    expect(formatFileSize(2 * 1024 * 1024)).toBe('2.0 MB');
    expect(formatFileSize(undefined)).toBe('');
  });
});

describe('AttachmentPreviewList', () => {
  it('keeps preview, close and download usable in compact file rows', async () => {
    const download = vi.fn();
    render(
      <AttachmentPreviewList
        layout="list"
        files={[{ ...files[0], downloadable: true }]}
        onDownload={download}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Download quotation.PNG' }));
    expect(download).toHaveBeenCalledWith(0);
    await userEvent.click(screen.getByRole('button', { name: 'Preview quotation.PNG' }));
    expect(screen.getByRole('dialog')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Close preview' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  it('shows a card per file, with preview buttons only for images and PDFs', () => {
    render(<AttachmentPreviewList files={files} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Preview quotation.PNG' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Preview quotation.pdf' })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Preview specification.docx' }),
    ).not.toBeInTheDocument();
    expect(screen.getByText('No preview')).toBeInTheDocument();
    expect(screen.getByText('PDF · 2.0 MB')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Remove/ })).not.toBeInTheDocument();
  });

  it('removes a file', async () => {
    const onRemove = vi.fn();
    render(<AttachmentPreviewList files={files} onRemove={onRemove} />);
    await userEvent.click(screen.getByRole('button', { name: 'Remove quotation.pdf' }));
    expect(onRemove).toHaveBeenCalledWith(1);
  });

  it('opens the larger preview with a link to open the file', async () => {
    render(<AttachmentPreviewList files={files} />);
    await userEvent.click(screen.getByRole('button', { name: 'Preview quotation.PNG' }));
    expect(screen.getByRole('img', { name: 'quotation.PNG' })).toHaveAttribute(
      'src',
      'blob:quotation-image',
    );
    expect(screen.getByRole('link', { name: 'Open in new tab' })).toHaveAttribute(
      'href',
      'blob:quotation-image',
    );
  });
});
