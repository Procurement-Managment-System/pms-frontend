import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DelegationFormDialog } from './DelegationFormDialog.tsx';

const { requestMock } = vi.hoisted(() => ({ requestMock: vi.fn() }));
vi.mock('../../api/client.ts', () => ({ request: requestMock }));

describe('DelegationFormDialog', () => {
  beforeEach(() => {
    requestMock.mockReset();
    requestMock.mockResolvedValueOnce({
      results: [
        { id: 11, full_name: 'Alex CFO' },
        { id: 12, full_name: 'Casey Delegate' },
      ],
    });
  });

  it('submits the serializer fields expected by the delegation API', async () => {
    requestMock.mockResolvedValueOnce({});
    render(<DelegationFormDialog onClose={vi.fn()} />);

    fireEvent.change(await screen.findByLabelText('Delegating user'), {
      target: { value: '11' },
    });
    fireEvent.change(screen.getByLabelText('Covering user'), {
      target: { value: '12' },
    });
    fireEvent.change(screen.getByLabelText('Reason for delegation'), {
      target: { value: 'Cover approvals during leave' },
    });
    fireEvent.change(screen.getByLabelText('Start date'), {
      target: { value: '2026-12-01' },
    });
    fireEvent.change(screen.getByLabelText('End date'), {
      target: { value: '2026-12-10' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save delegation' }));

    await waitFor(() => expect(requestMock).toHaveBeenCalledTimes(2));
    expect(requestMock).toHaveBeenLastCalledWith('/api/delegations/', {
      method: 'POST',
      body: JSON.stringify({
        delegator: 11,
        delegate: 12,
        reason: 'Cover approvals during leave',
        start_date: '2026-12-01',
        end_date: '2026-12-10',
      }),
    });
    expect(await screen.findByText('Delegation saved successfully.')).toBeInTheDocument();
  });
});
