import type { Meta, StoryObj } from '@storybook/react-vite';
import { LuEye, LuFileText, LuPlus } from 'react-icons/lu';
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  IconButton,
  Skeleton,
  Spinner,
  Toast,
} from './index.ts';

function Overview() {
  return (
    <div className="grid max-w-4xl gap-8 text-content">
      <section className="grid gap-3">
        <h2 className="m-0 text-lg font-bold">Buttons</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button iconStart={<LuPlus />}>New requisition</Button>
          <Button variant="secondary">Save as draft</Button>
          <Button variant="outline">Back</Button>
          <Button variant="danger">Decline</Button>
          <Button variant="ghost">Cancel</Button>
          <Button loading>Submitting</Button>
          <IconButton variant="outline" icon={<LuEye />} aria-label="View" />
        </div>
      </section>
      <section className="grid gap-3">
        <h2 className="m-0 text-lg font-bold">Status</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone="warning">Pending</Badge>
          <Badge tone="success">Approved</Badge>
          <Badge tone="danger">Declined</Badge>
          <Badge tone="info">In review</Badge>
          <Badge tone="brand">RQ-1042</Badge>
          <Badge>Draft</Badge>
          <Avatar name="Sarah Chen" size="sm" />
          <span className="text-brand-500">
            <Spinner size="sm" />
          </span>
        </div>
      </section>
      <section className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-card border border-line bg-panel">
          <EmptyState
            icon={<LuFileText />}
            title="No requisitions yet"
            description="They will appear here."
          />
        </div>
        <div className="grid content-start gap-3">
          <Toast duration={null} onDismiss={() => {}}>
            Requisition submitted for approval.
          </Toast>
          <div className="grid gap-2 rounded-card border border-line bg-panel p-4">
            <Skeleton className="w-1/2" />
            <Skeleton />
            <Skeleton className="w-3/4" />
          </div>
        </div>
      </section>
    </div>
  );
}

const meta = {
  title: 'UI/Overview',
  component: Overview,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof Overview>;
export default meta;
export const AllPrimitives: StoryObj<typeof meta> = {};
