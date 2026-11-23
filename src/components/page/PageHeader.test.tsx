import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PageHeader } from './PageHeader.tsx';

describe('PageHeader', () => {
  it('shows the breadcrumb, a level-one title, the description and actions', () => {
    render(
      <PageHeader
        eyebrow="Home / Orders"
        title="Purchase orders"
        description="Sign and track orders."
        actions={<button type="button">Export</button>}
      />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Purchase orders' })).toBeInTheDocument();
    expect(screen.getByText('Home / Orders')).toBeInTheDocument();
    expect(screen.getByText('Sign and track orders.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export' })).toBeInTheDocument();
  });

  it('offers a back link', async () => {
    const onClick = vi.fn();
    render(<PageHeader title="Order PO-12" back={{ label: 'Purchase orders', onClick }} />);
    await userEvent.click(screen.getByRole('button', { name: 'Purchase orders' }));
    expect(onClick).toHaveBeenCalledOnce();
  });
});
