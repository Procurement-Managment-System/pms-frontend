import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { LuMail, LuSend } from 'react-icons/lu';
import { Button } from '../Button/index.ts';
import { Checkbox } from '../Checkbox/index.ts';
import { DatePicker } from '../DatePicker/index.ts';
import { Input } from '../Input/index.ts';
import { NumberInput } from '../NumberInput/index.ts';
import { RadioGroup } from '../Radio/index.ts';
import { SearchInput } from '../SearchInput/index.ts';
import { Select } from '../Select/index.ts';
import { Switch } from '../Switch/index.ts';
import { Textarea } from '../Textarea/index.ts';
import { FormField } from './FormField.tsx';

const departments = [
  { value: 'office', label: 'Office' },
  { value: 'it', label: 'IT' },
  { value: 'programs', label: 'Programs' },
];
const priorities = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
];

function RequestDetailsForm() {
  const [cost, setCost] = useState<number | null>(320);
  const [quantity, setQuantity] = useState<number | null>(10);
  const [source, setSource] = useState<string | null>('existing');
  const [urgent, setUrgent] = useState(false);
  return (
    <form
      className="max-w-4xl rounded-card border border-line bg-panel p-6 shadow-card"
      onSubmit={(e) => e.preventDefault()}
    >
      <h2 className="m-0 mb-6 text-lg font-bold text-content">Request details</h2>
      <div className="grid gap-x-6 gap-y-4 lg:grid-cols-2">
        <FormField label="Request title" required>
          <Input defaultValue="Office Chairs (10 units)" />
        </FormField>
        <FormField label="Department" required>
          <Select options={departments} defaultValue="office" />
        </FormField>
        <FormField label="Required by" hint="When the items must arrive.">
          <DatePicker defaultValue="2026-12-15" min="2026-11-18" />
        </FormField>
        <FormField label="Priority">
          <Select options={priorities} defaultValue="medium" />
        </FormField>
        <FormField label="Quantity">
          <NumberInput value={quantity} onValueChange={setQuantity} min={1} />
        </FormField>
        <FormField label="Unit cost">
          <NumberInput value={cost} onValueChange={setCost} prefix="UGX" min={0} />
        </FormField>
        <FormField label="Purpose / justification" className="lg:col-span-2">
          <Textarea
            maxLength={500}
            showCount
            defaultValue="To replace old chairs and improve office workspace comfort."
          />
        </FormField>
        <RadioGroup
          className="lg:col-span-2"
          legend="Budget source"
          value={source}
          onValueChange={setSource}
          options={[
            {
              value: 'existing',
              label: 'Existing budget',
              description: 'Use an approved budget allocation.',
            },
            {
              value: 'new',
              label: 'New budget request',
              description: 'Requires additional approval.',
            },
          ]}
        />
        <Checkbox
          className="lg:col-span-2"
          label="Mark as urgent"
          description="Approvers are notified straight away."
          checked={urgent}
          onChange={(e) => setUrgent(e.target.checked)}
        />
      </div>
      <div className="mt-8 flex items-center justify-between border-t border-line pt-4">
        <Button variant="outline">Cancel</Button>
        <div className="flex gap-3">
          <Button variant="secondary">Save as draft</Button>
          <Button type="submit" iconStart={<LuSend />}>
            Submit request
          </Button>
        </div>
      </div>
    </form>
  );
}

function States() {
  const [search, setSearch] = useState('laptops');
  const [on, setOn] = useState(true);
  return (
    <div className="grid max-w-4xl gap-x-6 gap-y-4 lg:grid-cols-2">
      <FormField label="Default">
        <Input placeholder="Type here" />
      </FormField>
      <FormField label="With icon">
        <Input iconStart={<LuMail />} placeholder="name@greenhill.ac.ug" />
      </FormField>
      <FormField label="Error" required error="Enter a request title.">
        <Input />
      </FormField>
      <FormField label="Disabled" disabled hint="Filled in from your profile.">
        <Input defaultValue="Mike Anderson" />
      </FormField>
      <FormField label="Read-only">
        <Input readOnly defaultValue="RQ-1042" />
      </FormField>
      <FormField label="Compact (32px)">
        <Input size="sm" placeholder="Used in dense tables" />
      </FormField>
      <FormField label="Search">
        <SearchInput value={search} onValueChange={setSearch} />
      </FormField>
      <FormField label="Select with placeholder" required>
        <Select options={departments} placeholder="Select a department" defaultValue="" />
      </FormField>
      <div className="grid gap-3 lg:col-span-2">
        <Checkbox label="Checked" defaultChecked />
        <Checkbox label="Some selected" indeterminate />
        <Checkbox label="Disabled" disabled />
        <Switch
          checked={on}
          onCheckedChange={setOn}
          label="Email notifications"
          description="Get an email when a request changes status."
        />
      </div>
    </div>
  );
}

const meta = { title: 'UI/Forms', parameters: { layout: 'padded' } } satisfies Meta;
export default meta;

export const RequestDetails: StoryObj = {
  name: 'Example: request details form',
  render: () => <RequestDetailsForm />,
};
export const AllStates: StoryObj = { name: 'Control states', render: () => <States /> };
