import type { Department, User } from '../../../types';
import { request } from '../../../api/client';

interface ApiPerson {
  id: number | string;
  username?: string;
  first_name?: string;
  last_name?: string;
  full_name?: string;
  email?: string;
}

interface ApiDepartment {
  id: number | string;
  name: string;
  code: string;
  description: string;
  head: ApiPerson | null;
  is_active: boolean;
  campus: string;
}

interface Page<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

function personName(person: ApiPerson | null) {
  if (!person) return '';
  return (
    person.full_name?.trim() ||
    [person.first_name, person.last_name].filter(Boolean).join(' ') ||
    person.username ||
    ''
  );
}

function mapDepartment(record: ApiDepartment, campus = record.campus ?? ''): Department {
  return {
    id: String(record.id),
    code: record.code,
    name: record.name,
    description: record.description ?? '',
    headId: record.head ? String(record.head.id) : '',
    headName: personName(record.head),
    campus,
    status: record.is_active ? 'Active' : 'Inactive',
  };
}

function mapCandidate(person: ApiPerson): User {
  const name = personName(person);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
  return {
    id: String(person.id),
    initials,
    name,
    role: 'Department head candidate',
    email: person.email ?? '',
    status: 'Active',
    time: '',
    color: 'purple',
  };
}

async function loadAllPages<T>(path: string, signal?: AbortSignal): Promise<T[]> {
  const results: T[] = [];
  let page = 1;
  let hasNext = true;
  while (hasNext) {
    const data = await request<Page<T>>(`${path}?page=${page}`, { signal });
    results.push(...data.results);
    hasNext = Boolean(data.next);
    page += 1;
  }
  return results;
}

export const organisationsApi = {
  async loadDepartments(signal?: AbortSignal) {
    const records = await loadAllPages<ApiDepartment>('/api/departments/', signal);
    return records.map((record) => mapDepartment(record));
  },

  async loadDepartmentHeadCandidates(signal?: AbortSignal) {
    const people = await loadAllPages<ApiPerson>('/api/department-head-candidates/', signal);
    return people.map(mapCandidate);
  },

  async saveDepartment(department: Department, exists: boolean) {
    const payload = {
      name: department.name.trim(),
      code:
        (department.code || department.name)
          .toUpperCase()
          .replace(/[^A-Z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 20) || 'DEPT',
      campus: department.campus,
      description: department.description,
      head_id: department.headId || null,
      is_active: department.status === 'Active',
    };
    const path = exists
      ? `/api/departments/${encodeURIComponent(department.id)}/`
      : '/api/departments/';
    const saved = await request<ApiDepartment>(path, {
      method: exists ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return mapDepartment(saved, department.campus);
  },
};
