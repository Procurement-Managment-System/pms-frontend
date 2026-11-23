import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LuMail } from 'react-icons/lu';
import { describe, expect, it } from 'vitest';
import { Input } from './Input.tsx';

describe('Input', () => {
  it('accepts typing', async () => {
    render(<Input aria-label="Title" />);
    await userEvent.type(screen.getByLabelText('Title'), 'Office chairs');
    expect(screen.getByLabelText('Title')).toHaveValue('Office chairs');
  });

  it('opts out of the legacy global input rules', () => {
    render(<Input aria-label="Title" />);
    expect(screen.getByLabelText('Title')).toHaveAttribute('data-ds');
  });

  it('uses the 40px and 32px control heights', () => {
    const { rerender } = render(<Input aria-label="Title" />);
    expect(screen.getByLabelText('Title').className).toContain('h-(--control-height-md)');
    rerender(<Input aria-label="Title" size="sm" />);
    expect(screen.getByLabelText('Title').className).toContain('h-(--control-height-sm)');
  });

  it('makes room for icons', () => {
    render(<Input aria-label="Email" iconStart={<LuMail />} />);
    expect(screen.getByLabelText('Email').className).toContain('pl-9');
  });

  it('can be invalid on its own', () => {
    render(<Input aria-label="Title" invalid />);
    expect(screen.getByLabelText('Title')).toHaveAttribute('aria-invalid', 'true');
  });
});
