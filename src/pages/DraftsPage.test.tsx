import '@testing-library/jest-dom/vitest';
import { beforeEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DraftsPage from './DraftsPage.tsx';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';

vi.mock('../api/requisitions/requisitions.ts', () => ({
  requisitionsApi: { listDrafts: vi.fn(), deleteDraft: vi.fn() },
}));
const records = Array.from({ length: 21 }, (_, index) => ({
  id: index + 1,
  title: `Draft ${index + 1}`,
  status: 'DRAFT',
  request_type: 'goods',
  request_type_display: 'Goods',
  is_emergency: index < 7 && index % 2 === 0,
  items: [{ quantity: 2 }],
  created_at: '2026-11-20T08:00:00Z',
  updated_at: '2026-11-23T08:00:00Z',
})) as RequisitionRecord[];
beforeEach(() => {
  vi.mocked(requisitionsApi.listDrafts).mockResolvedValue(records);
  vi.mocked(requisitionsApi.deleteDraft).mockResolvedValue(undefined);
  vi.spyOn(window, 'confirm').mockReturnValue(true);
});

it('combines urgency and search in the table and returns to page one', async () => {
  const edit = vi.fn();
  render(<DraftsPage onEditDraft={edit} />);
  await screen.findByText('Draft 1');
  await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
  expect(screen.getByText('Draft 21')).toBeVisible();
  await userEvent.selectOptions(
    screen.getByRole('combobox', { name: 'Filter by urgency' }),
    'emergency',
  );
  expect(screen.getByText('Showing 1–4 of 4')).toBeVisible();
  expect(screen.queryByText('Draft 2')).not.toBeInTheDocument();
  await userEvent.type(screen.getByRole('searchbox', { name: 'Search drafts' }), 'DRAFT-0007');
  await userEvent.click(screen.getByRole('button', { name: 'Edit draft 7' }));
  expect(edit).toHaveBeenCalledWith(7);
  await userEvent.selectOptions(
    screen.getByRole('combobox', { name: 'Filter by urgency' }),
    'normal',
  );
  expect(screen.getByText('No drafts match these filters.')).toBeVisible();
}, 10000);

it('opens Submit in review mode without sending or deleting the saved draft', async () => {
  const open = vi.fn();
  render(<DraftsPage onEditDraft={open} />);
  await screen.findByText('Draft 1');
  await userEvent.click(screen.getByRole('button', { name: 'Submit draft 1' }));
  expect(open).toHaveBeenCalledWith(1, 'review');
  expect(requisitionsApi.deleteDraft).not.toHaveBeenCalled();
  expect(window.confirm).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Edit draft 1' })).toBeEnabled();
});

it('keeps Store Manager drafts editable and submittable without an unsupported delete action', async () => {
  render(<DraftsPage onEditDraft={vi.fn()} canDelete={false} />);
  await screen.findByText('Draft 1');
  expect(screen.getByRole('button', { name: 'Edit draft 1' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Submit draft 1' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: 'Delete draft 1' })).not.toBeInTheDocument();
});

it('keeps drafts available when delete fails', async () => {
  vi.mocked(requisitionsApi.deleteDraft).mockRejectedValueOnce(new Error('Unable to delete draft'));
  render(<DraftsPage onEditDraft={vi.fn()} />);
  await screen.findByText('Draft 1');
  await userEvent.click(screen.getByRole('button', { name: 'Delete draft 1' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Unable to delete draft');
  expect(screen.getByRole('button', { name: 'Edit draft 1' })).toBeEnabled();
});

it('keeps delete confirmation and clamps the last page after deleting its only row', async () => {
  vi.mocked(requisitionsApi.listDrafts).mockResolvedValue(records);
  vi.mocked(requisitionsApi.deleteDraft).mockImplementation(async () => {
    vi.mocked(requisitionsApi.listDrafts).mockResolvedValue(records.slice(0, 20));
  });
  render(<DraftsPage onEditDraft={vi.fn()} />);
  await screen.findByText('Draft 1');
  await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
  vi.mocked(window.confirm).mockReturnValueOnce(false);
  await userEvent.click(screen.getByRole('button', { name: 'Delete draft 21' }));
  expect(requisitionsApi.deleteDraft).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Delete draft 21' }));
  await waitFor(() => expect(screen.getByText('Showing 1–20 of 20')).toBeVisible());
  expect(requisitionsApi.deleteDraft).toHaveBeenCalledWith(21);
  expect(screen.getByText('Draft 1')).toBeVisible();
});

it('retries loading without bringing back the removed upper filters or calendar', async () => {
  vi.mocked(requisitionsApi.listDrafts).mockRejectedValueOnce(new Error('Drafts unavailable'));
  render(<DraftsPage onEditDraft={vi.fn()} />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Drafts unavailable');
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await screen.findByText('Draft 1');
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  expect(screen.queryByLabelText('From date')).not.toBeInTheDocument();
  expect(screen.queryByText('Total drafts')).not.toBeInTheDocument();
});
