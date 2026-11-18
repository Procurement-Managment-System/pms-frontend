import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { expectNoA11yViolations } from '../../test/a11y.ts';
import { Card } from './Card.tsx';

describe('Card', () => {
  it('renders its title as a heading and its content', () => {
    render(
      <Card title="Pending approvals" titleId="pending-title">
        <p>3 requests</p>
      </Card>,
    );

    expect(screen.getByRole('heading', { name: 'Pending approvals' })).toBeInTheDocument();
    expect(screen.getByText('3 requests')).toBeInTheDocument();
  });

  it('is labelled by its title when a titleId is given', () => {
    render(
      <Card title="Budget" titleId="budget-title">
        <p>Content</p>
      </Card>,
    );

    expect(screen.getByRole('region', { name: 'Budget' })).toBeInTheDocument();
  });

  it('renders the action slot', () => {
    render(
      <Card title="Orders" action={<button type="button">View all</button>}>
        <p>Content</p>
      </Card>,
    );

    expect(screen.getByRole('button', { name: 'View all' })).toBeInTheDocument();
  });

  it('has no accessibility violations', async () => {
    const { container } = render(
      <Card title="Recent activity" titleId="activity-title">
        <p>Nothing yet</p>
      </Card>,
    );

    await expectNoA11yViolations(container);
  });
});
