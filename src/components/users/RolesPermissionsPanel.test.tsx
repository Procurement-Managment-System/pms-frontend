import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { request } from '../../api/client.ts';
import { RolesPermissionsPanel, type RoleCatalogue } from './RolesPermissionsPanel.tsx';

vi.mock('../../api/client.ts', () => ({ request: vi.fn() }));

const catalogue: RoleCatalogue = {
  managed_by: 'greenhill_auth',
  groups: [
    { key: 'requests', name: 'Purchase requests' },
    { key: 'approvals', name: 'Reviews and approvals' },
    { key: 'oversight', name: 'Administration and audit' },
  ],
  permissions: [
    {
      name: 'PMS Request Create',
      code: 'pms.request.create',
      description: 'Raise requests.',
      group: 'requests',
    },
    {
      name: 'Requisition Approve',
      code: 'pms.requisition.approve',
      description: 'Approve requests.',
      group: 'approvals',
    },
    {
      name: 'PMS System Admin',
      code: 'pms.system.admin',
      description: 'Administer PMS.',
      group: 'oversight',
    },
  ],
  roles: [
    {
      id: 10,
      name: 'System Administrator',
      code: 'pms.system_administrator',
      description: '',
      is_active: true,
      permissions: ['PMS Request Create', 'PMS System Admin'],
      user_count: 1,
      built_in: true,
      locked_permissions: ['PMS Request Create', 'PMS System Admin'],
    },
    {
      id: 12,
      name: 'Buyer',
      code: 'pms.buyer',
      description: 'Buys things',
      is_active: true,
      permissions: [],
      user_count: 2,
      built_in: false,
      locked_permissions: [],
    },
  ],
};

function mockApi() {
  vi.mocked(request).mockReset();
  vi.mocked(request).mockImplementation(async (_path, options) => {
    if (options?.method === 'DELETE') return { deleted: true, people_moved: 2 };
    if (options?.method === 'POST') return { id: 12 };
    return catalogue;
  });
}

const call = (method: string) =>
  vi.mocked(request).mock.calls.find(([, options]) => options?.method === method);

test('the administrator role cannot lose its locked permissions', async () => {
  mockApi();
  render(<RolesPermissionsPanel />);
  const admin = await screen.findByLabelText(/Administer PMS/);
  expect(admin).toBeChecked();
  expect(admin).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'Delete role' })).not.toBeInTheDocument();
});

test('ticks a permission for a role and saves it in GreenHill Auth', async () => {
  mockApi();
  render(<RolesPermissionsPanel />);
  fireEvent.click(await screen.findByRole('button', { name: /Buyer/ }));
  const save = screen.getByRole('button', { name: 'Save permissions' });
  expect(save).toBeDisabled();
  fireEvent.click(screen.getByLabelText(/Approve requests/));
  fireEvent.click(save);
  await waitFor(() => expect(call('POST')).toBeDefined());
  expect(call('POST')?.[0]).toBe('/api/roles/permissions/12/');
  expect(JSON.parse(String(call('POST')?.[1]?.body))).toEqual({
    permissions: ['Requisition Approve'],
  });
});

test('deleting a held role first asks where its people go', async () => {
  mockApi();
  render(<RolesPermissionsPanel />);
  fireEvent.click(await screen.findByRole('button', { name: /Buyer/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Delete role' }));
  const dialog = screen.getByRole('dialog', { name: 'Delete Buyer' });
  const confirm = within(dialog).getByRole('button', { name: 'Delete role' });
  expect(confirm).toBeDisabled();
  fireEvent.change(within(dialog).getByLabelText('Move people to role'), {
    target: { value: '10' },
  });
  fireEvent.click(confirm);
  await waitFor(() =>
    expect(call('DELETE')?.[0]).toBe('/api/roles/permissions/12/?reassign_to=10'),
  );
});

test('says where roles live when GreenHill sign-in is off', async () => {
  vi.mocked(request).mockReset();
  vi.mocked(request).mockResolvedValue({ managed_by: 'pms', detail: 'Turn on GreenHill sign-in.' });
  render(<RolesPermissionsPanel />);
  expect(await screen.findByText('Turn on GreenHill sign-in.')).toBeInTheDocument();
});
