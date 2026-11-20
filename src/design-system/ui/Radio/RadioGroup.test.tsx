import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { expectNoA11yViolations } from '../../../test/a11y.ts';
import { RadioGroup } from './RadioGroup.tsx';

const options = [
  {
    value: 'existing',
    label: 'Existing budget',
    description: 'Use an approved budget allocation.',
  },
  { value: 'new', label: 'New budget request', description: 'Requires additional approval.' },
];

function Harness() {
  const [value, setValue] = useState<string | null>('existing');
  return (
    <RadioGroup legend="Budget source" options={options} value={value} onValueChange={setValue} />
  );
}

describe('RadioGroup', () => {
  it('is a named group with one choice selected', () => {
    render(<Harness />);
    expect(screen.getByRole('group', { name: 'Budget source' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Existing budget' })).toBeChecked();
  });

  it('changes the choice on click', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByText('New budget request'));
    expect(screen.getByRole('radio', { name: 'New budget request' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Existing budget' })).not.toBeChecked();
  });

  it('describes each option', () => {
    render(<Harness />);
    expect(screen.getByRole('radio', { name: 'New budget request' })).toHaveAccessibleDescription(
      'Requires additional approval.',
    );
  });

  it('shows an error on the group', () => {
    render(
      <RadioGroup
        legend="Budget source"
        options={options}
        value={null}
        onValueChange={() => {}}
        error="Choose one."
      />,
    );
    expect(screen.getByRole('group')).toHaveAccessibleDescription('Choose one.');
  });

  it('has no accessibility violations', async () => {
    const { container } = render(<Harness />);
    await expectNoA11yViolations(container);
  });
});
