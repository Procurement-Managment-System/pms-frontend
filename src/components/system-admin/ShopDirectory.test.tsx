import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { request } from '../../api/client.ts';
import { ShopDirectory } from './ShopDirectory.tsx';

vi.mock('../../api/client.ts', () => ({ request: vi.fn() }));

test('registers a shop from the directory with an optional campus', async () => {
  vi.mocked(request).mockImplementation(async (path, options) => {
    if (options?.method === 'POST') return { id: 1, ...JSON.parse(String(options.body)) };
    if (path.includes('physical-campuses')) return [{ id: 3, name: 'Kibuli' }];
    return [];
  });

  render(<ShopDirectory />);
  await screen.findByText('No shops registered');
  fireEvent.click(screen.getByRole('button', { name: 'Add shop' }));
  const dialog = screen.getByRole('dialog', { name: 'Register shop' });
  fireEvent.change(within(dialog).getByLabelText('Shop name'), { target: { value: 'Shop A' } });
  fireEvent.change(within(dialog).getByLabelText('Campus'), { target: { value: '3' } });
  // Reviewers come from GreenHill Auth, so the form offers no picker.
  expect(within(dialog).queryByRole('checkbox')).toBeNull();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save shop' }));

  expect(await screen.findByRole('row', { name: /Shop A.*Kibuli/ })).toBeVisible();
  expect(request).toHaveBeenCalledWith('/api/organisation-structure/shops/', {
    method: 'POST',
    body: JSON.stringify({ name: 'Shop A', physical_campus: 3 }),
  });
});

test('shows Auth-linked reviewers and approvers read-only', async () => {
  vi.mocked(request).mockImplementation(async (path) => {
    if (path.includes('physical-campuses')) return [];
    return [
      {
        id: 1,
        name: 'Cafe',
        physical_campus: null,
        reviewers: [{ id: 7, name: 'Rita Reviewer' }],
        approvers: [{ id: 8, name: 'Ada Approver' }],
      },
    ];
  });
  render(<ShopDirectory />);
  const row = await screen.findByRole('row', { name: /Cafe/ });
  expect(within(row).getByText('Rita Reviewer')).toBeVisible();
  expect(within(row).getByText('Ada Approver')).toBeVisible();
});
