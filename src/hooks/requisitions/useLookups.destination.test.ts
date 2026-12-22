import { renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useLookups } from './useLookups.ts';
import type { LookupService, RequestDestination } from '../../api/requisitions/LookupService.ts';

function fakeService() {
  return {
    campuses: vi.fn().mockResolvedValue([]),
    departments: vi.fn().mockResolvedValue([]),
    costCenters: vi.fn().mockResolvedValue([]),
    categories: vi.fn().mockResolvedValue([]),
    catalogue: vi.fn().mockImplementation(async (_kind: string, _category: string, destination: RequestDestination) =>
      destination.school === 4 ? [{ id: 980, name: 'A4 City Books' }] : []),
  };
}

it('loads only the selected school catalogue and reloads when the school changes', async () => {
  const service = fakeService();
  const { result, rerender } = renderHook(
    ({ school }) => useLookups('goods', '', '', '', service as unknown as LookupService, { school }),
    { initialProps: { school: 4 } },
  );
  await waitFor(() => expect(result.current.catalogue.map((item) => item.id)).toEqual([980]));
  expect(service.catalogue).toHaveBeenCalledWith('goods', '', { school: 4, shop: null });
  expect(service.categories).toHaveBeenCalledWith({ school: 4, shop: null });

  rerender({ school: 6 });
  await waitFor(() => expect(service.catalogue).toHaveBeenCalledWith('goods', '', { school: 6, shop: null }));
  await waitFor(() => expect(result.current.catalogue).toEqual([]));
  expect(service.categories).toHaveBeenCalledWith({ school: 6, shop: null });
});
