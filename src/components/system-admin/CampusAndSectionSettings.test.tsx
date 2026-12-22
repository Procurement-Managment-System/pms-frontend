import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { CampusAndSectionSettings } from './CampusAndSectionSettings.tsx';
import { request } from '../../api/client.ts';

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

test('offers no way to edit or delete a school, since schools come from GreenHill Auth', async () => {
  vi.mocked(request).mockResolvedValue([]);
  render(<CampusAndSectionSettings schools={[kibuliSchool]} />);
  const actions = await screen.findByRole('group', { name: 'Actions for Kibuli Primary' });
  expect(within(actions).queryByRole('button', { name: /Delete school/ })).toBeNull();
  expect(within(actions).queryByRole('button', { name: /Edit school/ })).toBeNull();
  expect(within(actions).getByRole('button', { name: 'View approvers for Kibuli Primary' })).toBeVisible();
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
