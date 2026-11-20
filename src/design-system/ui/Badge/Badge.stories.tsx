import type { Meta, StoryObj } from '@storybook/react-vite';
import { LuCheck, LuClock, LuTruck } from 'react-icons/lu';
import { Badge } from './Badge.tsx';

const meta = {
  title: 'UI/Badge',
  component: Badge,
  args: { children: 'Pending', tone: 'warning' },
} satisfies Meta<typeof Badge>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Tones: Story = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      <Badge tone="neutral">Draft</Badge>
      <Badge tone="brand">RQ-1042</Badge>
      <Badge tone="success">Approved</Badge>
      <Badge tone="warning">Pending</Badge>
      <Badge tone="danger">Declined</Badge>
      <Badge tone="info">In review</Badge>
    </div>
  ),
};

export const WithDotOrIcon: Story = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      <Badge tone="success" dot>
        Approved
      </Badge>
      <Badge tone="warning" icon={<LuClock />}>
        In procurement
      </Badge>
      <Badge tone="info" icon={<LuTruck />}>
        In delivery
      </Badge>
      <Badge tone="success" icon={<LuCheck />}>
        Completed
      </Badge>
    </div>
  ),
};
