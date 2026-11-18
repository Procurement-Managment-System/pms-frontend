import type { Meta, StoryObj } from '@storybook/react-vite';
import { Spinner } from './Spinner.tsx';

const meta = { title: 'UI/Spinner', component: Spinner } satisfies Meta<typeof Spinner>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Sizes: Story = {
  render: () => (
    <div className="flex items-center gap-4 text-brand-500">
      <Spinner size="sm" />
      <Spinner size="md" />
      <span className="inline-flex items-center gap-2 text-sm text-muted">
        <Spinner size="sm" label={null} /> Loading requisitions…
      </span>
    </div>
  ),
};
