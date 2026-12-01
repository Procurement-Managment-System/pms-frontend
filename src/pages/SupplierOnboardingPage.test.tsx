import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ApiError, requestWithoutAuth } from '../api/client.ts';
import { SupplierOnboarding } from './SupplierOnboardingPage.tsx';

vi.mock('../api/client.ts', async (original) => ({
  ...(await original<typeof import('../api/client.ts')>()),
  requestWithoutAuth: vi.fn(),
}));

const mockedRequest = vi.mocked(requestWithoutAuth);

beforeEach(() => {
  mockedRequest.mockReset().mockResolvedValue({ status: 'PENDING' }).mockResolvedValueOnce({
    email: 'office@example.test',
    company_name: 'School Supplies Ltd',
  });
  window.history.replaceState(
    null,
    '',
    '/?supplierOnboarding=test-registration-token',
  );
});

afterEach(() => {
  vi.useRealTimers();
  window.history.replaceState(null, '', '/');
});

function fillDetails(code: string) {
  for (const [field, value] of Object.entries({
    '6-digit code *': code,
    'Contact person *': 'Test Contact',
    'Phone *': '+256700000001',
    'Password *': 'Example-Test-1234',
    'Confirm password *': 'Example-Test-1234',
  })) {
    fireEvent.change(screen.getByLabelText(field, { exact: true }), { target: { value } });
  }
}

function body(call: number) {
  return JSON.parse(String(mockedRequest.mock.calls[call]![1]?.body));
}

it('verifies the email with a code, then registers without a session', async () => {
  render(<SupplierOnboarding />);
  const invitedEmail = await screen.findByLabelText('Business email');
  expect(invitedEmail).toHaveValue('office@example.test');
  expect(invitedEmail).toHaveAttribute('readonly');
  expect(window.location.search).not.toContain('test-registration-token');
  expect(mockedRequest).toHaveBeenNthCalledWith(1,
    '/api/suppliers/register/invitation/test-registration-token/', { referrerPolicy: 'no-referrer' });

  fireEvent.click(await screen.findByRole('button', { name: 'Send verification code' }));
  expect(
    await screen.findByRole('heading', { name: 'Complete your company profile' }),
  ).toBeInTheDocument();
  expect(mockedRequest.mock.calls[1]![0]).toBe('/api/suppliers/register/request-code/');
  expect(body(1)).toEqual({ email: 'office@example.test', invitation_token: 'test-registration-token' });
  expect(screen.getByLabelText(/Company name/)).toHaveValue('School Supplies Ltd');
  expect(screen.getByLabelText(/Company name/)).toHaveAttribute('readonly');
  expect(screen.getByRole('button', { name: /Resend in/ })).toBeDisabled();

  fillDetails('123456');
  fireEvent.click(screen.getByRole('button', { name: 'Verify and submit' }));

  expect(await screen.findByRole('status')).toHaveTextContent(
    'You can respond to requests once Procurement approves your registration',
  );
  expect(screen.getByText(/Sign in now and upload your registration certificate/)).toBeInTheDocument();
  expect(screen.queryByText(/ready to use/)).not.toBeInTheDocument();
  expect(screen.getByText(/notice in the app/)).toBeInTheDocument();
  expect(screen.queryByText(/receive an email when/)).not.toBeInTheDocument();
  expect(mockedRequest.mock.calls[2]![0]).toBe('/api/suppliers/register/verify/');
  expect(body(2)).toMatchObject({
    invitation_token: 'test-registration-token',
    code: '123456',
    email: 'office@example.test',
    name: 'School Supplies Ltd',
    contact_person: 'Test Contact',
    password_confirm: 'Example-Test-1234',
  });
});

it('shows a wrong code next to the code field and keeps the details', async () => {
  render(<SupplierOnboarding />);
  fireEvent.click(await screen.findByRole('button', { name: 'Send verification code' }));
  await screen.findByRole('heading', { name: 'Complete your company profile' });
  mockedRequest.mockRejectedValueOnce(
    new ApiError('The verification code is incorrect.', 400, {
      code: ['The verification code is incorrect.'],
    }),
  );

  fillDetails('000000');
  fireEvent.click(screen.getByRole('button', { name: 'Verify and submit' }));

  await waitFor(() =>
    expect(screen.getByLabelText(/^6-digit code/)).toHaveAttribute('aria-invalid', 'true'),
  );
  expect(
    screen.getByText('The verification code is incorrect.', { selector: 'p[id$="-error"]' }),
  ).toBeInTheDocument();
  expect(screen.getByLabelText('Contact person *', { exact: true })).toHaveValue('Test Contact');
  expect(screen.getByLabelText('Phone *', { exact: true })).toHaveValue('+256700000001');
});

it('lets the supplier resend the code after the wait', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
  render(<SupplierOnboarding />);
  fireEvent.click(await screen.findByRole('button', { name: 'Send verification code' }));
  await screen.findByRole('heading', { name: 'Complete your company profile' });

  await act(async () => {
    await vi.advanceTimersByTimeAsync(46_000);
  });
  fireEvent.click(screen.getByRole('button', { name: 'Resend code' }));
  expect(
    await screen.findByText('We sent you a new code. Use the latest one.'),
  ).toBeInTheDocument();
  expect(mockedRequest).toHaveBeenCalledTimes(3);
  expect(mockedRequest.mock.calls[2]![0]).toBe('/api/suppliers/register/request-code/');
  expect(body(2).invitation_token).toBe('test-registration-token');
});

it('shows the invitation-only message without making a request when no token is supplied', () => {
  window.history.replaceState(null, '', '/?supplierOnboarding');
  render(<SupplierOnboarding />);
  expect(screen.getByText('Supplier registration is by invitation only. Ask the procurement office to send you an invitation link.')).toBeInTheDocument();
  expect(screen.queryByLabelText('Business email')).not.toBeInTheDocument();
  expect(mockedRequest).not.toHaveBeenCalled();
});

it.each([
  [404, 'This invitation link has expired, was already used, or is invalid. Ask the procurement office for a new link.'],
  [429, 'Too many requests. Wait a few minutes, then reopen your invitation link.'],
  [500, 'Could not check your invitation. Reopen the link to try again.'],
])('shows a plain message when an invitation lookup returns %s', async (status, message) => {
  mockedRequest.mockReset().mockRejectedValueOnce(new ApiError('Unexpected error', status));
  render(<SupplierOnboarding />);
  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Send verification code' })).not.toBeInTheDocument();
  expect(window.location.search).not.toContain('test-registration-token');
});

it('keeps the company name editable when the officer did not supply one', async () => {
  mockedRequest.mockReset().mockResolvedValue({}).mockResolvedValueOnce({
    email: 'office@example.test', company_name: '',
  });
  render(<SupplierOnboarding />);
  fireEvent.click(await screen.findByRole('button', { name: 'Send verification code' }));
  const name = await screen.findByLabelText(/Company name/);
  expect(name).not.toHaveAttribute('readonly');
});
