import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { expectNoA11yViolations } from '../../../test/a11y.ts';
import { FormField } from '../FormField/index.ts';
import { SearchInput } from './SearchInput.tsx';

function Harness() {
  const [value, setValue] = useState('');
  return <SearchInput value={value} onValueChange={setValue} />;
}

describe('SearchInput', () => {
  it('is a labelled search box', () => {
    render(<Harness />);
    expect(screen.getByRole('searchbox', { name: 'Search' })).toBeInTheDocument();
  });

  it('shows a clear button only when there is text, and clears it', async () => {
    render(<Harness />);
    expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeInTheDocument();
    await userEvent.type(screen.getByRole('searchbox'), 'laptops');
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(screen.getByRole('searchbox')).toHaveValue('');
  });

  it('clears with Escape', async () => {
    render(<Harness />);
    await userEvent.type(screen.getByRole('searchbox'), 'laptops{Escape}');
    expect(screen.getByRole('searchbox')).toHaveValue('');
  });

  it('uses the FormField label instead of the default name', () => {
    render(
      <FormField label="Find a supplier">
        <SearchInput value="" onValueChange={() => {}} />
      </FormField>,
    );
    expect(screen.getByRole('searchbox', { name: 'Find a supplier' })).toBeInTheDocument();
  });

  it('has no accessibility violations', async () => {
    const { container } = render(<SearchInput value="chairs" onValueChange={() => {}} />);
    await expectNoA11yViolations(container);
  });
});
