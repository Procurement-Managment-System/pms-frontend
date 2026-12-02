import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CatalogueDeleteDialog } from './CatalogueDeleteDialog.tsx';
import type { CatalogueCategory, CatalogueItem } from './types.ts';

const item = (id: number, name: string, categories: string[]): CatalogueItem => ({
  id,
  name,
  code: `ITM-${id}`,
  category: categories[0],
  categories,
  type: 'goods',
  description: '',
  unit: 'Each',
});
const items = [
  item(1, 'A4 City Books', ['Stationery']),
  item(2, 'Marker pens', ['Stationery', 'Art']),
];
const stationery: CatalogueCategory = {
  id: '7',
  name: 'Stationery',
  type: 'Goods',
  status: 'Active',
};

describe('CatalogueDeleteDialog', () => {
  it('confirms an item delete in the app instead of the browser', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    const onCancel = vi.fn();
    render(
      <CatalogueDeleteDialog
        target={{ kind: 'item', item: items[0] }}
        items={items}
        onCancel={onCancel}
        onConfirm={onConfirm}
      />,
    );
    const dialog = screen.getByRole('alertdialog', { name: 'Delete A4 City Books?' });
    expect(within(dialog).getByText("This can't be undone")).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledOnce();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete item' }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('says how many items a category delete removes and which ones stay', () => {
    render(
      <CatalogueDeleteDialog
        target={{ kind: 'category', category: stationery }}
        items={items}
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );
    const dialog = screen.getByRole('alertdialog', { name: 'Delete Stationery?' });
    expect(within(dialog).getByText('2 items')).toBeInTheDocument();
    expect(within(dialog).getByText('1 item will be deleted with it')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Delete category' })).toBeEnabled();
  });
});
