import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { request } from '../../api/client.ts';
import { DepartmentHeadProfilePage } from './DepartmentHeadProfilePage.tsx';
import { AccessProvider } from '../../access/AccessContext.tsx';
import { roleProfiles } from '../../access/roleProfiles.ts';

vi.mock('../../api/client.ts', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../api/client.ts')>(),
  request: vi.fn(),
}));

vi.mock('../../components/layout/DepartmentHeadFrame.tsx', () => ({
  DepartmentHeadFrame: ({ children }: { children: React.ReactNode }) => children,
}));

it('loads and saves the signed-in Reviewer profile without caching contact details', async () => {
  const backend = vi.mocked(request);
  const user = {
    username: 'reviewer',
    full_name: 'Anitah Nabbale',
    first_name: 'Anitah',
    last_name: 'Nabbale',
    email: 'head@example.test',
    phone: '+256700000000',
  };
  backend.mockResolvedValueOnce(user).mockResolvedValueOnce({ ...user, phone: '+256700000001' });
  render(
    <AccessProvider value={{ profile: roleProfiles.reviewer, isDevelopmentPreview: false }}>
      <DepartmentHeadProfilePage dark={false} toggleTheme={vi.fn()} />
    </AccessProvider>,
  );

  const phone = await screen.findByDisplayValue(user.phone);
  await userEvent.click(screen.getByRole('button', { name: 'Edit Profile' }));
  await userEvent.clear(phone);
  await userEvent.type(phone, '+256700000001');
  await userEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

  expect(await screen.findByRole('status')).toHaveTextContent('Profile saved.');
  expect(backend.mock.calls.map(([path]) => path)).toEqual(['/api/users/me/', '/api/users/me/']);
  expect(backend.mock.calls[1]?.[1]).toMatchObject({
    method: 'PATCH',
    body: JSON.stringify({
      username: 'reviewer',
      email: 'head@example.test',
      phone: '+256700000001',
      first_name: 'Anitah',
      last_name: 'Nabbale',
    }),
  });
  expect(window.localStorage.getItem('gh-profile')).toBeNull();
});
