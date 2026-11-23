import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { expectNoA11yViolations } from '../../../test/a11y.ts';
import { FilterPills } from './FilterPills.tsx';

function Harness() {
  const [value, setValue] = useState('all');
  return (
    <>
      <FilterPills
        label="Filter by status"
        value={value}
        onValueChange={setValue}
        options={[
          { value: 'all', label: 'All', count: 12 },
          { value: 'pending', label: 'Pending', count: 6 },
          { value: 'approved', label: 'Approved', count: 4 },
          { value: 'declined', label: 'Declined', count: 2 },
        ]}
      />
      <output data-testid="value">{value}</output>
    </>
  );
}

describe('FilterPills', () => {
  it('is a named group with one option selected, counts included in names', () => {
    render(<Harness />);
    expect(screen.getByRole('radiogroup', { name: 'Filter by status' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'All (12)' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Pending (6)' })).toHaveAttribute(
      'aria-checked',
      'false',
    );
  });

  it('selects on click', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole('radio', { name: 'Approved (4)' }));
    expect(screen.getByTestId('value')).toHaveTextContent('approved');
  });

  it('moves the selection with the arrow keys and wraps around', async () => {
    render(<Harness />);
    screen.getByRole('radio', { name: 'All (12)' }).focus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(screen.getByTestId('value')).toHaveTextContent('declined');
    expect(screen.getByRole('radio', { name: 'Declined (2)' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByTestId('value')).toHaveTextContent('all');
  });

  it('has no accessibility violations', async () => {
    const { container } = render(<Harness />);
    await expectNoA11yViolations(container);
  });
});
