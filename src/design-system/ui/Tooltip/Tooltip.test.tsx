import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LuInfo } from 'react-icons/lu';
import { describe, expect, it } from 'vitest';
import { expectNoA11yViolations } from '../../../test/a11y.ts';
import { IconButton } from '../IconButton/index.ts';
import { Tooltip } from './Tooltip.tsx';

function Example() {
  return (
    <Tooltip content="Committed amounts are reserved by approved requisitions.">
      <IconButton icon={<LuInfo />} aria-label="About committed amounts" />
    </Tooltip>
  );
}

describe('Tooltip', () => {
  it('appears on keyboard focus and describes the trigger', async () => {
    render(<Example />);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    await userEvent.tab();
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    expect(screen.getByRole('button')).toHaveAccessibleDescription(
      'Committed amounts are reserved by approved requisitions.',
    );
  });

  it('appears on hover and hides when the pointer leaves', async () => {
    render(<Example />);
    await userEvent.hover(screen.getByRole('button'));
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    await userEvent.unhover(screen.getByRole('button'));
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('hides on Escape', async () => {
    render(<Example />);
    await userEvent.tab();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('keeps an existing description on the trigger', async () => {
    render(
      <>
        <p id="extra">Extra help</p>
        <Tooltip content="Tip">
          <button type="button" aria-describedby="extra">
            Help
          </button>
        </Tooltip>
      </>,
    );
    await userEvent.tab();
    expect(screen.getByRole('button')).toHaveAccessibleDescription('Extra help Tip');
  });

  it('has no accessibility violations while shown', async () => {
    const { container } = render(<Example />);
    await userEvent.tab();
    await expectNoA11yViolations(container);
  });
});
