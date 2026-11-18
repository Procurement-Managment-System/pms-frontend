import type { Meta, StoryObj } from '@storybook/react-vite';
import { LuEllipsis, LuEye, LuPencil, LuTrash2, LuX } from 'react-icons/lu';
import { IconButton } from './IconButton.tsx';

const meta = {
  title: 'UI/IconButton',
  component: IconButton,
  args: { icon: <LuPencil />, 'aria-label': 'Edit item' },
} satisfies Meta<typeof IconButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const TableRowActions: Story = {
  name: 'Example: table row actions',
  render: () => (
    <div className="flex gap-2">
      <IconButton variant="outline" size="sm" icon={<LuEye />} aria-label="View RQ-1042" />
      <IconButton
        variant="outline"
        size="sm"
        icon={<LuEllipsis />}
        aria-label="More actions for RQ-1042"
      />
    </div>
  ),
};

export const Variants: Story = {
  render: () => (
    <div className="flex items-center gap-3">
      <IconButton icon={<LuX />} aria-label="Close" />
      <IconButton variant="outline" icon={<LuPencil />} aria-label="Edit" />
      <IconButton variant="secondary" icon={<LuEye />} aria-label="View" />
      <IconButton variant="danger" icon={<LuTrash2 />} aria-label="Delete" />
      <IconButton variant="outline" icon={<LuPencil />} aria-label="Saving" loading />
      <IconButton variant="outline" icon={<LuPencil />} aria-label="Edit (disabled)" disabled />
    </div>
  ),
};
