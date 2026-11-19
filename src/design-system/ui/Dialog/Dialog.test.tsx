import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { expectNoA11yViolations } from '../../../test/a11y.ts';
import { Button } from '../Button/index.ts';
import { Dialog } from './Dialog.tsx';

function Harness({
  onClose = () => {},
  closeOnBackdrop,
}: {
  onClose?: () => void;
  closeOnBackdrop?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const close = () => {
    onClose();
    setOpen(false);
  };
  return (
    <>
      <Button onClick={() => setOpen(true)}>Approve…</Button>
      <Dialog
        open={open}
        onClose={close}
        closeOnBackdrop={closeOnBackdrop}
        title="Approve requisition"
        description="You are about to approve RQ-1042."
        footer={
          <>
            <Button variant="outline" onClick={close}>
              Cancel
            </Button>
            <Button onClick={close}>Approve</Button>
          </>
        }
      >
        <p>Cloud Server Licenses — UGX 12,500,000</p>
      </Dialog>
    </>
  );
}

const dialog = () => document.querySelector('dialog') as HTMLDialogElement;

describe('Dialog', () => {
  it('opens as a modal named by its title and described by its description', async () => {
    render(<Harness />);
    expect(dialog().open).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Approve…' }));
    expect(dialog().open).toBe(true);
    expect(screen.getByRole('dialog', { name: 'Approve requisition' })).toHaveAccessibleDescription(
      'You are about to approve RQ-1042.',
    );
    expect(screen.getByText('Cloud Server Licenses — UGX 12,500,000')).toBeInTheDocument();
  });

  it('only renders its content while open', () => {
    render(<Harness />);
    expect(screen.queryByText('Cloud Server Licenses — UGX 12,500,000')).not.toBeInTheDocument();
  });

  it('closes with the close button', async () => {
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Approve…' }));
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(dialog().open).toBe(false);
  });

  it('closes on Escape (the browser fires "cancel")', async () => {
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Approve…' }));
    fireEvent(dialog(), new Event('cancel', { cancelable: true }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on a backdrop click unless turned off', async () => {
    const onClose = vi.fn();
    const { unmount } = render(<Harness onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Approve…' }));
    fireEvent.click(dialog());
    expect(onClose).toHaveBeenCalledTimes(1);
    unmount();

    const stay = vi.fn();
    render(<Harness onClose={stay} closeOnBackdrop={false} />);
    await userEvent.click(screen.getByRole('button', { name: 'Approve…' }));
    fireEvent.click(dialog());
    expect(stay).not.toHaveBeenCalled();
  });

  it('does not close when clicking inside the content', async () => {
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Approve…' }));
    await userEvent.click(screen.getByText('Cloud Server Licenses — UGX 12,500,000'));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('returns focus to the button that opened it', async () => {
    render(<Harness />);
    const opener = screen.getByRole('button', { name: 'Approve…' });
    await userEvent.click(opener);
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(opener).toHaveFocus();
  });

  it('returns focus when the page removes the dialog instead of closing it', async () => {
    function Mounted() {
      const [selected, setSelected] = useState<string | null>(null);
      return (
        <>
          <Button onClick={() => setSelected('RQ-7')}>Open RQ-7</Button>
          {selected && (
            <Dialog open onClose={() => setSelected(null)} title={selected}>
              Details
            </Dialog>
          )}
        </>
      );
    }
    render(<Mounted />);
    const opener = screen.getByRole('button', { name: 'Open RQ-7' });
    await userEvent.click(opener);
    expect(screen.getByRole('dialog', { name: 'RQ-7' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(opener).toHaveFocus();
  });

  it('has no accessibility violations when open', async () => {
    const { container } = render(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: 'Approve…' }));
    await expectNoA11yViolations(container);
  });
});
