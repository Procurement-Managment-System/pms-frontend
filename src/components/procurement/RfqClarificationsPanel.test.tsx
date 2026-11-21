import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RfqClarificationsPanel } from './RfqClarificationsPanel.tsx';

const solicitationsApi = vi.hoisted(() => ({ clarifications: vi.fn(), respondToClarification: vi.fn() }));
vi.mock('../../api/procurement/solicitations.ts', () => ({ solicitationsApi }));

const question = { id: 7, question: 'Can we deliver in two batches?', asked_at: '2026-11-18T09:00:00Z', answer: '', answered_at: null, published_at: null, shared_with_all_invitees: false };
const answered = { id: 8, question: 'Is VAT included?', asked_at: '2026-11-17T09:00:00Z', answer: 'Yes, quote VAT inclusive.', answered_at: '2026-11-17T12:00:00Z', published_at: '2026-11-17T12:00:00Z', shared_with_all_invitees: true };

describe('RfqClarificationsPanel', () => {
  beforeEach(() => {
    solicitationsApi.clarifications.mockReset().mockResolvedValue([answered, question]);
    solicitationsApi.respondToClarification.mockReset();
  });

  it('shows answered questions and publishes an answer to everyone invited', async () => {
    solicitationsApi.respondToClarification.mockResolvedValue({ ...question, answer: 'Yes, two batches are fine.', answered_at: '2026-11-21T10:00:00Z', shared_with_all_invitees: true });
    render(<RfqClarificationsPanel solicitationId={5} reference="RFQ-000005" onClose={vi.fn()} />);
    expect(await screen.findByText('Yes, quote VAT inclusive.')).toBeInTheDocument();
    expect(screen.getByText(/1 awaiting an answer/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Publish answer' }));
    expect(screen.getByText('Write an answer before publishing it.')).toBeInTheDocument();
    expect(solicitationsApi.respondToClarification).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText('Your answer'), 'Yes, two batches are fine.');
    await userEvent.click(screen.getByLabelText(/Share the question and answer/));
    await userEvent.click(screen.getByRole('button', { name: 'Publish answer' }));
    expect(solicitationsApi.respondToClarification).toHaveBeenCalledWith(5, 7, 'Yes, two batches are fine.', true);
    expect(await screen.findByText('Answer published to every invited supplier.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publish answer' })).not.toBeInTheDocument();
  });
});
