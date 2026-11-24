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
  mockedRequest.mockReset().mockResolvedValue({ status: 'PENDING' });
  window.history.replaceState(
    null,
    '',
    '/?supplierOnboarding&email=office%40example.test&name=School%20Supplies%20Ltd',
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
  expect(screen.getByLabelText('Business email')).toHaveValue('office@example.test');

  fireEvent.click(screen.getByRole('button', { name: 'Send verification code' }));
  expect(
    await screen.findByRole('heading', { name: 'Complete your company profile' }),
  ).toBeInTheDocument();
  expect(mockedRequest.mock.calls[0]![0]).toBe('/api/suppliers/register/request-code/');
  expect(body(0)).toEqual({ email: 'office@example.test' });
  expect(screen.getByLabelText(/Company name/)).toHaveValue('School Supplies Ltd');
  expect(screen.getByRole('button', { name: /Resend in/ })).toBeDisabled();

  fillDetails('123456');
  fireEvent.click(screen.getByRole('button', { name: 'Verify and submit' }));

  expect(await screen.findByRole('status')).toHaveTextContent(
    'You can take part in requests once you are approved',
  );
  expect(mockedRequest.mock.calls[1]![0]).toBe('/api/suppliers/register/verify/');
  expect(body(1)).toMatchObject({
    code: '123456',
    email: 'office@example.test',
    name: 'School Supplies Ltd',
    contact_person: 'Test Contact',
    password_confirm: 'Example-Test-1234',
  });
});

it('shows a wrong code next to the code field and keeps the details', async () => {
  render(<SupplierOnboarding />);
  fireEvent.click(screen.getByRole('button', { name: 'Send verification code' }));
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
  fireEvent.click(screen.getByRole('button', { name: 'Send verification code' }));
  await screen.findByRole('heading', { name: 'Complete your company profile' });

  await act(async () => {
    await vi.advanceTimersByTimeAsync(46_000);
  });
  fireEvent.click(screen.getByRole('button', { name: 'Resend code' }));
  expect(
    await screen.findByText('We sent you a new code. Use the latest one.'),
  ).toBeInTheDocument();
  expect(mockedRequest).toHaveBeenCalledTimes(2);
  expect(mockedRequest.mock.calls[1]![0]).toBe('/api/suppliers/register/request-code/');
});
