import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ItemRow } from './ItemRow.tsx';
import { createItem } from '../../types/requisition.ts';

it('does not ask a requester for an estimated unit cost', () => {
  const item = { ...createItem(), id: 'test', catalogueItemId: 7, name: 'Tape', unit: 'Each' };
  render(<ItemRow item={item} index={0} kind="goods" catalogue={[{ id: 7, name: 'Tape', unit: 'Each' }]} canRemove={false} getError={() => undefined} onChange={vi.fn()} onRemove={() => {}} />);
  expect(screen.queryByLabelText(/estimated unit cost/i)).not.toBeInTheDocument();
});

it('fills and locks the catalogue unit even when the catalogue sends its id as text', () => {
  const onChange = vi.fn();
  const item = { ...createItem(), id: 'line', catalogueItemId: 12, name: 'Lab rewiring', unit: 'weeks' };
  const catalogue = [{ id: '12', name: 'Lab rewiring', unit: 'Week' }] as unknown as Parameters<typeof ItemRow>[0]['catalogue'];
  render(<ItemRow item={item} index={0} kind="services" catalogue={catalogue} canRemove={false} getError={() => undefined} onChange={onChange} onRemove={() => {}} />);
  expect(onChange).toHaveBeenCalledWith('line', { unit: 'Week' });
  expect(screen.getByLabelText(/Duration unit/)).toHaveAttribute('readonly');
});
