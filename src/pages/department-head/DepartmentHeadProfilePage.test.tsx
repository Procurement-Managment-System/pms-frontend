import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { request } from '../../api/client.ts';
import { DepartmentHeadProfilePage } from './DepartmentHeadProfilePage.tsx';

vi.mock('../../api/client.ts', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../api/client.ts')>(),
  request: vi.fn(),
}));

vi.mock('../../components/layout/DepartmentHeadFrame.tsx', () => ({
  DepartmentHeadFrame: ({ children }: { children: React.ReactNode }) => children,
}));

it('loads and saves the signed-in Department Head profile without caching contact details', async () => {
  const backend = vi.mocked(request);
  const user = {
    username: 'head',
    full_name: 'Department Head',
    first_name: 'Department',
    last_name: 'Head',
    email: 'head@example.test',
    phone: '+256700000000',
  };
  backend.mockResolvedValueOnce(user).mockResolvedValueOnce({ ...user, phone: '+256700000001' });
  render(<DepartmentHeadProfilePage dark={false} toggleTheme={vi.fn()} />);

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
      username: 'head',
      email: 'head@example.test',
      phone: '+256700000001',
      first_name: 'Department',
      last_name: 'Head',
    }),
  });
  expect(window.localStorage.getItem('gh-profile')).toBeNull();
});
