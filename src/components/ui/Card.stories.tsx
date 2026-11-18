import type { Meta, StoryObj } from '@storybook/react-vite';
import { Card } from './Card.tsx';

const meta = {
  title: 'UI/Card',
  component: Card,
  args: {
    title: 'Pending approvals',
    titleId: 'card-story-title',
    children: <p>3 requisitions are waiting for your review.</p>,
  },
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithAction: Story = {
  args: {
    action: (
      <button type="button" className="text-sm font-semibold">
        View all
      </button>
    ),
  },
};

export const LongTitle: Story = {
  args: {
    title: 'Requisitions awaiting budget holder approval for the current financial period',
  },
};
