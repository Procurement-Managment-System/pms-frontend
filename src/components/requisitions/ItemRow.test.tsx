import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ItemRow } from './ItemRow.tsx';
import { createItem } from '../../types/requisition.ts';

it('does not ask a requester for an estimated unit cost', () => {
  const item = { ...createItem(), id: 'test', catalogueItemId: 7, name: 'Tape', unit: 'Each' };
  render(<ItemRow item={item} index={0} kind="goods" catalogue={[{ id: 7, name: 'Tape', unit: 'Each' }]} canRemove={false} getError={() => undefined} onChange={vi.fn()} onRemove={() => {}} />);
  expect(screen.queryByLabelText(/estimated unit cost/i)).not.toBeInTheDocument();
});
