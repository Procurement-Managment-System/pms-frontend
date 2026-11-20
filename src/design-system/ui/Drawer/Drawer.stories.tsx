import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Button } from '../Button/index.ts';
import { DatePicker } from '../DatePicker/index.ts';
import { FormField } from '../FormField/index.ts';
import { Select } from '../Select/index.ts';
import { Drawer } from './Drawer.tsx';

function FiltersExample() {
  const [open, setOpen] = useState(true);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Filters
      </Button>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title="Filter orders"
        description="Narrow the list by department and date."
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Clear
            </Button>
            <Button onClick={() => setOpen(false)}>Apply filters</Button>
          </>
        }
      >
        <div className="grid gap-4">
          <FormField label="Department">
            <Select
              placeholder="All departments"
              defaultValue=""
              options={[
                { value: 'it', label: 'IT' },
                { value: 'office', label: 'Office' },
              ]}
            />
          </FormField>
          <FormField label="Ordered from">
            <DatePicker />
          </FormField>
          <FormField label="Ordered to">
            <DatePicker />
          </FormField>
        </div>
      </Drawer>
    </>
  );
}

const meta = {
  title: 'UI/Drawer',
  component: Drawer,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof Drawer>;
export default meta;
export const Filters: StoryObj = {
  name: 'Example: filters panel',
  render: () => <FiltersExample />,
};
