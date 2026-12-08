import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CfoConfigurationApprovalsPage } from './CfoConfigurationApprovalsPage.tsx';

vi.mock('../hooks/useApiCollection.ts', () => ({
  useApiCollection: () => ({
    records: [], setRecords: vi.fn(), loading: false, busy: false, error: '', setError: vi.fn(),
    save: vi.fn(), remove: vi.fn(), reload: vi.fn(), run: vi.fn(),
  }),
}));

describe('CfoConfigurationApprovalsPage', () => {
  it('shows the CFO tabs when the CFO destinations are given', () => {
    render(<CfoConfigurationApprovalsPage onOpenSchools={vi.fn()} onOpenConfigurations={vi.fn()} />);
    expect(screen.getByText('Chief Financial Officer / Oversight')).toBeVisible();
    expect(screen.getByRole('button', { name: /school/i })).toBeVisible();
  });

  it('serves budget holders without the CFO-only tabs', () => {
    render(<CfoConfigurationApprovalsPage eyebrow="Budget Holder / Approvals" description="Review cost centre and budget line changes assigned to you." />);
    expect(screen.getByText('Budget Holder / Approvals')).toBeVisible();
    expect(screen.getByText('Review cost centre and budget line changes assigned to you.')).toBeVisible();
    expect(screen.queryByRole('button', { name: /school/i })).not.toBeInTheDocument();
  });
});
