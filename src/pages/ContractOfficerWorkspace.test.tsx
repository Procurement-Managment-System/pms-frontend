import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

  it('keeps the work queue nonempty when only changes or evidence are pending', async () => {
    const record = {
      id: 35, reference: 'CT-DEMO-35', title: 'Electrical maintenance', supplier: 1,
      supplier_name: 'Fictional services', department: 1, department_name: 'Operations',
      kind: 'SERVICES', value: '250000.00', currency: 'UGX', start_date: '2026-12-01',
      end_date: '2030-12-01', notice_days: 30, description: '', obligations: '',
      status: 'APPROVED', display_status: 'Active', added_by: 'demo',
      created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z',
      pending_changes: 1, pending_evidence: 1,
    };
    vi.mocked(request).mockResolvedValue([record]);
    render(<ContractOfficerWorkspace page="Contract Overview" navigate={vi.fn()} />);
    expect(await screen.findByRole('button', { name: /Review proposed contract changes/ })).toBeVisible();
    expect(screen.getByRole('button', { name: /Review service-delivery evidence/ })).toBeVisible();
    expect(screen.queryByText('No contract actions are waiting.')).not.toBeInTheDocument();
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

  it('shows one Comments column on the live contract list without adding sample rows', async () => {
    vi.mocked(request).mockResolvedValue([]);
    render(
      <ContractOfficerWorkspace
        page="Contracts"
        navigate={vi.fn()}
        readOnly
        showComments
      />,
    );
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Contract', 'Supplier', 'Value', 'End date', 'Next milestone', 'Status', 'Comments',
    ]);
    expect(screen.getByText('No contracts match your search or selected status.')).toBeInTheDocument();
    expect(screen.queryByText(/CT-2026-/)).not.toBeInTheDocument();
    await waitFor(() => expect(request).toHaveBeenCalledWith('/api/contracts/?page=1', expect.anything()));
  });

  it('saves Comments through the contract comments API', async () => {
    const record = {
      id: 12, reference: 'CT-2026-00012', title: 'Maintenance agreement', supplier: 1,
      supplier_name: 'Service supplier', department: 1, department_name: 'Operations',
      kind: 'SERVICES', value: '250000.00', currency: 'UGX', start_date: '2026-12-01',
      end_date: '2027-01-01', notice_days: 30, description: '', obligations: '',
      status: 'PENDING', display_status: 'Pending approval', added_by: 'admin',
      created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z', comments: '',
    };
    vi.mocked(request).mockImplementation(async (url: string) => {
      if (url === '/api/contracts/?page=1') return [record];
      if (url === '/api/contracts/12/comments/')
        return { id: 3, action: 'COMMENT_ADDED', reason: 'Please confirm the renewal date.' };
      return [];
    });
    render(<ContractOfficerWorkspace page="Contracts" navigate={vi.fn()} readOnly showComments />);

    const comment = await screen.findByRole('textbox', { name: 'Comments for CT-2026-00012' });
    fireEvent.change(comment, { target: { value: 'Please confirm the renewal date.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save comment' }));

    await waitFor(() =>
      expect(request).toHaveBeenCalledWith('/api/contracts/12/comments/', {
        method: 'POST',
        body: JSON.stringify({ comment: 'Please confirm the renewal date.' }),
      }),
    );
  });

  it('asks which milestone service evidence covers on a contract prepared from a request', async () => {
    HTMLDialogElement.prototype.showModal = vi.fn();
    window.history.replaceState({}, '', '/contract-register?contractId=2');
    const record = {
      id: 2, reference: 'CT-2026-00002', title: 'Science lab rewiring', requisition: 7, supplier: 1,
      supplier_name: 'Kampala Facility Works', department: 1, department_name: 'ICT', kind: 'SERVICES',
      value: '1900000.00', currency: 'UGX', start_date: '2027-01-04', end_date: '2027-01-22', notice_days: 30,
      description: '', obligations: '', status: 'APPROVED', display_status: 'Scheduled', added_by: 'jemma',
      created_at: '2026-12-08T00:00:00Z', updated_at: '2026-12-08T00:00:00Z',
    };
    const detail = {
      ...record, events: [], documents: [], evidence: [], change_requests: [],
      milestones: [
        { id: 11, title: 'Mobilisation', due_date: '2027-01-06', obligation: '', amount: '570000.00', completed_at: null, completion_notes: '' },
        { id: 12, title: 'Completion', due_date: '2027-01-22', obligation: '', amount: '1330000.00', completed_at: null, completion_notes: '' },
      ],
    };
    vi.mocked(request).mockImplementation(async (url: string) =>
      url.startsWith('/api/contracts/2/') ? detail : url.startsWith('/api/contracts/?') ? [record] : []);
    render(<ContractOfficerWorkspace page="Contracts" navigate={vi.fn()} />);
    // The contract details open in a <dialog>, which jsdom keeps hidden from role queries.
    fireEvent.click(await screen.findByRole('button', { name: 'Service sign-off', hidden: true }));
    fireEvent.click(await screen.findByRole('button', { name: 'Add evidence', hidden: true }));
    const milestone = await screen.findByRole('combobox', { name: /Milestone/, hidden: true });
    expect(milestone).toBeRequired();
    expect(within(milestone).getAllByRole('option', { hidden: true }).map((option) => option.textContent)).toEqual([
      'Choose a milestone', expect.stringContaining('Mobilisation'), expect.stringContaining('Completion'),
    ]);
    fireEvent.change(milestone, { target: { value: '12' } });
    fireEvent.submit(milestone.closest('form') as HTMLFormElement);
    await waitFor(() =>
      expect(request).toHaveBeenCalledWith('/api/contracts/2/evidence/', expect.objectContaining({ method: 'POST' })),
    );
    const call = vi.mocked(request).mock.calls.find(([url]) => url === '/api/contracts/2/evidence/');
    expect((call?.[1]?.body as FormData | undefined)?.get('milestone')).toBe('12');
  });
});
