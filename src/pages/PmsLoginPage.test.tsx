import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { PmsLoginPage } from './PmsLoginPage.tsx';

it('explains that supplier registration is by invitation without linking to registration', () => {
  const { container } = render(<PmsLoginPage onLogin={vi.fn()} />);

  expect(screen.getByText('Suppliers register by invitation.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /register as a supplier/i })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /register/i })).not.toBeInTheDocument();
  expect(container.querySelector('a[href*="supplierOnboarding"]')).toBeNull();
});
