import assert from 'node:assert/strict';
import test from 'node:test';
import type { Department, User } from '../src/types/index.ts';
import {
  buildDepartment,
  filterDepartments,
} from '../src/features/organisations/components/departments/departmentUtils.ts';
import { addUniqueCampus, filterByCampus } from '../src/features/organisations/utils/organisationUtils.ts';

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
  name: '  Procurement  ',
  description: 'Sourcing',
  headId: 'u1',
  campus: 'Main Campus',
  status: 'Active' as const,
};

test('lists every department for a blank search and filters by name, details, or head without case sensitivity', () => {
  assert.deepEqual(filterDepartments(departments, ' '), departments);
  assert.deepEqual(filterDepartments(departments, 'FINANCE'), [departments[1]]);
  assert.deepEqual(filterDepartments(departments, 'payments'), [departments[1]]);
  assert.deepEqual(filterDepartments(departments, 'amina'), [departments[0]]);
  assert.deepEqual(filterDepartments(departments, 'missing'), []);
});

test('creates a department with a trimmed name and the selected active head', () => {
  assert.deepEqual(buildDepartment(form, null, users, ['Main Campus'], 'new-id'), {
    department: {
      id: 'new-id',
      name: 'Procurement',
      description: 'Sourcing',
      headId: 'u1',
      campus: 'Main Campus',
      headName: 'Amina N.',
      status: 'Active',
    },
    error: '',
  });
});

test('allows an unassigned department head and rejects an inactive department head', () => {
  const unassigned = buildDepartment(
    { ...form, headId: '' },
    null,
    users,
    ['Main Campus'],
    'new-id',
  );
  assert.equal(unassigned.error, '');
  assert.equal(unassigned.department?.headId, '');
  assert.equal(unassigned.department?.headName, '');

  const inactive = buildDepartment(
    { ...form, headId: 'u2' },
    null,
    users,
    ['Main Campus'],
    'new-id',
  );
  assert.equal(inactive.department, null);
  assert.equal(inactive.error, 'Select an active department head.');
});

test('rejects an empty department name', () => {
  assert.equal(
    buildDepartment({ ...form, name: '   ' }, null, users, ['Main Campus'], 'new-id').error,
    'Enter a department name.',
  );
});

test('editing preserves the existing department identifier while updating its fields', () => {
  const result = buildDepartment(form, departments[0], users, ['Main Campus'], 'unused-id');
  assert.equal(result.department?.id, departments[0].id);
  assert.equal(result.department?.name, 'Procurement');
});

test('campus filter keeps only matching department records and shows all records when unset', () => {
  const otherCampus = { ...departments[0], id: 'd3', name: 'Music', campus: 'Kampala Campus' };
  assert.deepEqual(filterByCampus([...departments, otherCampus], 'Kampala Campus'), [otherCampus]);
  assert.equal(filterByCampus(departments, '').length, departments.length);
});

test('campus creation trims names and rejects blank or duplicate campuses case-insensitively', () => {
  assert.deepEqual(addUniqueCampus(['Main Campus'], '  East Campus '), {
    campuses: ['Main Campus', 'East Campus'],
    error: '',
  });
  assert.equal(addUniqueCampus(['Main Campus'], ' main campus ').campuses, null);
  assert.equal(addUniqueCampus([], '   ').error, 'Enter a campus name.');
});
