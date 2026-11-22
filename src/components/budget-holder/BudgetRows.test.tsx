import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { BudgetRows } from './BudgetSubmissions.tsx';

it('pages through every budget line without dropping later lines', () => {
  const rows = Array.from({ length: 30 }, (_, i) => ({ cost_center_code: 'CC-1', name: `Item ${i + 1}`, amount: '10' }));
  render(<BudgetRows rows={rows} />);
  expect(screen.getByText('Item 1')).toBeInTheDocument();
  expect(screen.queryByText('Item 30')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(screen.getByText('Item 30')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
  expect(screen.getByText('Item 1')).toBeInTheDocument();
});
