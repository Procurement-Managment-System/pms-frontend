import assert from 'node:assert/strict';
import test from 'node:test';
import type { CostCenter, Department, User } from '../src/types/index.ts';
import {
  buildCostCenter,
  filterCostCenters,
} from '../src/features/organisations/components/cost-centers/costCenterUtils.ts';

const users: User[] = [
  {
    id: 'u1',
    name: 'Amina N.',
    email: 'amina@example.org',
    role: 'Admin',
    status: 'Active',
    initials: 'AN',
    time: '',
    color: 'green',
  },
  {
    id: 'u2',
    name: 'Peter K.',
    email: 'peter@example.org',
    role: 'Staff',
    status: 'Inactive',
    initials: 'PK',
    time: '',
    color: 'purple',
  },
];
const departments: Department[] = [
  {
    id: 'd1',
    name: 'Academics',
    description: 'Teaching and learning',
    headId: 'u1',
    headName: 'Amina N.',
    campus: 'Main Campus',
    status: 'Active',
  },
  {
    id: 'd2',
    name: 'Finance',
    description: 'Budget and payments',
    headId: '',
    headName: 'Unassigned',
    campus: 'Main Campus',
    status: 'Inactive',
  },
];
const form = {
  name: ' Teaching resources ',
  code: ' cc-001 ',
  departmentId: 'd1',
  campus: 'Central School',
  ownerId: 'u1',
  status: 'Active' as const,
};

test('cost centre search matches names, codes, departments, campuses, and owners', () => {
  const items: CostCenter[] = [
    {
      id: 'c1',
      name: 'Teaching resources',
      code: 'CC-001',
      departmentId: 'd1',
      departmentName: 'Academics',
      campus: 'Central School',
      ownerId: 'u1',
      ownerName: 'Amina N.',
      status: 'Active',
    },
  ];
  assert.deepEqual(filterCostCenters(items, 'cc-001'), items);
  assert.deepEqual(filterCostCenters(items, 'central'), items);
  assert.deepEqual(filterCostCenters(items, 'nobody'), []);
});

test('creates a cost centre with a normalized unique code and selected department and owner', () => {
  const result = buildCostCenter(form, null, departments, users, [], 'cc-id');
  assert.equal(result.costCenter?.id, 'cc-id');
  assert.equal(result.costCenter?.name, 'Teaching resources');
  assert.equal(result.costCenter?.code, 'CC-001');
  assert.equal(result.costCenter?.departmentName, 'Academics');
  assert.equal(result.costCenter?.ownerName, 'Amina N.');
});

test('allows an unassigned owner and rejects missing departments, inactive owners, and duplicate codes', () => {
  const unassigned = buildCostCenter(
    { ...form, ownerId: '' },
    null,
    departments,
    users,
    [],
    'cc-id',
  );
  assert.equal(unassigned.costCenter?.ownerName, 'Unassigned');
  assert.equal(
    buildCostCenter({ ...form, departmentId: '' }, null, departments, users, [], 'cc-id')
      .costCenter,
    null,
  );
  assert.equal(
    buildCostCenter({ ...form, ownerId: 'u2' }, null, departments, users, [], 'cc-id').costCenter,
    null,
  );
  const saved = { ...unassigned.costCenter!, code: 'CC-001' };
  assert.match(
    buildCostCenter(form, null, departments, users, [saved], 'new-id').error,
    /already in use/,
  );
});
