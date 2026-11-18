import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { SearchInput } from '../SearchInput/index.ts';
import { Select } from '../Select/index.ts';
import { FilterPills } from './FilterPills.tsx';

function ListHeader() {
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  return (
    <div className="grid max-w-5xl gap-4">
      <FilterPills
        label="Filter requisitions by status"
        value={status}
        onValueChange={setStatus}
        options={[
          { value: 'all', label: 'All', count: 12 },
          { value: 'pending', label: 'Pending', count: 6 },
          { value: 'approved', label: 'Approved', count: 4 },
          { value: 'declined', label: 'Declined', count: 2 },
        ]}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <SearchInput
          className="sm:col-span-2"
          value={search}
          onValueChange={setSearch}
          placeholder="Search requisitions…"
        />
        <Select
          aria-label="Department"
          defaultValue=""
          placeholder="All departments"
          options={[
            { value: 'it', label: 'IT' },
            { value: 'office', label: 'Office' },
          ]}
        />
      </div>
    </div>
  );
}

const meta = {
  title: 'UI/FilterPills',
  component: FilterPills,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof FilterPills>;
export default meta;
export const ListFilterRow: StoryObj = {
  name: 'Example: list filter row',
  render: () => <ListHeader />,
};
