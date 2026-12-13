import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { PmsLoginPage } from './PmsLoginPage.tsx';

it('explains that supplier registration is by invitation without linking to registration', () => {
  const { container } = render(<PmsLoginPage onLogin={vi.fn()} ssoEnabled={false} />);

  expect(screen.getByText('Suppliers register by invitation.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /register as a supplier/i })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /register/i })).not.toBeInTheDocument();
  expect(container.querySelector('a[href*="supplierOnboarding"]')).toBeNull();
});

it('shows supplier sign-in on the local form when SSO is enabled', () => {
  render(<PmsLoginPage onLogin={vi.fn()} ssoEnabled />);
  expect(screen.getByRole('button', { name: 'Sign in as a supplier' })).toBeVisible();
  expect(screen.queryByRole('link', { name: /GreenHill Auth/i })).not.toBeInTheDocument();
});
