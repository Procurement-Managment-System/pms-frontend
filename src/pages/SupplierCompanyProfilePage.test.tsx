import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { supplierPortalApi, type SupplierProfile } from '../api/supplierPortal.ts';
import { SupplierCompanyProfilePage } from './SupplierCompanyProfilePage.tsx';

it('refuses a profile document larger than the 5 MB upload limit', async () => {
  vi.spyOn(supplierPortalApi, 'profile').mockResolvedValue({ id: 1, name: 'Supplier', status: 'ACTIVE' } as SupplierProfile);
  const upload = vi.spyOn(supplierPortalApi, 'uploadDocument').mockResolvedValue({} as never);
  const { container } = render(<SupplierCompanyProfilePage />);
  await screen.findByRole('button', { name: /upload document/i });

  const input = container.querySelector<HTMLInputElement>('input[type="file"]');
  expect(input).not.toBeNull();
  const large = new File(['x'], 'large.pdf', { type: 'application/pdf' });
  Object.defineProperty(large, 'size', { value: 5 * 1024 * 1024 + 1 });
  fireEvent.change(input!, { target: { files: [large] } });

  expect(await screen.findByRole('alert')).toHaveTextContent('Choose a document smaller than 5 MB.');
  expect(upload).not.toHaveBeenCalled();
});
