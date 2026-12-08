import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SupplierFilePreview } from './SupplierFilePreview.tsx';
import { supplierFileFormat } from './supplierFileFormat.ts';

describe('supplier document previews', () => {
  it('detects file formats from names and MIME types', () => {
    expect(supplierFileFormat('proof.pdf')).toBe('pdf');
    expect(supplierFileFormat('ledger.xlsx')).toBe('excel');
    expect(supplierFileFormat('ledger', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')).toBe('excel');
    expect(supplierFileFormat('policy.docx')).toBe('word');
    expect(supplierFileFormat('logo', 'image/png')).toBe('image');
    expect(supplierFileFormat('records.csv')).toBe('excel');
    expect(supplierFileFormat('slides.pptx')).toBe('powerpoint');
    expect(supplierFileFormat('archive.zip')).toBe('archive');
  });

  it('shows actual CSV worksheet values in a spreadsheet table', async () => {
    const file = new Blob(['Supplier,Amount\nGreenHill,1250\n"East, Campus",870'], { type: 'text/csv' });
    render(<SupplierFilePreview file={file} url="blob:local-csv" name="suppliers.csv" zoom={100} onZoom={vi.fn()} page={1} onPage={vi.fn()} />);
    expect(await screen.findByText('GreenHill')).toBeInTheDocument();
    expect(screen.getByText('1250')).toBeInTheDocument();
    expect(screen.getByText('East, Campus')).toBeInTheDocument();
    const download = screen.getByRole('link', { name: 'Download original' });
    expect(download).toHaveAttribute('href', 'blob:local-csv');
    expect(download).toHaveAttribute('download', 'suppliers.csv');
  });

  it('uses the browser PDF viewer with the actual selected file URL', () => {
    const file = new Blob(['%PDF-1.4 /Type /Page'], { type: 'application/pdf' });
    render(<SupplierFilePreview file={file} url="blob:local-pdf" name="certificate.pdf" zoom={110} onZoom={vi.fn()} page={1} onPage={vi.fn()} />);
    expect(screen.getByTitle('PDF preview: certificate.pdf')).toHaveAttribute('src', 'blob:local-pdf#page=1&zoom=110');
  });
});
