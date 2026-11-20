import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { LuCheck, LuLaptop } from 'react-icons/lu';
import { Badge } from '../Badge/index.ts';
import { Button } from '../Button/index.ts';
import { FormField } from '../FormField/index.ts';
import { Textarea } from '../Textarea/index.ts';
import { Dialog } from './Dialog.tsx';

function ApproveExample({ startOpen = true }: { startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Approve…</Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Approve requisition"
        description="Confirm the approval of this requisition."
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button iconStart={<LuCheck />} onClick={() => setOpen(false)}>
              Approve
            </Button>
          </>
        }
      >
        <div className="grid gap-5">
          <div className="flex items-center gap-4 rounded-card border border-line bg-surface p-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-card bg-brand-50 text-xl text-brand-600 dark:bg-brand-900 dark:text-brand-200">
              <LuLaptop aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-content">Cloud Server Licenses</div>
              <div className="text-sm text-muted">RQ-1042 · IT</div>
            </div>
            <div className="text-right">
              <Badge tone="warning">Pending</Badge>
              <div className="mt-1 font-bold text-content tabular-nums">UGX 12,500,000</div>
            </div>
          </div>
          <FormField label="Comment (optional)">
            <Textarea rows={3} placeholder="Add a note for the requester…" />
          </FormField>
        </div>
      </Dialog>
    </>
  );
}

function DeclineExample() {
  const [open, setOpen] = useState(true);
  return (
    <Dialog
      size="sm"
      open={open}
      onClose={() => setOpen(false)}
      title="Decline requisition?"
      description="The requester will be told it was declined. This cannot be undone."
      footer={
        <>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Keep it
          </Button>
          <Button variant="danger" onClick={() => setOpen(false)}>
            Decline
          </Button>
        </>
      }
    />
  );
}

const meta = {
  title: 'UI/Dialog',
  component: Dialog,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof Dialog>;
export default meta;

export const ApproveRequisition: StoryObj = {
  name: 'Example: approve requisition',
  render: () => <ApproveExample />,
};
export const ConfirmDanger: StoryObj = {
  name: 'Example: confirm a destructive action',
  render: () => <DeclineExample />,
};
export const Closed: StoryObj = {
  name: 'Closed (click to open)',
  render: () => <ApproveExample startOpen={false} />,
};
