import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useRequisitionForm } from './useRequisitionForm.ts';
import { RequisitionMapper } from '../../api/requisitions/RequisitionMapper.ts';
import type { RequisitionService } from '../../api/requisitions/RequisitionService.ts';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { createEmptyForm } from '../../types/requisition.ts';

vi.mock('./useClarifications.ts', () => ({ useClarifications: () => [[], vi.fn()] }));

it('keeps the chosen category filter after saving a new draft', async () => {
  const service = {
    saveDraft: vi.fn().mockResolvedValue({ id: 9, status: 'DRAFT' }),
    // The server derives the category from the items, not the filter.
    getDraft: vi.fn().mockResolvedValue({ id: 9, status: 'DRAFT', category: 'Stationery and Office Supplies', items: [] }),
  } as unknown as RequisitionService;
  const { result } = renderHook(() => useRequisitionForm({ service }));

  act(() => result.current.chooseCategory('Art and Craft Supplies (Goods)'));
  await act(async () => { await result.current.saveDraft(); });

  await waitFor(() => expect(result.current.formLoading).toBe(false));
  expect(service.getDraft).not.toHaveBeenCalled();
  expect(result.current.form.category).toBe('Art and Craft Supplies (Goods)');
});

it('opens a draft with items from several categories on all categories', () => {
  const record = { ...createEmptyForm(), category: 'Art and Craft Supplies (Goods), Stationery and Office Supplies', items: [] };
  expect(RequisitionMapper.fromRecord(record as unknown as RequisitionRecord).category).toBe('');
  expect(RequisitionMapper.fromRecord({ ...record, category: 'Utilities' } as unknown as RequisitionRecord).category).toBe('Utilities');
});

it('reopens a saved draft on the category the requester chose', () => {
  const record = {
    ...createEmptyForm(),
    category: 'Stationery and Office Supplies',
    selected_category: 'Art and Craft Supplies (Goods)',
    items: [],
  };
  expect(RequisitionMapper.fromRecord(record as unknown as RequisitionRecord).category)
    .toBe('Art and Craft Supplies (Goods)');
  expect(RequisitionMapper.toRequest({ ...createEmptyForm(), category: 'Utilities' }).selected_category)
    .toBe('Utilities');
});
