import assert from 'node:assert/strict';
import test from 'node:test';
import type { Department, User } from '../src/types/index.ts';
import { buildDepartment, filterDepartments } from '../src/components/departments/departmentUtils.ts';

const users: User[] = [
  { id: 'u1', name: 'Amina N.', email: 'amina@example.org', role: 'Admin', status: 'Active', initials: 'AN', time: '', color: 'green' },
  { id: 'u2', name: 'Peter K.', email: 'peter@example.org', role: 'Staff', status: 'Inactive', initials: 'PK', time: '', color: 'purple' },
];
const departments: Department[] = [
  { id: 'd1', name: 'Academics', description: 'Teaching and learning', headId: 'u1', headName: 'Amina N.', status: 'Active' },
  { id: 'd2', name: 'Finance', description: 'Budget and payments', headId: '', headName: 'Unassigned', status: 'Inactive' },
];
const form = { name: '  Procurement  ', description: 'Sourcing', headId: 'u1', status: 'Active' as const };

test('lists every department for a blank search and filters by name, details, or head without case sensitivity', () => {
  assert.deepEqual(filterDepartments(departments, ' '), departments);
  assert.deepEqual(filterDepartments(departments, 'FINANCE'), [departments[1]]);
  assert.deepEqual(filterDepartments(departments, 'payments'), [departments[1]]);
  assert.deepEqual(filterDepartments(departments, 'amina'), [departments[0]]);
  assert.deepEqual(filterDepartments(departments, 'missing'), []);
});

test('creates a department with a trimmed name and the selected active head', () => {
  assert.deepEqual(buildDepartment(form, null, users, 'new-id'), {
    department: { id: 'new-id', name: 'Procurement', description: 'Sourcing', headId: 'u1', headName: 'Amina N.', status: 'Active' },
    error: '',
  });
});

test('rejects a missing or inactive department head', () => {
  assert.equal(buildDepartment({ ...form, headId: '' }, null, users, 'new-id').error, 'Select an active department head.');
  assert.equal(buildDepartment({ ...form, headId: 'u2' }, null, users, 'new-id').department, null);
});

test('rejects an empty department name', () => {
  assert.equal(buildDepartment({ ...form, name: '   ' }, null, users, 'new-id').error, 'Enter a department name.');
});

test('editing preserves the existing department identifier while updating its fields', () => {
  const result = buildDepartment(form, departments[0], users, 'unused-id');
  assert.equal(result.department?.id, departments[0].id);
  assert.equal(result.department?.name, 'Procurement');
});
