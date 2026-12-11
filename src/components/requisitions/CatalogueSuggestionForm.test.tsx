import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CatalogueSuggestionForm } from './CatalogueSuggestionForm.tsx';

const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json' },
});

describe('CatalogueSuggestionForm', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('submits a category with multiple items as a catalogue suggestion', async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/api/auth/session/')) return response({ csrfToken: 'test-token' });
      if (url.includes('/api/catalogue/suggestions/') && init?.method === 'POST') {
        return response({
          id: 9,
          submission_type: 'requester_suggestion',
          status: 'Pending',
          rows: [],
          source_name: 'Suggestion: Laboratory equipment',
          review_note: '',
        }, 201);
      }
      return response({ count: 0, next: null, previous: null, results: [] });
    });
    vi.stubGlobal('fetch', fetch);
    const onSubmitted = vi.fn();
    render(<CatalogueSuggestionForm open onClose={vi.fn()} onSubmitted={onSubmitted} />);

    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/Suggested catalogue category/), 'Laboratory equipment');
    await user.type(screen.getByPlaceholderText('e.g. Digital microscope'), 'Digital microscope');
    await user.type(screen.getByPlaceholderText('e.g. Each, box, day'), 'Each');
    await user.click(screen.getByRole('button', { name: 'Add item' }));
    const names = screen.getAllByLabelText('Item name *');
    const units = screen.getAllByLabelText('Unit of measure *');
    await user.type(names[1], 'Prepared slides');
    await user.type(units[1], 'Pack');
    await user.click(screen.getByRole('button', { name: 'Send to Finance' }));

    expect(await screen.findByText(/Suggestion sent to Finance/)).toBeVisible();
    const post = fetch.mock.calls.find(([url, init]) =>
      String(url).includes('/api/catalogue/suggestions/') && init?.method === 'POST');
    expect(post).toBeDefined();
    const payload = JSON.parse(String(post?.[1]?.body));
    expect(payload.category).toBe('Laboratory equipment');
    expect(payload.items).toHaveLength(2);
    expect(payload.items.map((item: { name: string }) => item.name)).toEqual([
      'Digital microscope',
      'Prepared slides',
    ]);
    expect(onSubmitted).toHaveBeenCalledOnce();
  });
});
