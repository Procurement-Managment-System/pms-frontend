import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NavigationSearch } from './NavigationSearch.tsx';

afterEach(cleanup);
const items = [
  { label: 'Users & permissions', destination: 'Users & Permissions' },
  { label: 'Organisations', destination: 'Organisations' },
];

describe('Navigation search', () => {
  it('finds allowed pages and opens a selected result', async () => {
    const navigate = vi.fn();
    render(<NavigationSearch items={items} onNavigate={navigate} />);
    await userEvent.type(screen.getByRole('searchbox'), 'users');
    expect(screen.queryByRole('button', { name: 'Organisations' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Users & permissions' }));
    expect(navigate).toHaveBeenCalledWith('Users & Permissions');
    expect(screen.getByRole('searchbox')).toHaveValue('');
  });

  it('supports Enter, Escape, clear, and an empty search result', async () => {
    const navigate = vi.fn();
    render(<NavigationSearch items={items} onNavigate={navigate} />);
    const search = screen.getByRole('searchbox');
    await userEvent.type(search, 'organisation{Enter}');
    expect(navigate).toHaveBeenCalledWith('Organisations');
    await userEvent.type(search, 'unknown');
    expect(screen.getByRole('status')).toHaveTextContent('No matching pages.');
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear page search' }));
    expect(search).toHaveValue('');
  });
});
