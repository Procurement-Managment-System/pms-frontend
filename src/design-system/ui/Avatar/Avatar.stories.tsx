import type { Meta, StoryObj } from '@storybook/react-vite';
import { Avatar } from './Avatar.tsx';

const meta = { title: 'UI/Avatar', component: Avatar, args: { name: 'Sarah Chen' } } satisfies Meta<
  typeof Avatar
>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Initials: Story = {
  render: () => (
    <div className="flex items-center gap-3">
      <Avatar name="Sarah Chen" />
      <Avatar name="Mike Anderson" size="sm" />
      <Avatar name="Anitah" />
    </div>
  ),
};

export const BrokenPhotoFallsBack: Story = { args: { src: '/does-not-exist.png' } };
