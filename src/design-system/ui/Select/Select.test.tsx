import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoA11yViolations } from '../../../test/a11y.ts';
import { FormField } from '../FormField/index.ts';
import { Select } from './Select.tsx';

const departments = [
  { value: 'it', label: 'IT' },
  { value: 'office', label: 'Office' },
  { value: 'ops', label: 'Operations', disabled: true },
];

describe('Select', () => {
  it('lets you choose an option', async () => {
    const onChange = vi.fn();
    render(
      <FormField label="Department">
        <Select options={departments} placeholder="Select a department" onChange={onChange} />
      </FormField>,
    );
    await userEvent.selectOptions(screen.getByLabelText('Department'), 'office');
    expect(screen.getByLabelText('Department')).toHaveValue('office');
    expect(onChange).toHaveBeenCalled();
  });

  it('shows a placeholder option', () => {
    render(
      <Select aria-label="Department" options={departments} placeholder="Select a department" />,
    );
    expect(screen.getByRole('option', { name: 'Select a department' })).toBeInTheDocument();
  });

  it('disables options that cannot be chosen', () => {
    render(<Select aria-label="Department" options={departments} />);
    expect(screen.getByRole('option', { name: 'Operations' })).toBeDisabled();
  });

  it('opts out of the legacy global select styling', () => {
    render(<Select aria-label="Department" options={departments} />);
    expect(screen.getByLabelText('Department')).toHaveAttribute('data-ds');
  });

  it('has no accessibility violations', async () => {
    const { container } = render(
      <FormField label="Department" error="Choose one.">
        <Select options={departments} placeholder="Select a department" />
      </FormField>,
    );
    await expectNoA11yViolations(container);
  });
});

describe('Select appearance', () => {
  it('does not get the read-only look (browsers treat every select as read-only)', () => {
    render(<Select aria-label="Department" options={departments} />);
    expect(screen.getByLabelText('Department').className).not.toContain('read-only:');
  });
});
