import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { CampusAndSectionSettings } from './CampusAndSectionSettings.tsx';
import { ApiError, request } from '../../api/client.ts';

vi.mock('../../api/client.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../api/client.ts')>()),
  request: vi.fn(),
}));

const kibuliSchool = {
  id: 3,
  name: 'Kibuli Primary',
  campusId: 1,
  code: 'KIB-PRI',
  owner: 'Unassigned',
  address: '',
  status: 'Active',
};

test('opens school sections from the table and limits parents to that school', async () => {
  vi.mocked(request).mockImplementation(async (path, options) => {
    if (options?.method === 'POST') return { id: 8, ...JSON.parse(String(options.body)) };
    if (path.includes('/physical-campuses/'))
      return [
        { id: 1, name: 'Kibuli' },
        { id: 2, name: 'Bwate' },
      ];
    return [
      { id: 5, name: 'Lower primary', school: 3, parent: null },
      { id: 6, name: 'Upper primary', school: 4, parent: null },
    ];
  });

  render(
    <CampusAndSectionSettings
      schools={[
        kibuliSchool,
        { ...kibuliSchool, id: 4, name: 'Bwate Primary', campusId: 2, code: 'BWA-PRI' },
      ]}
    />,
  );
  const table = within(screen.getByRole('region', { name: 'Schools' })).getByRole('table');
  const row = within(table).getByRole('row', { name: /Kibuli Primary/ });
  expect(await within(row).findByText('Kibuli', { exact: true })).toBeVisible();
  expect(screen.queryByText('Lower primary')).toBeNull();
  fireEvent.click(within(row).getByRole('button', { name: 'Manage sections for Kibuli Primary' }));

  const sections = screen.getByRole('region', { name: 'Sections for Kibuli Primary' });
  expect(await within(sections).findByText('Lower primary')).toBeVisible();
  expect(within(sections).queryByText('Upper primary')).toBeNull();
  fireEvent.click(within(sections).getByRole('button', { name: 'Add section to Kibuli Primary' }));
  const parent = within(sections).getByLabelText('Parent section');
  expect(within(parent).queryByRole('option', { name: 'Upper primary' })).toBeNull();
  fireEvent.change(parent, { target: { value: '5' } });
  fireEvent.change(within(sections).getByLabelText('Section name'), {
    target: { value: 'Year One' },
  });
  fireEvent.click(within(sections).getByRole('button', { name: 'Save section' }));
  expect(await within(sections).findByText('Year One')).toBeVisible();
  expect(request).toHaveBeenCalledWith('/api/organisation-structure/sections/', {
    method: 'POST',
    body: JSON.stringify({ name: 'Year One', school: 3, parent: 5 }),
  });
});

test('asks for confirmation before deleting a school', async () => {
  const refresh = vi.fn();
  vi.mocked(request).mockImplementation(async (path, options) => {
    if (options?.method === 'DELETE') return undefined as never;
    return [] as never;
  });
  vi.mocked(request).mockClear();

  render(<CampusAndSectionSettings schools={[kibuliSchool]} onSchoolDeleted={refresh} />);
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
  expect(screen.queryByRole('row', { name: /Kibuli Primary/ })).toBeNull();
  expect(request).toHaveBeenCalledWith('/api/organisation-structure/schools/3/', {
    method: 'DELETE',
  });
});

test('offers safe deactivation when linked records prevent permanent school deletion', async () => {
  const refresh = vi.fn();
  vi.mocked(request).mockImplementation(async (path, options) => {
    if (options?.method === 'DELETE' && path.startsWith('/api/organisation-structure/schools/')) {
      throw new ApiError('This school is in use.', 409, { detail: 'This school is in use.' });
    }
    return [] as never;
  });

  render(<CampusAndSectionSettings schools={[kibuliSchool]} onSchoolDeleted={refresh} />);
  const actions = await screen.findByRole('group', { name: 'Actions for Kibuli Primary' });
  fireEvent.click(within(actions).getByRole('button', { name: 'Delete school Kibuli Primary' }));
  const dialog = screen.getByRole('dialog', { name: 'Delete Kibuli Primary?' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete school', exact: true }));

  const deactivate = await within(dialog).findByRole('button', { name: 'Deactivate and keep history' });
  expect(screen.getByRole('alert')).toHaveTextContent('This school is in use.');
  fireEvent.click(deactivate);

  await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
  expect(request).toHaveBeenCalledWith('/api/campuses/3/', { method: 'DELETE' });
  expect(screen.queryByRole('row', { name: /Kibuli Primary/ })).toBeNull();
});

test('paginates the school directory in 20-row pages', () => {
  vi.mocked(request).mockResolvedValue([]);
  const schools = Array.from({ length: 21 }, (_, index) => ({
    ...kibuliSchool,
    id: index + 1,
    name: `School ${index + 1}`,
  }));

  render(<CampusAndSectionSettings schools={schools} />);
  expect(screen.getByText('School 20', { exact: true })).toBeVisible();
  expect(screen.queryByText('School 21', { exact: true })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
  expect(screen.getByText('School 21', { exact: true })).toBeVisible();
  expect(screen.queryByText('School 20', { exact: true })).toBeNull();
});
