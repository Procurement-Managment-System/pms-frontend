import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { expectNoA11yViolations } from '../../../test/a11y.ts';
import { Input } from '../Input/index.ts';
import { Select } from '../Select/index.ts';
import { Textarea } from '../Textarea/index.ts';
import { FormField } from './FormField.tsx';

describe('FormField', () => {
  it('links the label to the control', () => {
    render(
      <FormField label="Request title">
        <Input />
      </FormField>,
    );
    expect(screen.getByLabelText('Request title')).toBeInstanceOf(HTMLInputElement);
  });

  it('links the hint to the control', () => {
    render(
      <FormField label="Request title" hint="A short name your approver will recognise.">
        <Input />
      </FormField>,
    );
    expect(screen.getByLabelText('Request title')).toHaveAccessibleDescription(
      'A short name your approver will recognise.',
    );
  });

  it('marks the control invalid and links the error', () => {
    render(
      <FormField label="Department" error="Choose a department.">
        <Select options={[{ value: 'it', label: 'IT' }]} />
      </FormField>,
    );
    const select = screen.getByLabelText('Department');
    expect(select).toHaveAttribute('aria-invalid', 'true');
    expect(select).toHaveAccessibleDescription('Choose a department.');
    expect(select.className).toContain('border-danger');
  });

  it('shows a decorative required marker and marks the control required', () => {
    render(
      <FormField label="Request title" required>
        <Input />
      </FormField>,
    );
    expect(screen.getByLabelText(/Request title/)).toBeRequired();
    expect(screen.getByText('*')).toHaveAttribute('aria-hidden', 'true');
  });

  it('disables the control', () => {
    render(
      <FormField label="Notes" disabled>
        <Textarea />
      </FormField>,
    );
    expect(screen.getByLabelText('Notes')).toBeDisabled();
  });

  it('uses a given id so error summaries can link to it', () => {
    render(
      <FormField label="Title" id="requisition-title">
        <Input />
      </FormField>,
    );
    expect(screen.getByLabelText('Title')).toHaveAttribute('id', 'requisition-title');
  });

  it('has no accessibility violations with hint and error', async () => {
    const { container } = render(
      <FormField label="Request title" required hint="Keep it short." error="Enter a title.">
        <Input />
      </FormField>,
    );
    await expectNoA11yViolations(container);
  });
});
