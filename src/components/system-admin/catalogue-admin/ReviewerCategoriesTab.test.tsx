import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { request } from '../../../api/client.ts';
import { ReviewerCategoriesTab } from './ReviewerCategoriesTab.tsx';

vi.mock('../../../api/client.ts', () => ({ request: vi.fn() }));

test('reviewer categories inherit staff from their shared department', async () => {
  vi.mocked(request).mockImplementation(async (path, options) => {
    if (options?.method === 'POST') {
      return {
        id: 8,
        ...JSON.parse(String(options.body)),
        reviewers: [7],
        reviewer_names: { 7: 'Mina Reviewer' },
      };
    }
    if (path.startsWith('/api/organisation-structure/shared-departments/')) {
      return [{
        id: 3,
        name: 'Digital Transformation',
        reviewer_staff: [7],
        reviewer_names: { 7: 'Mina Reviewer' },
        // Mina from PMS reviewer staff, Otieno from a GreenHill Auth placement.
        eligible_reviewer_names: { 7: 'Mina Reviewer', 9: 'Otieno Placed' },
      }];
    }
    if (path.startsWith('/api/organisation-structure/reviewer-categories/')) {
      return [{
        id: 5,
        name: 'IT and software',
        department: 3,
        reviewers: [7],
        reviewer_names: { 7: 'Mina Reviewer' },
      }];
    }
    return [];
  });

  render(<ReviewerCategoriesTab />);
  expect(await screen.findByRole('row', { name: /IT and software.*Digital Transformation.*Mina Reviewer/ })).toBeVisible();

  fireEvent.click(screen.getByRole('button', { name: 'Add reviewer category' }));
  const drawer = screen.getByRole('dialog', { name: 'Add reviewer category' });
  fireEvent.change(within(drawer).getByLabelText('Category name'), { target: { value: 'Telecommunications and internet' } });
  fireEvent.change(within(drawer).getByLabelText('Shared department'), { target: { value: '3' } });

  expect(await within(drawer).findByText('Mina Reviewer')).toBeVisible();
  expect(within(drawer).getByText('Otieno Placed')).toBeVisible();
  expect(within(drawer).queryByLabelText('Add reviewer')).not.toBeInTheDocument();
  fireEvent.click(within(drawer).getByRole('button', { name: 'Save category' }));

  expect(await screen.findByRole('row', { name: /Telecommunications and internet.*Digital Transformation.*Mina Reviewer/ })).toBeVisible();
  expect(request).toHaveBeenCalledWith('/api/organisation-structure/reviewer-categories/', {
    method: 'POST',
    body: JSON.stringify({ name: 'Telecommunications and internet', department: 3 }),
  });
});
