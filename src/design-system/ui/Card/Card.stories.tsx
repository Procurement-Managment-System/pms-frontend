import type { Meta, StoryObj } from '@storybook/react-vite';
import { Card } from './Card.tsx';

const meta = {
  title: 'UI/Card (design system)',
  component: Card,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof Card>;
export default meta;

export const Paddings: StoryObj = {
  render: () => (
    <div className="grid max-w-3xl gap-6 sm:grid-cols-3">
      <Card>
        <p className="m-0 text-sm">Default: 24px padding</p>
      </Card>
      <Card padding="sm">
        <p className="m-0 text-sm">Small: 16px padding</p>
      </Card>
      <Card raised>
        <p className="m-0 text-sm">Raised: soft shadow</p>
      </Card>
    </div>
  ),
};
