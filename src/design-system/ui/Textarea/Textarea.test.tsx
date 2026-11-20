import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { FormField } from '../FormField/index.ts';
import { Textarea } from './Textarea.tsx';

describe('Textarea', () => {
  it('counts characters when asked', async () => {
    render(
      <FormField label="Justification">
        <Textarea maxLength={200} showCount />
      </FormField>,
    );
    await userEvent.type(screen.getByLabelText('Justification'), 'Replace old chairs');
    expect(screen.getByText('18 / 200')).toBeInTheDocument();
    expect(screen.getByLabelText('Justification')).toHaveAccessibleDescription('18 / 200');
  });

  it('keeps the FormField hint in its description alongside the count', () => {
    render(
      <FormField label="Justification" hint="Why is this needed?">
        <Textarea maxLength={200} showCount defaultValue="abc" />
      </FormField>,
    );
    expect(screen.getByLabelText('Justification')).toHaveAccessibleDescription(
      'Why is this needed? 3 / 200',
    );
  });
});
