import { fireEvent, render, screen } from '@testing-library/react';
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

it('captures intended use and classification for a use-dependent catalogue line', () => {
  const onChange = vi.fn();
  const item = { ...createItem(), id: 'purpose-line', catalogueItemId: 12, name: 'Computer', unit: 'Each' };
  render(<ItemRow item={item} index={0} kind="goods" catalogue={[
    { id: 12, name: 'Computer', unit: 'Each', classification_depends_on_use: true },
  ]} canRemove={false} catalogueWorkflow getError={() => undefined} onChange={onChange} onRemove={() => {}} />);
  fireEvent.change(screen.getByLabelText('Intended use'), { target: { value: 'Reception office' } });
  fireEvent.change(screen.getByLabelText('Classification for this use'), { target: { value: 'non_academic' } });
  expect(onChange).toHaveBeenCalledWith('purpose-line', { purpose: 'Reception office' });
  expect(onChange).toHaveBeenCalledWith('purpose-line', { requestedClassification: 'non_academic' });
});
