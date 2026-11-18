import { render, screen } from '@testing-library/react';
import { LuInbox } from 'react-icons/lu';
import { describe, expect, it } from 'vitest';
import { expectNoA11yViolations } from '../../../test/a11y.ts';
import { Button } from '../Button/index.ts';
import { EmptyState } from './EmptyState.tsx';

describe('EmptyState', () => {
  it('shows a heading, description and action', () => {
    render(
      <EmptyState
        icon={<LuInbox />}
        title="No requisitions yet"
        description="Create one to get started."
        action={<Button>New requisition</Button>}
      />,
    );
    expect(
      screen.getByRole('heading', { level: 3, name: 'No requisitions yet' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Create one to get started.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New requisition' })).toBeInTheDocument();
  });

  it('uses the requested heading level', () => {
    render(<EmptyState title="Nothing here" headingLevel={2} />);
    expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument();
  });

  it('has no accessibility violations', async () => {
    const { container } = render(
      <EmptyState icon={<LuInbox />} title="No orders" description="Orders appear here." />,
    );
    await expectNoA11yViolations(container);
  });
});
