import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { request } from '../api/client.ts';
import UsersPermissionsPage from './Users&Permissions.tsx';

vi.mock('../api/client.ts', () => ({ request: vi.fn() }));

test('shows Auth-managed staff details and preserves PMS assignment settings', async () => {
  const person = {
    id: 1,
    username: 'amina',
    full_name: 'Amina',
    first_name: 'Amina',
    last_name: '',
    email: 'amina@example.com',
    roles: ['General User'],
    is_active: true,
    status: 'active',
  };
  const first = {
    id: 1,
    school: 10,
    school_name: 'Primary',
    physical_campus: 5,
    physical_campus_name: 'Kibuli',
    department: 20,
    department_name: 'Operations',
    section: null,
    section_name: '',
    is_primary: true,
  };
  vi.mocked(request).mockImplementation(async (path, options) => {
    if (options?.method === 'PATCH') {
      return {
        id: 1,
        assignments: [
          first,
          {
            id: 2,
            school: null,
            physical_campus: 6,
            physical_campus_name: 'Bwate',
            department: null,
            section: null,
            is_primary: false,
          },
        ],
      };
    }
    if (path === '/api/users/management/')
      return { managed_by: 'greenhill_auth', roles: [{ id: 3, name: 'General User' }] };
    if (path.includes('/api/users/')) return [person];
    if (path.includes('/api/roles/'))
      return [
        { id: 1, name: 'General User' },
        { id: 2, name: 'Finance Officer' },
      ];
    if (path.includes('user-organisation-assignments')) return [{ id: 1, assignments: [first] }];
    if (path.includes('physical-campuses'))
      return [
        { id: 5, name: 'Kibuli' },
        { id: 6, name: 'Bwate' },
      ];
    if (path.includes('/schools/')) return [{ id: 10, name: 'Primary', physical_campus_id: 5 }];
    if (path.includes('/departments/')) return [{ id: 20, name: 'Operations', school_ids: [10] }];
    return [];
  });

  render(<UsersPermissionsPage />);
  expect(await screen.findByRole('heading', { name: 'Staff directory' })).toBeVisible();
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  expect(screen.getByRole('heading', { level: 1, name: 'Users & Permissions' })).toBeVisible();
  expect(await screen.findByText(/Accounts live in GreenHill Auth/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Add user' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Edit user and roles for Amina' })).toBeVisible();
  expect(screen.queryByRole('button', { name: /Delete|Deactivate/ })).not.toBeInTheDocument();

  fireEvent.click(
    screen.getByRole('button', { name: 'Manage PMS assignments for Amina' }),
  );
  const dialog = screen.getByRole('dialog', { name: 'PMS assignments for Amina' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Add assignment' }));
  const second = within(dialog).getByRole('group', { name: 'Assignment 2' });
  await within(second).findByRole('option', { name: 'Bwate' });
  fireEvent.change(within(second).getByRole('combobox', { name: 'Campus' }), {
    target: { value: '6' },
  });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save assignments' }));
  expect(await within(dialog).findByText('Organisation assignments saved.')).toBeVisible();
  const batch = vi
    .mocked(request)
    .mock.calls.find(
      ([path, options]) =>
        path === '/api/user-organisation-assignments/1/' && options?.method === 'PATCH',
    );
  expect(JSON.parse(String(batch?.[1]?.body)).assignments).toEqual([
    { physical_campus: 5, school: 10, department: 20, section: null, is_primary: true },
    { physical_campus: 6, school: null, department: null, section: null, is_primary: false },
  ]);
});
