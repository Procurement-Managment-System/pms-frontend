import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Tabs } from './Tabs.tsx';

function Example() {
  const [value, setValue] = useState('details');
  return (
    <div className="max-w-3xl rounded-card border border-line bg-panel p-6">
      <Tabs
        label="Requisition sections"
        value={value}
        onValueChange={setValue}
        items={[
          {
            value: 'details',
            label: 'Details',
            content: <p className="m-0 text-sm text-muted">Requester, dates and cost.</p>,
          },
          {
            value: 'items',
            label: 'Items',
            count: 3,
            content: <p className="m-0 text-sm text-muted">Line items.</p>,
          },
          {
            value: 'approvals',
            label: 'Approvals',
            count: 1,
            content: <p className="m-0 text-sm text-muted">Workflow.</p>,
          },
          { value: 'audit', label: 'Audit trail', disabled: true, content: null },
        ]}
      />
    </div>
  );
}

const meta = { title: 'UI/Tabs', component: Tabs, parameters: { layout: 'padded' } } satisfies Meta<
  typeof Tabs
>;
export default meta;
export const SectionTabs: StoryObj = { render: () => <Example /> };
