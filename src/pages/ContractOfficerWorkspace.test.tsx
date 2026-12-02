import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ContractOfficerWorkspace } from './ContractOfficerWorkspace.tsx';
import { request } from '../api/client.ts';

vi.mock('../api/client.ts', () => ({ request: vi.fn(), download: vi.fn() }));

describe('Contract Officer workspace', () => {
  beforeEach(() => {
    vi.mocked(request).mockReset();
    window.history.replaceState({}, '', '/contract-officer?contractPreview=on');
    HTMLDialogElement.prototype.close = vi.fn();
  });

  it('loads the real contract register even when an old preview link is used', async () => {
    vi.mocked(request).mockResolvedValue([]);
    render(<ContractOfficerWorkspace page="Contract Overview" navigate={vi.fn()} />);
    await waitFor(() =>
      expect(request).toHaveBeenCalledWith('/api/contracts/?page=1', expect.anything()),
    );
    expect(await screen.findByText('No contracts recorded yet.')).toBeInTheDocument();
    expect(screen.queryByText(/sample data/i)).not.toBeInTheDocument();
  });

  it('shows a backend error instead of substituting sample records', async () => {
    vi.mocked(request).mockRejectedValue(new Error('Contract register unavailable'));
    render(<ContractOfficerWorkspace page="Contract Overview" navigate={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Contract register unavailable');
    expect(screen.queryByText(/sample data/i)).not.toBeInTheDocument();
  });

  it('shows one live, searchable contracts table without the removed views', async () => {
    vi.mocked(request).mockResolvedValue([]);
    render(<ContractOfficerWorkspace page="Contracts" navigate={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'Contracts' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'All contracts' })).toBeInTheDocument();
    expect(
      screen.getByRole('searchbox', { name: 'Find a contract, supplier or owner' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Filter contracts by status')).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Contract',
      'Supplier',
      'Value',
      'End date',
      'Next milestone',
      'Status',
    ]);
    expect(
      screen.getByText('No contracts match your search or selected status.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Reviews')).not.toBeInTheDocument();
    expect(screen.queryByText('Lifecycle')).not.toBeInTheDocument();
    expect(screen.queryByText('Service sign-off')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Refresh' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cards' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /new contract|register an agreement/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Contract portfolio')).not.toBeInTheDocument();
    await waitFor(() => expect(request).toHaveBeenCalled());
  });
});
