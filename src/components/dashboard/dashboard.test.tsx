import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LuUsers } from 'react-icons/lu';
import { describe, expect, it, vi } from 'vitest';
import { expectNoA11yViolations } from '../../test/a11y.ts';
import { DashboardPanel, PanelLink } from './DashboardPanel.tsx';
import { StatCard } from './StatCard.tsx';

describe('DashboardPanel', () => {
  it('is a region named by its title, with a description and an action', async () => {
    const onClick = vi.fn();
    const { container } = render(
      <DashboardPanel
        title="Recent requests"
        description="Last five"
        action={<PanelLink onClick={onClick} />}
      >
        <p>Rows</p>
      </DashboardPanel>,
    );
    expect(screen.getByRole('region', { name: 'Recent requests' })).toBeInTheDocument();
    expect(screen.getByText('Last five')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'View all' }));
    expect(onClick).toHaveBeenCalledOnce();
    await expectNoA11yViolations(container);
  });

  it('hides the View all link when there is nowhere to go', () => {
    render(
      <DashboardPanel title="Tasks" action={<PanelLink />}>
        x
      </DashboardPanel>,
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('StatCard', () => {
  it('shows a figure in the role overview look, clickable when it leads somewhere', async () => {
    const onClick = vi.fn();
    render(
      <StatCard
        label="Pending"
        value="4"
        detail="Awaiting review"
        icon={LuUsers}
        onClick={onClick}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: /Pending/ }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('shows a figure in the workspace look', () => {
    render(
      <StatCard
        look="tinted"
        label="Total users"
        value={12}
        detail="All accounts"
        colour="purple"
        icon={LuUsers}
      />,
    );
    expect(screen.getByText('Total users').closest('article')).toHaveClass('metric-card', 'purple');
    expect(screen.getByText('12')).toBeInTheDocument();
  });
});
