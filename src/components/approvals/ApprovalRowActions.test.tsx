import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApprovalRowActions } from './ApprovalRowActions.tsx';

describe('ApprovalRowActions', () => {
  it('shows view, approve, reject and return icons named for the request', async () => {
    const view = vi.fn();
    const approve = vi.fn();
    const reject = vi.fn();
    const returnForRevision = vi.fn();
    render(
      <ApprovalRowActions
        reference="PR-0012"
        view={{ onClick: view }}
        approve={{ onClick: approve }}
        reject={{ onClick: reject }}
        returnForRevision={{ onClick: returnForRevision }}
      />,
    );
    expect(screen.getByRole('group', { name: 'Actions for PR-0012' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'View PR-0012' }));
    await userEvent.click(screen.getByRole('button', { name: 'Approve PR-0012' }));
    await userEvent.click(screen.getByRole('button', { name: 'Reject PR-0012' }));
    await userEvent.click(screen.getByRole('button', { name: 'Return PR-0012' }));
    expect(view).toHaveBeenCalledTimes(1);
    expect(approve).toHaveBeenCalledTimes(1);
    expect(reject).toHaveBeenCalledTimes(1);
    expect(returnForRevision).toHaveBeenCalledTimes(1);
  });

  it('leaves out the actions it is not given', () => {
    render(<ApprovalRowActions reference="PR-0001" view={{ onClick: () => {} }} />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /Approve/ })).not.toBeInTheDocument();
  });

  it('names each action in a tooltip on hover or focus', async () => {
    render(
      <ApprovalRowActions
        reference="PR-0002"
        approve={{ onClick: () => {}, hint: 'This request exceeds the available budget.' }}
      />,
    );
    await userEvent.hover(screen.getByRole('button', { name: 'Approve PR-0002' }));
    expect(screen.getByRole('tooltip')).toHaveTextContent(
      'This request exceeds the available budget.',
    );
  });

  it('keeps an unavailable action focusable with its reason, but does nothing on click', async () => {
    const onClick = vi.fn();
    render(
      <ApprovalRowActions
        reference="PR-0003"
        returnLabel="Return for clarification"
        returnForRevision={{ unavailable: true, hint: 'Not available to the Board yet', onClick }}
      />,
    );
    const button = screen.getByRole('button', { name: 'Return for clarification PR-0003' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toBeEnabled();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
    expect(screen.getByRole('tooltip')).toHaveTextContent('Not available to the Board yet');
  });

  it('disables actions while a decision is being saved', () => {
    render(
      <ApprovalRowActions reference="PR-0004" approve={{ disabled: true, onClick: () => {} }} />,
    );
    expect(screen.getByRole('button', { name: 'Approve PR-0004' })).toBeDisabled();
  });
});
