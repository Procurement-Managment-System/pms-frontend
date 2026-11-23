import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FormField } from '../FormField/index.ts';
import { DatePicker } from './DatePicker.tsx';

describe('DatePicker', () => {
  it('is the native date input with min and max', () => {
    render(
      <FormField label="Required by">
        <DatePicker min="2026-11-18" max="2027-06-30" defaultValue="2026-12-01" />
      </FormField>,
    );
    const input = screen.getByLabelText('Required by');
    expect(input).toHaveAttribute('type', 'date');
    expect(input).toHaveAttribute('min', '2026-11-18');
    expect(input).toHaveAttribute('max', '2027-06-30');
    expect(input).toHaveValue('2026-12-01');
  });

  it('keeps its dark-mode colour scheme when given extra classes', () => {
    render(<DatePicker aria-label="Date" className="w-48" />);
    expect(screen.getByLabelText('Date').className).toContain('dark:scheme-dark');
  });
});
