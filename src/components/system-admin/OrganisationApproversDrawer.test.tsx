import { render, screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { request } from '../../api/client.ts';
import { OrganisationApproversDrawer } from './OrganisationApproversDrawer.tsx';

vi.mock('../../api/client.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../api/client.ts')>()),
  request: vi.fn(),
}));

test.each([
  { kind: 'schools' as const, name: 'Kibuli Primary' },
  { kind: 'shops' as const, name: 'Uniform Shop' },
])('lists the Auth-linked approvers for $kind without letting admins change them', async ({ kind, name }) => {
  vi.mocked(request).mockResolvedValue([
    { id: 9, name: 'Ada Approver', email: 'ada@example.test' },
    { id: 10, name: 'Ben Approver' },
  ]);

  render(<OrganisationApproversDrawer target={{ kind, name, id: 3 }} onClose={vi.fn()} />);
  const list = await screen.findByRole('list', { name: `Approvers for ${name}` });
  expect(within(list).getAllByRole('listitem')).toHaveLength(2);
  expect(within(list).getByText('Ada Approver')).toBeVisible();
  expect(request).toHaveBeenCalledWith(`/api/organisation-structure/${kind}/3/approvers/`, expect.anything());
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(screen.queryByRole('button', { name: /Save/ })).toBeNull();
});

test('explains that a school with no linked approver cannot take requests', async () => {
  vi.mocked(request).mockResolvedValue([]);
  render(
    <OrganisationApproversDrawer target={{ kind: 'schools', name: 'Kibuli Primary', id: 3 }} onClose={vi.fn()} />,
  );
  expect(await screen.findByText(/No approvers yet/)).toBeVisible();
});
