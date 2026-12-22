import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { request } from '../api/client.ts';
import UsersPermissionsPage from './Users&Permissions.tsx';

vi.mock('../api/client.ts', () => ({ request: vi.fn() }));

const person = {
  id: 1, username: 'sso-amina', full_name: 'Amina Nakato', first_name: 'Amina', last_name: 'Nakato',
  email: 'amina@greenhillacademy.ac.ug', roles: ['General User'], is_active: true, status: 'active',
};

function mockApi(managedBy: 'greenhill_auth' | 'pms') {
  vi.mocked(request).mockReset();
  vi.mocked(request).mockImplementation(async (path, options) => {
    if (path === '/api/users/management/')
      return managedBy === 'greenhill_auth'
        ? { managed_by: 'greenhill_auth', roles: [{ id: 3, name: 'General User' }, { id: 4, name: 'Approver' }] }
        : { managed_by: 'pms', roles: [{ id: 1, name: 'General User' }, { id: 2, name: 'Finance' }] };
    if (options?.method === 'POST' && path === '/api/users/') return { ...person, id: 9, email: 'new@greenhillacademy.ac.ug' };
    if (options?.method === 'PATCH') return { ...person, roles: ['General User', 'Approver'] };
    if (path.startsWith('/api/users/')) return [person];
    if (path.includes('/schools/')) return [{ id: 10, name: 'Greenhill International' }];
    if (path.includes('user-organisation-assignments')) return [{ id: 1, assignments: [] }];
    return [];
  });
}

const body = (method: string) =>
  JSON.parse(String(vi.mocked(request).mock.calls.find(([, options]) => options?.method === method)?.[1]?.body));

test('adds a user in GreenHill Auth with PMS roles and a school, without a password', async () => {
  mockApi('greenhill_auth');
  render(<UsersPermissionsPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Add user' }));
  const dialog = screen.getByRole('dialog', { name: 'Add user' });
  expect(within(dialog).queryByLabelText('Password')).not.toBeInTheDocument();
  fireEvent.change(within(dialog).getByLabelText('First name'), { target: { value: 'New' } });
  fireEvent.change(within(dialog).getByLabelText('Last name'), { target: { value: 'Person' } });
  fireEvent.change(within(dialog).getByLabelText('Email'), { target: { value: 'new@greenhillacademy.ac.ug' } });
  await within(dialog).findByRole('option', { name: 'Greenhill International' });
  fireEvent.change(within(dialog).getByLabelText('School (optional)'), { target: { value: '10' } });
  // At least one PMS role is required.
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save user' }));
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('at least one PMS role');
  fireEvent.click(within(dialog).getByLabelText('Approver'));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save user' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add user' })).not.toBeInTheDocument());
  expect(body('POST')).toEqual({
    first_name: 'New', last_name: 'Person', email: 'new@greenhillacademy.ac.ug', role_ids: [4], school: 10,
  });
});

test('edits a user in GreenHill Auth keeping their email and showing their current roles', async () => {
  mockApi('greenhill_auth');
  render(<UsersPermissionsPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Edit user and roles for Amina Nakato' }));
  const dialog = screen.getByRole('dialog', { name: 'Edit user and roles' });
  expect(within(dialog).getByLabelText('Email')).toHaveAttribute('readonly');
  expect(within(dialog).getByLabelText('General User')).toBeChecked();
  fireEvent.click(within(dialog).getByLabelText('Approver'));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save user' }));
  await waitFor(() => expect(vi.mocked(request).mock.calls.some(([, options]) => options?.method === 'PATCH')).toBe(true));
  expect(body('PATCH')).toEqual({ first_name: 'Amina', last_name: 'Nakato', role_ids: [3, 4], school: null });
});

test('manages PMS-only accounts with a username, password and active switch when sign-in is local', async () => {
  mockApi('pms');
  render(<UsersPermissionsPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Add user' }));
  const dialog = screen.getByRole('dialog', { name: 'Add user' });
  expect(within(dialog).getByLabelText('Username')).toBeVisible();
  expect(within(dialog).getByLabelText('Password')).toBeVisible();
  expect(within(dialog).getByLabelText('Account active')).toBeChecked();
  expect(screen.queryByRole('button', { name: /Delete/ })).not.toBeInTheDocument();
});
