import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { request } from '../../api/client.ts';
import { OrganisationApproversDrawer } from './OrganisationApproversDrawer.tsx';

vi.mock('../../api/client.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../api/client.ts')>()),
  request: vi.fn(),
}));

test.each([
  {
    kind: 'schools' as const,
    name: 'Kibuli Primary',
    field: 'Academic approver',
    initial: { academic_approver: null, non_academic_approver: 9 },
    saved: { academic_approver: 9, non_academic_approver: 9 },
  },
  {
    kind: 'shops' as const,
    name: 'Uniform Shop',
    field: 'Shop services approver',
    initial: { services_approver: null },
    saved: { services_approver: 9 },
  },
])('saves the approver assignments for $kind', async ({ kind, name, field, initial, saved }) => {
  const endpoint = `/api/organisation-structure/${kind}/3/approvers/`;
  const close = vi.fn();
  vi.mocked(request).mockImplementation(async (path, options) => {
    if (path.includes('approver-candidates')) return [{ id: 9, name: 'Eligible approver' }];
    return options?.method === 'PATCH' ? saved : initial;
  });

  render(<OrganisationApproversDrawer target={{ kind, name, id: 3 }} onClose={close} />);
  const picker = await screen.findByLabelText(field);
  await within(picker).findByRole('option', { name: 'Eligible approver' });
  expect(within(picker).getAllByRole('option')).toHaveLength(2);
  fireEvent.change(picker, { target: { value: '9' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save approvers' }));
  await waitFor(() => expect(close).toHaveBeenCalledOnce());
  expect(request).toHaveBeenCalledWith(endpoint, { method: 'PATCH', body: JSON.stringify(saved) });
});
