import { listRecords } from '../hooks/useApiCollection.ts';

export interface ProcurementSupplier {
  id: number;
  name: string;
  email: string;
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
}

export const suppliersApi = {
  listActive(signal?: AbortSignal) {
    return listRecords<ProcurementSupplier>(
      '/api/suppliers/?status=ACTIVE&page_size=100',
      signal,
    );
  },
};
