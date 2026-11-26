import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { supplierPortalApi } from '../api/supplierPortal.ts';
import { SupplierMyQuotationsPage } from './SupplierMyQuotationsPage.tsx';

vi.mock('../api/supplierPortal.ts', () => ({
  supplierPortalApi: { quotations: vi.fn(), quotation: vi.fn() },
}));

it('displays quotations after the initial request completes', async () => {
  vi.mocked(supplierPortalApi.quotations).mockResolvedValueOnce([{
    id: 1, reference: 'QUO-123', solicitation_title: 'School supplies',
    submitted_at: '2026-11-20', amount: '1200', status: 'SUBMITTED',
  } as Awaited<ReturnType<typeof supplierPortalApi.quotations>>[number]]);
  render(<SupplierMyQuotationsPage />);
  expect(await screen.findByText('QUO-123')).toBeInTheDocument();
  expect(screen.getByText('School supplies')).toBeInTheDocument();
});
