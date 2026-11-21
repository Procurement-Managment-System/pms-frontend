import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { ItemRow } from './ItemRow.tsx';
import { createItem } from '../../types/requisition.ts';

const catalogue = Array.from({ length: 12 }, (_, index) => ({
  id: index + 1, name: ['Beaker', 'Pipette', 'Test tube', 'Flask'][index % 4] + ` ${Math.floor(index / 4) + 1}`,
  code: `LAB-${String(index + 1).padStart(3, '0')}`, category: 'Laboratory Consumables', categories: ['Laboratory Consumables'], unit: 'pcs',
}));

it('lets a requester search the catalogue by name or code, with Other always offered', async () => {
  const item = { ...createItem(), id: 'line', catalogueItemId: null, name: '' };
  const onChange = vi.fn();
  render(<ItemRow item={item} index={0} kind="goods" catalogue={catalogue} canRemove={false} getError={() => undefined} onChange={onChange} onRemove={() => {}} />);
  const select = screen.getByRole('combobox', { name: /^Item/ });
  fireEvent.mouseDown(select);
  const search = screen.getByRole('combobox', { name: /^Search Item/ });

  await userEvent.type(search, 'flask');
  expect(within(screen.getByRole('listbox')).getAllByRole('option').map((option) => option.textContent)).toEqual([
    'Flask 1 · Laboratory Consumables', 'Flask 2 · Laboratory Consumables', 'Flask 3 · Laboratory Consumables', 'Other (not in catalogue)',
  ]);

  await userEvent.clear(search);
  await userEvent.type(search, 'lab-010');
  await userEvent.keyboard('{Enter}');
  expect(onChange).toHaveBeenCalledWith('line', expect.objectContaining({ catalogueItemId: 10 }));
});
