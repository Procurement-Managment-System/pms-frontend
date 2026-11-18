import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { expectNoA11yViolations } from '../../../test/a11y.ts';
import { Spinner } from './Spinner.tsx';

describe('Spinner', () => {
  it('announces loading to screen readers', () => {
    render(<Spinner />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading');
  });

  it('accepts a custom label', () => {
    render(<Spinner label="Loading requisitions" />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading requisitions');
  });

  it('is silent when label is null (the parent announces instead)', () => {
    render(<Spinner label={null} />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('has no accessibility violations', async () => {
    const { container } = render(<Spinner />);
    await expectNoA11yViolations(container);
  });
});
