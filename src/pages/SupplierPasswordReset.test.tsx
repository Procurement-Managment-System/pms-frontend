import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { request } from '../api/client.ts';
import { PmsLoginPage } from './PmsLoginPage.tsx';

vi.mock('../api/client.ts', () => ({ request: vi.fn() }));

it('lets a supplier reset a forgotten password with an emailed code, then sign in', async () => {
  vi.mocked(request).mockImplementation(async (path) => {
    if (path === '/api/suppliers/password-reset/request-code/')
      return { detail: 'If this email belongs to a supplier account, a reset code has been sent to it.' };
    return { detail: 'Your password has been changed.' };
  });
  render(<PmsLoginPage ssoEnabled onLogin={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }));
  expect(screen.getByRole('region', { name: 'Reset your supplier password' })).toBeVisible();
  fireEvent.change(screen.getByLabelText('Supplier email address'), { target: { value: 'sales@acme.example' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send reset code' }));
  expect(await screen.findByText(/a reset code has been sent/)).toBeVisible();

  fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '123456' } });
  fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'Fresh-Pass-91' } });
  fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'Other-Pass-91' } });
  fireEvent.click(screen.getByRole('button', { name: 'Set new password' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Passwords do not match.');
  expect(request).toHaveBeenCalledTimes(1);

  fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'Fresh-Pass-91' } });
  fireEvent.click(screen.getByRole('button', { name: 'Set new password' }));
  expect(await screen.findByText('Your password has been changed. Sign in with your new password.')).toBeVisible();
  expect(screen.getByLabelText('Supplier email address or username')).toHaveValue('sales@acme.example');
  await waitFor(() => expect(request).toHaveBeenLastCalledWith('/api/suppliers/password-reset/confirm/', {
    method: 'POST',
    body: JSON.stringify({ email: 'sales@acme.example', code: '123456', password: 'Fresh-Pass-91', password_confirm: 'Fresh-Pass-91' }),
  }));
});
