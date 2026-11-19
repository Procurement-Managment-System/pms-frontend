import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { requisitionStatus } from '../../lib/status/index.ts';
import { StatusBadge } from './StatusBadge.tsx';

describe('StatusBadge', () => {
  it('shows the shared label in the status tone', () => {
    render(<StatusBadge status={requisitionStatus('REJECTED')} />);
    const badge = screen.getByText('Rejected');
    expect(badge.className).toContain('text-danger-text');
  });
});
