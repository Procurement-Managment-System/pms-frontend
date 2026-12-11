import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import type { DepartmentBudgetSnapshot } from '../../api/budgets/budgetTypes.ts';
import { DepartmentHeadBudgetsPage } from './DepartmentHeadBudgetsPage.tsx';

const budget: DepartmentBudgetSnapshot = {
  department: { id: 7, name: 'Teaching and Learning', code: 'TAL' },
  commitments: Array.from({ length: 22 }, (_, index) => ({
    id: index + 1,
    reference: `PR-${String(index + 1).padStart(4, '0')}`,
    title: `Request ${index + 1}`,
    requester: `Requester ${index + 1}`,
    costCentre: 'Teaching',
    status: 'Pending',
    amount: 1000,
    date: '2026-11-29',
  })),
  committed: 12000,
  allocation: null,
  allocationUnavailableReason: '',
  costCentreCount: 1,
  allocations: [],
};

vi.mock('../../hooks/department-head/budgets/useDepartmentBudget.ts', () => ({
  useDepartmentBudget: () => ({ data: budget, loading: false, error: null, reload: vi.fn() }),
}));
vi.mock('../../components/layout/DepartmentHeadFrame.tsx', () => ({
  DepartmentHeadFrame: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

afterEach(cleanup);

function setup() {
  render(<DepartmentHeadBudgetsPage dark={false} toggleTheme={vi.fn()} onBack={vi.fn()} />);
  fireEvent.click(screen.getByRole('tab', { name: /Commitments/ }));
  return screen.getByRole('table');
}

it('paginates commitments after twenty rows and supports previous and next navigation', async () => {
  const user = userEvent.setup();
  const table = setup();
  expect(within(table).getAllByRole('row')).toHaveLength(21);
  expect(screen.getByText('Showing 1–20 of 22 commitments')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();

  await user.click(screen.getByRole('button', { name: 'Next page' }));
  expect(within(table).getAllByRole('row')).toHaveLength(3);
  expect(within(table).getByText('PR-0021')).toBeVisible();
  expect(within(table).queryByText('PR-0020')).not.toBeInTheDocument();
  expect(screen.getByText('Showing 21–22 of 22 commitments')).toBeVisible();

  expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();

  await user.click(screen.getByRole('button', { name: 'Previous page' }));
  expect(within(table).getByText('PR-0001')).toBeVisible();
});

it('filters before pagination and resets to the first page when search changes', async () => {
  const user = userEvent.setup();
  const table = setup();
  await user.click(screen.getByRole('button', { name: 'Next page' }));
  expect(within(table).getByText('PR-0021')).toBeVisible();

  await user.type(screen.getByRole('searchbox', { name: 'Search commitments' }), 'Requester 22');
  expect(within(table).getAllByRole('row')).toHaveLength(2);
  expect(within(table).getByText('PR-0022')).toBeVisible();
  expect(screen.getByText('Showing 1–1 of 1 commitments')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
});
