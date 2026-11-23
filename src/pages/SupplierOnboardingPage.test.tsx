import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { requestWithoutAuth } from '../api/client.ts';
import { SupplierOnboarding } from './SupplierOnboardingPage.tsx';

vi.mock('../api/client.ts', async (original) => ({
  ...await original<typeof import('../api/client.ts')>(),
  requestWithoutAuth: vi.fn().mockResolvedValue({ status: 'PENDING' }),
}));

it('registers without a session and tells the supplier what happens next', async () => {
  render(<SupplierOnboarding />);
  for (const [field, value] of Object.entries({
    'Company name': 'School Supplies Ltd', Email: 'office@example.test', 'Contact person': 'Test Contact',
    Phone: '+256700000001', Password: 'Example-Test-1234', 'Confirm password': 'Example-Test-1234',
  })) {
    fireEvent.change(screen.getByLabelText(field, { exact: true }), { target: { value } });
  }
  fireEvent.click(screen.getByRole('button', { name: 'Submit registration' }));
  expect(await screen.findByRole('status')).toHaveTextContent('You can take part in requests once you are approved.');
  const [path, options] = vi.mocked(requestWithoutAuth).mock.calls[0]!;
  expect(path).toBe('/api/suppliers/register/');
  expect(options).toMatchObject({ method: 'POST' });
  expect(JSON.parse(String(options?.body))).toMatchObject({
    name: 'School Supplies Ltd', contact_person: 'Test Contact', email: 'office@example.test',
    password_confirm: 'Example-Test-1234',
  });
});
