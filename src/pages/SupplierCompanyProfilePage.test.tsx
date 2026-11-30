import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { supplierPortalApi, type SupplierProfile } from '../api/supplierPortal.ts';
import { SupplierCompanyProfilePage } from './SupplierCompanyProfilePage.tsx';

it('refuses a profile document larger than the 5 MB upload limit', async () => {
  vi.spyOn(supplierPortalApi, 'profile').mockResolvedValue({ id: 1, name: 'Supplier', status: 'ACTIVE' } as SupplierProfile);
  const upload = vi.spyOn(supplierPortalApi, 'uploadDocument').mockResolvedValue({} as never);
  const { container } = render(<SupplierCompanyProfilePage />);
  fireEvent.click(await screen.findByRole('button', { name: /upload document/i }));

  const input = container.querySelector<HTMLInputElement>('input[type="file"]');
  expect(input).not.toBeNull();
  const large = new File(['x'], 'large.pdf', { type: 'application/pdf' });
  Object.defineProperty(large, 'size', { value: 5 * 1024 * 1024 + 1 });
  fireEvent.change(input!, { target: { files: [large] } });

  expect(await screen.findByRole('alert')).toHaveTextContent('Choose a document smaller than 5 MB.');
  expect(upload).not.toHaveBeenCalled();
});

it('uploads a profile document with the document type the supplier chose', async () => {
  vi.spyOn(supplierPortalApi, 'profile').mockResolvedValue({ id: 1, name: 'Supplier', status: 'PENDING' } as SupplierProfile);
  const upload = vi.spyOn(supplierPortalApi, 'uploadDocument').mockResolvedValue({} as never);
  const { container } = render(<SupplierCompanyProfilePage />);
  fireEvent.click(await screen.findByRole('button', { name: /upload document/i }));

  const dialog = screen.getByRole('dialog', { name: 'Upload a document' });
  const file = new File(['x'], 'tax-clearance.pdf', { type: 'application/pdf' });
  fireEvent.change(container.querySelector<HTMLInputElement>('input[type="file"]')!, { target: { files: [file] } });
  fireEvent.submit(dialog);
  expect(await screen.findByRole('alert')).toHaveTextContent('Choose the document type.');
  expect(upload).not.toHaveBeenCalled();

  fireEvent.change(screen.getByRole('combobox', { name: /document type/i }), { target: { value: 'TAX_CLEARANCE' } });
  fireEvent.submit(dialog);
  await waitFor(() => expect(upload).toHaveBeenCalledTimes(1));
  const sent = upload.mock.calls[0][0] as FormData;
  expect(sent.get('document_type')).toBe('TAX_CLEARANCE');
  expect(sent.get('file')).toBe(file);
  expect(await screen.findByText('tax-clearance.pdf uploaded and sent for review.')).toBeInTheDocument();
});
