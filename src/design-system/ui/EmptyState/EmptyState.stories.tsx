import type { Meta, StoryObj } from '@storybook/react-vite';
import { LuFileText, LuSearchX } from 'react-icons/lu';
import { Button } from '../Button/index.ts';
import { EmptyState } from './EmptyState.tsx';

const meta = {
  title: 'UI/EmptyState',
  component: EmptyState,
  args: { title: 'No requisitions yet' },
} satisfies Meta<typeof EmptyState>;
export default meta;
type Story = StoryObj<typeof meta>;

export const WithAction: Story = {
  render: () => (
    <div className="max-w-2xl rounded-card border border-line bg-panel">
      <EmptyState
        icon={<LuFileText />}
        title="No requisitions yet"
        description="Requisitions you create or are asked to approve will appear here."
        action={<Button>New requisition</Button>}
      />
    </div>
  ),
};

export const NoResults: Story = {
  render: () => (
    <div className="max-w-2xl rounded-card border border-line bg-panel">
      <EmptyState
        icon={<LuSearchX />}
        title="No matching orders"
        description="Try a different search term or clear the filters."
        action={<Button variant="outline">Clear filters</Button>}
      />
    </div>
  ),
};
