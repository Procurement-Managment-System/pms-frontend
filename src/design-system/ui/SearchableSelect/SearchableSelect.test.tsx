import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SearchableSelect } from './SearchableSelect.tsx';

const fruits = ['Apple', 'Banana', 'Cherry', 'Damson', 'Elderberry', 'Fig', 'Grape', 'Honeydew', 'Kiwi', 'Lemon'];

function Fruit({ onPick = vi.fn(), count = fruits.length }: { onPick?: (value: string) => void; count?: number }) {
  const [value, setValue] = useState('');
  return <label>Fruit
    <SearchableSelect value={value} onChange={(event) => { setValue(event.target.value); onPick(event.target.value); }}>
      <option value="">Select fruit</option>
      {fruits.slice(0, count).map((name, index) => <option key={name} value={name} data-search={`code-${index + 1}`}>{name}</option>)}
      <option value="Other" data-pinned="">Other</option>
    </SearchableSelect>
  </label>;
}

const shown = () => within(screen.getByRole('listbox')).getAllByRole('option');

describe('SearchableSelect', () => {
  it('leaves short lists as the browser select', async () => {
    const onPick = vi.fn();
    render(<Fruit count={5} onPick={onPick} />);
    const select = screen.getByRole('combobox', { name: 'Fruit' });
    expect(fireEvent.mouseDown(select)).toBe(true); // not prevented: the native list opens
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    await userEvent.selectOptions(select, 'Cherry');
    expect(onPick).toHaveBeenCalledWith('Cherry');
  });

  it('opens a search panel for long lists and picks the match with Enter', async () => {
    const onPick = vi.fn();
    render(<Fruit onPick={onPick} />);
    const select = screen.getByRole('combobox', { name: 'Fruit' });
    expect(fireEvent.mouseDown(select)).toBe(false); // native list suppressed
    const search = screen.getByRole('combobox', { name: 'Search Fruit' });
    expect(search).toHaveFocus();
    await userEvent.type(search, 'err');
    expect(shown().map((option) => option.textContent)).toEqual(['Cherry', 'Elderberry', 'Other']);
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(onPick).toHaveBeenCalledWith('Elderberry');
    expect(select).toHaveValue('Elderberry');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(select).toHaveFocus();
  });

  it('keeps pinned options such as Other and says when nothing matches', async () => {
    const onPick = vi.fn();
    render(<Fruit onPick={onPick} />);
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Fruit' }));
    await userEvent.type(screen.getByRole('combobox', { name: 'Search Fruit' }), 'zzz');
    expect(shown().map((option) => option.textContent)).toEqual(['Other']);
    expect(screen.getByText('No matches for “zzz”.')).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name: 'Other' }));
    expect(onPick).toHaveBeenCalledWith('Other');
  });

  it('searches extra words such as codes, and starts searching when typing on the select', async () => {
    render(<Fruit />);
    const select = screen.getByRole('combobox', { name: 'Fruit' });
    select.focus();
    await userEvent.keyboard('k');
    const search = screen.getByRole('combobox', { name: 'Search Fruit' });
    expect(search).toHaveValue('k');
    await userEvent.clear(search);
    await userEvent.type(search, 'code-7');
    expect(shown().map((option) => option.textContent)).toEqual(['Grape', 'Other']);
  });

  it('closes on Escape without changing the value', async () => {
    const onPick = vi.fn();
    render(<Fruit onPick={onPick} />);
    const select = screen.getByRole('combobox', { name: 'Fruit' });
    fireEvent.mouseDown(select);
    await userEvent.keyboard('{ArrowDown}{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onPick).not.toHaveBeenCalled();
    expect(select).toHaveFocus();
  });

  it('leaves disabled selects alone', () => {
    render(<label>Fruit<SearchableSelect disabled defaultValue="">{fruits.map((name) => <option key={name}>{name}</option>)}</SearchableSelect></label>);
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Fruit' }));
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('opens inside a surrounding dialog, and Escape closes only the search', async () => {
    const onKeyDown = vi.fn();
    render(<dialog open onKeyDown={(event) => onKeyDown(event.key)} aria-label="Assign role"><Fruit /></dialog>);
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Fruit' }));
    const dialog = screen.getByRole('dialog', { name: 'Assign role' });
    expect(dialog).toContainElement(screen.getByRole('listbox'));
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onKeyDown).not.toHaveBeenCalledWith('Escape');
  });
});
