import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SupplierRegistrationWorkspace } from './SupplierRegistrationWorkspace.tsx';

describe('SupplierRegistrationWorkspace', () => {
  it('offers neither manual registration nor a locally generated registration link', () => {
    render(<SupplierRegistrationWorkspace onSaved={() => {}} />);

    expect(screen.getByText('Suppliers register by invitation.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /register manually|generate link/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /register|invitation/i })).not.toBeInTheDocument();
  });
});
