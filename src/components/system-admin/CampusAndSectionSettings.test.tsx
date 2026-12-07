import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { CampusAndSectionSettings } from './CampusAndSectionSettings.tsx';
import { request } from '../../api/client.ts';

vi.mock('../../api/client.ts', () => ({ request: vi.fn() }));

test('shows schools under their campuses and adds sections to the selected school', async () => {
  vi.mocked(request).mockImplementation(async (path, options) => {
    if (options?.method === 'POST') {
      return { id: 8, ...JSON.parse(String(options.body)) };
    }
    if (path.includes('/physical-campuses/'))
      return [
        { id: 1, name: 'Kibuli' },
        { id: 2, name: 'Bwate' },
      ];
    if (path.includes('/schools/'))
      return [
        { id: 3, name: 'Kibuli Primary', physical_campus: 1, school_type: 'primary' },
        { id: 4, name: 'Bwate Primary', physical_campus: 2, school_type: 'primary' },
      ];
    return [
      { id: 5, name: 'Lower primary', school: 3, parent: null },
      { id: 6, name: 'Upper primary', school: 4, parent: null },
    ];
  });

  render(<CampusAndSectionSettings schoolDetails={() => null} />);
  await screen.findByRole('heading', { name: 'Kibuli Primary' });
  const kibuli = screen.getByRole('heading', { name: 'Kibuli' }).closest('section')!;
  const bwate = screen.getByRole('heading', { name: 'Bwate' }).closest('section')!;
  expect(within(kibuli).getByText('Lower primary')).toBeVisible();
  expect(within(bwate).getByText('Upper primary')).toBeVisible();
  expect(within(kibuli).queryByRole('heading', { name: 'Bwate Primary' })).toBeNull();

  fireEvent.click(within(kibuli).getByRole('button', { name: 'Add section to Kibuli Primary' }));
  const parent = within(kibuli).getByLabelText('Parent section');
  expect(within(parent).queryByRole('option', { name: 'Upper primary' })).toBeNull();
  fireEvent.change(parent, { target: { value: '5' } });
  fireEvent.change(within(kibuli).getByLabelText('Section name'), {
    target: { value: 'Year One' },
  });
  fireEvent.click(within(kibuli).getByRole('button', { name: 'Save section' }));
  expect(await within(kibuli).findByText('Year One')).toBeVisible();
  expect(request).toHaveBeenCalledWith('/api/organisation-structure/sections/', {
    method: 'POST',
    body: JSON.stringify({ name: 'Year One', school: 3, parent: 5 }),
  });
});

test('asks for confirmation before deleting a school', async () => {
  const refresh = vi.fn();
  vi.mocked(request).mockImplementation(async (path, options) => {
    if (options?.method === 'DELETE') return undefined as never;
    if (path.includes('/schools/'))
      return [
        { id: 3, name: 'Kibuli Primary', physical_campus: null, school_type: 'primary' },
      ] as never;
    return [] as never;
  });
  vi.mocked(request).mockClear();

  render(<CampusAndSectionSettings schoolDetails={() => null} onSchoolDeleted={refresh} />);
  const actions = await screen.findByRole('group', { name: 'Actions for Kibuli Primary' });
  const deleteButton = within(actions).getByRole('button', {
    name: 'Delete school Kibuli Primary',
  });
  expect(deleteButton.textContent).toBe('');
  fireEvent.click(deleteButton);
  const dialog = screen.getByRole('dialog', { name: 'Delete Kibuli Primary?' });
  expect(request).not.toHaveBeenCalledWith('/api/organisation-structure/schools/3/', {
    method: 'DELETE',
  });

  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete school', exact: true }));
  await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
  expect(screen.queryByRole('heading', { name: 'Kibuli Primary' })).toBeNull();
  expect(request).toHaveBeenCalledWith('/api/organisation-structure/schools/3/', {
    method: 'DELETE',
  });
});
