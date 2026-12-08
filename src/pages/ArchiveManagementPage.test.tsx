import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { archiveApi, type ArchivedRequisition, type RetentionPolicy } from '../api/configuration/archive.ts';
import { ArchiveManagementPage } from './ArchiveManagementPage.tsx';

const policy = { id: 1, retention_years: 1, is_active: true, record_type: 'requisitions.requisition', record_type_display: 'Requisitions', description: '' } satisfies RetentionPolicy;
const record = { id: 8, title: 'Cleaning supplies', status: 'VERIFIED', status_display: 'Verified', eligible: true, retention_years: 1 } as ArchivedRequisition;

describe('Archive management', () => {
  beforeEach(() => {
    vi.spyOn(archiveApi, 'documents').mockResolvedValue([]);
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

<<<<<<< HEAD
  it('directs administrators to System Settings when no retention policy exists', async () => {
    vi.mocked(archiveApi.policies).mockResolvedValue([]);
    render(<ArchiveManagementPage />);
    await screen.findByText('Cleaning supplies');
    expect(screen.getByText('Add rules in System Settings → Archive & retention.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Set requisition period' })).not.toBeInTheDocument();
=======
  it('directs policy configuration to System Settings when no rule exists', async () => {
    vi.mocked(archiveApi.policies).mockResolvedValue([]);
    const configureRules = vi.fn();
    render(<ArchiveManagementPage onConfigureRules={configureRules} />);
    expect(await screen.findByText(/Add rules in System Settings/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Manage rules in System Settings' }));
    expect(configureRules).toHaveBeenCalledOnce();
>>>>>>> 132062c70c28d13fc1731cf6a3e2c29d88d10593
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
