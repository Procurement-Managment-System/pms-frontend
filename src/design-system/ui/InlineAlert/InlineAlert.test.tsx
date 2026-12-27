import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { InlineAlert } from './InlineAlert.tsx';

describe('InlineAlert', () => {
  it('announces errors and keeps the full error message visible', () => {
    render(<InlineAlert tone="error">The request could not be saved. Try again.</InlineAlert>);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('The request could not be saved. Try again.');
    expect(alert).toHaveClass('text-danger-text');
    expect(alert.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('reports non-error status without an assertive error alert', () => {
    render(<InlineAlert tone="success">Saved successfully.</InlineAlert>);
    expect(screen.getByRole('status')).toHaveTextContent('Saved successfully.');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
