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
  expect(screen.getByRole('button', { name: 'Sign in to supplier portal' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'One account.Three powerful tools.' })).toBeVisible();
  expect(screen.getAllByRole('img', { name: 'Greenhill Holdings' })).toHaveLength(2);
  expect(screen.getByText('Opportunities')).toBeVisible();
  expect(screen.getByText('Quotations')).toBeVisible();
  expect(screen.getByText('Orders & delivery')).toBeVisible();
  expect(screen.queryByRole('link', { name: /GreenHill Auth/i })).not.toBeInTheDocument();
});

it('shows the supplier portal design on its dedicated route with local SSO disabled', () => {
  render(<PmsLoginPage onLogin={vi.fn()} ssoEnabled={false} supplierMode />);
  expect(screen.getByRole('heading', { name: 'One account.Three powerful tools.' })).toBeVisible();
  expect(screen.getAllByRole('img', { name: 'Greenhill Holdings' })).toHaveLength(2);
  expect(screen.getByRole('button', { name: 'Sign in to supplier portal' })).toBeVisible();
  expect(screen.getByLabelText('Supplier email address or username')).toBeVisible();
});
