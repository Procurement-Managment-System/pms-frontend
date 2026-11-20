import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { request } from '../../api/client.ts';
import { OrganisationUpload } from './OrganisationUpload.tsx';

vi.mock('../../api/client.ts', () => ({ request: vi.fn() }));

it('removes a preview without submitting and can preview a replacement', async () => {
  vi.mocked(request).mockResolvedValueOnce({ schools: [{ id: 1, name: 'Nursery' }], departments: [], owners: [] })
    .mockResolvedValueOnce({ rows: [{ department: 'Health', cost_centre: '', owner: '', head: '', description: '', school: 'Nursery', skip_reason: '' }] })
    .mockResolvedValueOnce({ rows: [{ department: 'Teaching', cost_centre: '', owner: '', head: '', description: '', school: 'Nursery', skip_reason: '' }] });
  render(<OrganisationUpload onSubmitted={() => {}} />);
  await screen.findByRole('option', { name: 'Nursery' });
  await waitFor(() => expect(screen.getByLabelText('School')).toBeEnabled());
  fireEvent.change(screen.getByLabelText('School'), { target: { value: '1' } });
  const input = screen.getByLabelText('Choose departments or cost centres document');
  fireEvent.change(input, { target: { files: [new File(['Department\nHealth'], 'first.csv')] } });
  expect(await screen.findByText('Health')).toBeInTheDocument();
  const openChooser = vi.spyOn(input, 'click').mockImplementation(() => {});
  fireEvent.click(screen.getByRole('button', { name: 'Replace document' }));
  expect(openChooser).toHaveBeenCalledOnce();
  fireEvent.change(input, { target: { files: [new File(['Department\nTeaching'], 'second.csv')] } });
  expect(await screen.findByText('Teaching')).toBeInTheDocument();
  expect(screen.queryByText('Health')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Remove document' }));
  expect(screen.queryByText('Teaching')).not.toBeInTheDocument();
  expect(screen.queryByText('second.csv')).not.toBeInTheDocument();
  expect(vi.mocked(request)).toHaveBeenCalledTimes(3);
});
