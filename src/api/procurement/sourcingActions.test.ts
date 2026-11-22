import { beforeEach, describe, expect, it, vi } from 'vitest';
import { request } from '../client.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';
import { awardsApi } from './awards.ts';
import { solicitationsApi } from './solicitations.ts';

vi.mock('../client.ts', () => ({ request: vi.fn(), requestWithoutAuth: vi.fn(), download: vi.fn() }));
vi.mock('../../hooks/useApiCollection.ts', () => ({ listRecords: vi.fn() }));

describe('award and sourcing action endpoints', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lists, drafts and finalizes awards under the solicitation', async () => {
    vi.mocked(listRecords).mockResolvedValue([]);
    vi.mocked(request).mockResolvedValue({ id: 9 });
    await awardsApi.list(5);
    await awardsApi.create(5, { winning_quote: 12, bid_evaluation: 3, justification: 'Best value' });
    await awardsApi.finalize(5, 9);

    expect(listRecords).toHaveBeenCalledWith('/api/requisitions/solicitations/5/awards/', undefined);
    expect(request).toHaveBeenNthCalledWith(1, '/api/requisitions/solicitations/5/awards/', {
      method: 'POST',
      body: JSON.stringify({ winning_quote: 12, bid_evaluation: 3, justification: 'Best value' }),
    });
    expect(request).toHaveBeenNthCalledWith(2, '/api/requisitions/solicitations/5/awards/9/finalize/', { method: 'POST' });
  });

  it('starts evaluation and answers supplier clarifications', async () => {
    vi.mocked(request).mockResolvedValue({ changed: 2 });
    vi.mocked(listRecords).mockResolvedValue([]);
    await solicitationsApi.startEvaluation(5);
    await solicitationsApi.clarifications(5);
    await solicitationsApi.respondToClarification(5, 7, 'Yes, partial delivery is allowed.', true);

    expect(request).toHaveBeenNthCalledWith(1, '/api/requisitions/solicitations/5/start-evaluation/', { method: 'POST' });
    expect(listRecords).toHaveBeenCalledWith('/api/requisitions/solicitations/5/clarifications/', undefined);
    expect(request).toHaveBeenNthCalledWith(2, '/api/requisitions/solicitations/5/clarifications/7/respond/', {
      method: 'PATCH',
      body: JSON.stringify({ answer: 'Yes, partial delivery is allowed.', shared_with_all_invitees: true }),
    });
  });
});
