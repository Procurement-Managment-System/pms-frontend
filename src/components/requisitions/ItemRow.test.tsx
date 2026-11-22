import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ItemRow } from './ItemRow.tsx';
import { createItem } from '../../types/requisition.ts';

it('allows a requester to supply an estimated unit cost when no budget price exists', () => {
  const item = { ...createItem(), id: 'test', catalogueItemId: 7, name: 'Tape', unit: 'Each' };
  const onChange = vi.fn();
  render(<ItemRow item={item} index={0} kind="goods" catalogue={[{ id: 7, name: 'Tape', unit: 'Each' }]} canRemove={false} getError={() => undefined} onChange={onChange} onRemove={() => {}} />);
  fireEvent.change(screen.getByLabelText('Estimated unit cost (UGX, optional)'), { target: { value: '5000' } });
  expect(onChange).toHaveBeenCalledWith('test', { unitPrice: 5000 });
});
