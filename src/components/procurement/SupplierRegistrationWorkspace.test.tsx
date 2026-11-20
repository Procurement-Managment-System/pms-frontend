import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SupplierRegistrationWorkspace } from './SupplierRegistrationWorkspace.tsx';

const request = vi.hoisted(() => vi.fn());
vi.mock('../../api/client.ts', () => ({ request }));

describe('SupplierRegistrationWorkspace', () => {
  beforeEach(() => request.mockReset());

  it('checks the manual registration before sending it', async () => {
    const onSaved = vi.fn();
    request.mockResolvedValue({});
    render(<SupplierRegistrationWorkspace onSaved={onSaved} />);
    await userEvent.click(screen.getByRole('button', { name: /Register Manually/ }));
    await userEvent.type(screen.getByLabelText(/Phone/), 'call me');
    await userEvent.click(screen.getByRole('button', { name: 'Register Supplier' }));

    expect(request).not.toHaveBeenCalled();
    expect(screen.getByText('Enter the company name.')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid phone number.')).toBeInTheDocument();
    expect(screen.getByLabelText(/Company name/)).toHaveFocus();
    expect(screen.getByLabelText(/Company name/)).toHaveAttribute('aria-invalid', 'true');

    await userEvent.type(screen.getByLabelText(/Company name/), 'Brightline Ltd');
    await userEvent.type(screen.getByLabelText(/^Email/), 'sales@brightline.co.ug');
    await userEvent.clear(screen.getByLabelText(/Phone/));
    await userEvent.click(screen.getByRole('button', { name: 'Register Supplier' }));

    expect(request).toHaveBeenCalledWith(
      '/api/suppliers/',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(JSON.parse(request.mock.calls[0][1].body)).toMatchObject({
      name: 'Brightline Ltd',
      email: 'sales@brightline.co.ug',
    });
    expect(await screen.findByText('Supplier registered successfully.')).toBeInTheDocument();
    expect(onSaved).toHaveBeenCalled();
  });

  it('asks for a valid email before an invitation', async () => {
    render(<SupplierRegistrationWorkspace onSaved={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: /Invite Supplier/ }));
    await userEvent.type(screen.getByLabelText(/Supplier email/), 'not-an-email');
    await userEvent.click(screen.getByRole('button', { name: 'Send Invitation' }));
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument();
  });
});
