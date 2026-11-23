import type { Meta, StoryObj } from '@storybook/react-vite';
import { LuArrowRight, LuPlus, LuSend, LuTrash2 } from 'react-icons/lu';
import { Button } from './Button.tsx';

const meta = {
  title: 'UI/Button',
  component: Button,
  args: { children: 'Save changes', variant: 'primary', size: 'md' },
  argTypes: {
    variant: {
      control: 'inline-radio',
      options: ['primary', 'secondary', 'outline', 'danger', 'ghost'],
    },
    size: { control: 'inline-radio', options: ['md', 'sm'] },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Variants: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Button>Primary</Button>
      <Button variant="secondary">Secondary</Button>
      <Button variant="outline">Outline</Button>
      <Button variant="danger">Danger</Button>
      <Button variant="ghost">Ghost</Button>
    </div>
  ),
};

export const Sizes: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Button>Standard 40px</Button>
      <Button size="sm">Compact 32px</Button>
    </div>
  ),
};

export const WithIcons: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Button iconStart={<LuPlus />}>New requisition</Button>
      <Button variant="outline" iconEnd={<LuArrowRight />}>
        Next: Budget
      </Button>
      <Button iconStart={<LuSend />}>Submit requisition</Button>
      <Button variant="danger" iconStart={<LuTrash2 />}>
        Delete
      </Button>
    </div>
  ),
};

export const States: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Button loading>Submitting</Button>
      <Button disabled>Disabled</Button>
      <Button variant="outline" disabled>
        Disabled outline
      </Button>
      <Button variant="secondary" loading>
        Saving draft
      </Button>
    </div>
  ),
};

export const FormFooter: Story = {
  name: 'Example: wizard footer',
  render: () => (
    <div className="flex w-full max-w-3xl items-center justify-between rounded-card border border-line bg-panel p-4">
      <Button variant="outline">Back</Button>
      <div className="flex gap-3">
        <Button variant="secondary">Save as draft</Button>
        <Button iconStart={<LuSend />}>Submit requisition</Button>
      </div>
    </div>
  ),
};

export const FullWidth: Story = {
  render: () => (
    <div className="w-80">
      <Button fullWidth>Sign in</Button>
    </div>
  ),
};
