import type { Meta, StoryObj } from '@storybook/react-vite';
import { Skeleton } from './Skeleton.tsx';

const meta = { title: 'UI/Skeleton', component: Skeleton } satisfies Meta<typeof Skeleton>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Shapes: Story = {
  render: () => (
    <div className="grid max-w-md gap-4">
      <Skeleton shape="circle" />
      <Skeleton className="w-2/3" />
      <Skeleton />
      <Skeleton shape="block" />
    </div>
  ),
};

export const StatCardLoading: Story = {
  name: 'Example: stat cards loading',
  render: () => (
    <div
      className="grid max-w-3xl grid-cols-2 gap-4 sm:grid-cols-4"
      role="status"
      aria-label="Loading summary"
    >
      {[1, 2, 3, 4].map((n) => (
        <div
          key={n}
          className="flex items-center gap-3 rounded-card border border-line bg-panel p-4"
        >
          <Skeleton shape="circle" />
          <div className="grid flex-1 gap-2">
            <Skeleton className="h-5 w-10" />
            <Skeleton className="w-20" />
          </div>
        </div>
      ))}
    </div>
  ),
};
