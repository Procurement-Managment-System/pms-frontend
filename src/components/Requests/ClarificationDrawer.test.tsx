import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn(), reply: vi.fn() }));
vi.mock('../../api/requisitions/clarifications.ts', () => ({ clarificationsApi: api }));
import { ClarificationDrawer } from './ClarificationDrawer.tsx';

const thread = {
  id: 9, author: 1, author_name: 'General Tester', body: 'Which laptop?', created_at: '2026-12-16T08:00:00Z',
  team: 'technical', team_name: 'Technical Team', requisition: 4, requisition_title: 'Laptops',
  items: [{ id: 1, name: 'Laptop', quantity: 2, unit: 'Each', specification: '' }], replies: [],
};

it('shows the question with its items and sends a reply', async () => {
  api.get.mockResolvedValue(thread);
  api.reply.mockResolvedValue({
    ...thread,
    replies: [{ id: 10, author: 2, author_name: 'Expert', body: '16GB model', created_at: '2026-12-16T09:00:00Z' }],
  });
  render(<ClarificationDrawer id={9} onClose={vi.fn()} />);
  expect(await screen.findByText('Which laptop?')).toBeVisible();
  expect(screen.getByText(/Laptop · 2 Each/)).toBeVisible();
  await userEvent.type(screen.getByLabelText('Reply'), ' 16GB model ');
  await userEvent.click(screen.getByRole('button', { name: 'Send reply' }));
  expect(api.reply).toHaveBeenCalledWith(9, '16GB model');
  expect(await screen.findByText('16GB model')).toBeVisible();
  expect(screen.getByLabelText('Reply')).toHaveValue('');
});

it('keeps the typed reply when sending fails', async () => {
  api.get.mockResolvedValue(thread);
  api.reply.mockRejectedValue(new Error('Network down'));
  render(<ClarificationDrawer id={9} onClose={vi.fn()} />);
  await userEvent.type(await screen.findByLabelText('Reply'), 'Use 16GB');
  await userEvent.click(screen.getByRole('button', { name: 'Send reply' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Network down');
  expect(screen.getByLabelText('Reply')).toHaveValue('Use 16GB');
});
