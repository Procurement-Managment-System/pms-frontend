import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProgressCell } from './ProgressCell.tsx';

describe('ProgressCell', () => {
  it('shows the percentage and caps the bar at 100', () => {
    render(<ProgressCell percent={132.46} digits={1} />);
    expect(screen.getByText('132.5%')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: '132.5%' })).toHaveAttribute(
      'aria-valuenow',
      '100',
    );
  });

  it('never draws a negative bar', () => {
    render(<ProgressCell percent={-4} />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
  });
});
