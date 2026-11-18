import type { Meta, StoryObj } from '@storybook/react-vite';
import { Toast } from './Toast.tsx';

const meta = {
  title: 'UI/Toast',
  component: Toast,
  args: { children: 'Requisition submitted for approval.', duration: null },
} satisfies Meta<typeof Toast>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Tones: Story = {
  render: () => (
    <div className="grid max-w-sm gap-3">
      <Toast tone="success" duration={null} onDismiss={() => {}}>
        Requisition submitted for approval.
      </Toast>
      <Toast tone="info" duration={null} onDismiss={() => {}}>
        Saved as draft.
      </Toast>
      <Toast tone="error" duration={null} onDismiss={() => {}}>
        Could not submit. Check your connection and try again.
      </Toast>
    </div>
  ),
};
