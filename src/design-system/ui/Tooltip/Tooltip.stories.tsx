import type { Meta, StoryObj } from '@storybook/react-vite';
import { LuInfo } from 'react-icons/lu';
import { IconButton } from '../IconButton/index.ts';
import { Tooltip } from './Tooltip.tsx';

const meta = {
  title: 'UI/Tooltip',
  component: Tooltip,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof Tooltip>;
export default meta;

export const Sides: StoryObj = {
  render: () => (
    <div className="flex gap-16 p-16">
      {(['top', 'bottom', 'start', 'end'] as const).map((side) => (
        <Tooltip key={side} side={side} content={`Shown on the ${side}`}>
          <IconButton variant="outline" icon={<LuInfo />} aria-label={`Info (${side})`} />
        </Tooltip>
      ))}
    </div>
  ),
};
