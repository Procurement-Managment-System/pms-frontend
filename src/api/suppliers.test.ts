import { expect, it, vi } from 'vitest';
import { download, request } from './client.ts';
import { listRecords } from '../hooks/useApiCollection.ts';
import { suppliersApi } from './suppliers.ts';

vi.mock('./client.ts', () => ({ download: vi.fn(), request: vi.fn() }));
vi.mock('../hooks/useApiCollection.ts', () => ({ listRecords: vi.fn() }));

it('lists pending suppliers and sends the staff decision and account-link payloads', async () => {
  await suppliersApi.list(true);
  await suppliersApi.approve(4);
  await suppliersApi.reject(4, 'Registration could not be verified.');
  await suppliersApi.linkAccount(4, 8, true);
  expect(listRecords).toHaveBeenCalledWith('/api/suppliers/?status=PENDING&page_size=100', undefined);
  expect(request).toHaveBeenCalledWith('/api/suppliers/4/approve/', { method: 'POST' });
  expect(request).toHaveBeenCalledWith('/api/suppliers/4/reject/', { method: 'POST', body: JSON.stringify({ reason: 'Registration could not be verified.' }) });
  expect(request).toHaveBeenCalledWith('/api/suppliers/4/accounts/', { method: 'POST', body: JSON.stringify({ user_id: 8, is_primary: true }) });
});

it('uses supplier-scoped document review and authorised downloads', async () => {
  await suppliersApi.documents(4);
  await suppliersApi.reviewDocument(4, 6, 'reject', 'The registration has expired.');
  await suppliersApi.downloadDocument(4, { id: 6, original_name: 'registration.pdf', document_type: 'OTHER', effective_status: 'PENDING' });
  expect(listRecords).toHaveBeenCalledWith('/api/suppliers/4/documents/', undefined);
  expect(request).toHaveBeenCalledWith('/api/suppliers/4/documents/6/review/', {
    method: 'PATCH', body: JSON.stringify({ action: 'reject', comment: 'The registration has expired.' }),
  });
  expect(download).toHaveBeenCalledWith('/api/suppliers/4/documents/6/download/', 'registration.pdf');
});
