import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { expectNoA11yViolations } from '../../../test/a11y.ts';
import { Tabs } from './Tabs.tsx';

function Harness() {
  const [value, setValue] = useState('details');
  return (
    <Tabs
      label="Requisition sections"
      value={value}
      onValueChange={setValue}
      items={[
        { value: 'details', label: 'Details', content: <p>Details panel</p> },
        { value: 'items', label: 'Items', count: 3, content: <p>Items panel</p> },
        { value: 'locked', label: 'Audit', disabled: true, content: <p>Audit panel</p> },
        { value: 'activity', label: 'Activity', content: <p>Activity panel</p> },
      ]}
    />
  );
}

describe('Tabs', () => {
  it('shows the selected tab and its panel', () => {
    render(<Harness />);
    expect(screen.getByRole('tablist', { name: 'Requisition sections' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Details' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: 'Details' })).toHaveTextContent('Details panel');
  });

  it('switches on click', async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole('tab', { name: /Items/ }));
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Items panel');
  });

  it('moves with the arrow keys, skipping disabled tabs, and wraps around', async () => {
    render(<Harness />);
    screen.getByRole('tab', { name: 'Details' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: /Items/ })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Activity' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Details' })).toHaveFocus();
    await userEvent.keyboard('{End}');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Activity panel');
  });

  it('only the selected tab is in the Tab order', () => {
    render(<Harness />);
    expect(screen.getByRole('tab', { name: 'Details' })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('tab', { name: /Items/ })).toHaveAttribute('tabindex', '-1');
  });

  it('has no accessibility violations', async () => {
    const { container } = render(<Harness />);
    await expectNoA11yViolations(container);
  });
});
