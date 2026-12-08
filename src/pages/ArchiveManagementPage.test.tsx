import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { archiveApi, type ArchivedRequisition, type RetentionPolicy } from '../api/configuration/archive.ts';
import { ArchiveManagementPage } from './ArchiveManagementPage.tsx';

const policy = { id: 1, retention_days: 30, is_active: true, record_type: 'requisitions.requisition', record_type_display: 'Requisitions', description: '' } satisfies RetentionPolicy;
const record = { id: 8, title: 'Cleaning supplies', status: 'VERIFIED', status_display: 'Verified', eligible: true, retention_days: 30 } as ArchivedRequisition;

describe('Archive management', () => {
  beforeEach(() => {
    vi.spyOn(archiveApi, 'eligible').mockResolvedValue([record]);
    vi.spyOn(archiveApi, 'archived').mockResolvedValue([]);
    vi.spyOn(archiveApi, 'policies').mockResolvedValue([policy]);
    vi.spyOn(archiveApi, 'storage').mockResolvedValue({ ready: false, separate_disk: false });
  });

  it('archives through the API and keeps the confirmation after refreshing', async () => {
    const archive = vi.spyOn(archiveApi, 'archive').mockResolvedValue({ ...record, is_archived: true });
    render(<ArchiveManagementPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Archive' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Reason (optional)' }), { target: { value: 'Closed' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm archive' }));
    await waitFor(() => expect(archive).toHaveBeenCalledWith(8, 'Closed'));
    expect(await screen.findByRole('status')).toHaveTextContent('Request archived.');
  });

  it('creates a missing retention policy from the screen', async () => {
    vi.mocked(archiveApi.policies).mockResolvedValue([]);
    const create = vi.spyOn(archiveApi, 'createPolicy').mockResolvedValue(policy);
    render(<ArchiveManagementPage />);
    await screen.findByText('Cleaning supplies');
    fireEvent.click(screen.getByRole('button', { name: 'Set requisition period' }));
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Days' }), { target: { value: '45' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save period' }));
    await waitFor(() => expect(create).toHaveBeenCalledWith(45));
    expect(await screen.findByRole('status')).toHaveTextContent('Retention period saved.');
  });

  it('offers real request statuses and sends the selected filter', async () => {
    render(<ArchiveManagementPage />);
    await screen.findByText('Cleaning supplies');
    const select = screen.getByRole('combobox', { name: 'Workflow status' });
    expect(screen.queryByRole('option', { name: 'Completed' })).not.toBeInTheDocument();
    fireEvent.change(select, { target: { value: 'DELIVERED' } });
    await waitFor(() => expect(archiveApi.eligible).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'DELIVERED' })));
  });
});
