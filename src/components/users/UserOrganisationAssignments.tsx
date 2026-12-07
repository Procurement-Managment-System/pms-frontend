import { ReviewerAssignments } from './ReviewerAssignments.tsx';
import { useState } from 'react';
import { LuBuilding2, LuCheck } from 'react-icons/lu';
import { request } from '../../api/client.ts';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import { ApiFeedback } from '../ui/ApiFeedback.tsx';
import { Button, SearchableSelect } from '../../design-system/ui/index.ts';

interface Assignment {
  id: number;
  username: string;
  name: string;
  is_active: boolean;
  school: number | null;
  school_name: string;
  section?: number | null;
  section_name?: string;
  department: number | null;
  department_name: string;
}
interface School {
  id: number;
  name: string;
}
interface Department {
  id: number;
  name: string;
  campus: string;
  school_ids: number[];
}

export function UserOrganisationAssignments() {
  const users = useApiCollection<Assignment>('/api/user-organisation-assignments/');
  const schools = useApiCollection<School>('/api/requisition-lookups/schools/');
  const departments = useApiCollection<Department>('/api/requisition-lookups/departments/');
  const sections = useApiCollection<{ id: number; school_id: number; name: string }>(
    '/api/requisition-lookups/sections/',
  );
  const [sectionId, setSectionId] = useState('');
  const [userId, setUserId] = useState('');
  const [schoolId, setSchoolId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [notice, setNotice] = useState('');
  const selected = users.records.find((user) => String(user.id) === userId);
  const school = schools.records.find((item) => String(item.id) === schoolId);
  const availableDepartments = departments.records.filter(
    (department) =>
      school &&
      (department.school_ids.length
        ? department.school_ids.includes(school.id)
        : department.campus === school.name),
  );
  const fieldClass =
    'w-full min-w-0 rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-content outline-none focus:border-accent disabled:opacity-50';

  async function save() {
    if (!selected || !schoolId || !departmentId) return;
    setNotice('');
    const saved = await users.run(() =>
      request<Assignment>(`/api/user-organisation-assignments/${selected.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({
          school: Number(schoolId),
          department: Number(departmentId),
          section: Number(sectionId) || null,
        }),
      }),
    );
    if (!saved) return;
    users.setRecords((current) => current.map((user) => (user.id === saved.id ? saved : user)));
    setNotice(`Assignment saved for ${saved.username}.`);
  }

  return (
    <section
      className="min-w-0 rounded-xl border border-line bg-panel p-4 sm:p-5"
      aria-labelledby="user-organisation-heading"
    >
      <div className="flex items-start gap-3">
        <span className="rounded-xl bg-accent/10 p-2.5 text-accent">
          <LuBuilding2 size={19} aria-hidden="true" />
        </span>
        <div>
          <h2 id="user-organisation-heading" className="text-sm font-semibold text-content">
            School, section and department assignments
          </h2>
          <p className="mt-1 text-xs leading-5 text-muted">
            Set the school and department that fill automatically on each user’s requisitions.
          </p>
        </div>
      </div>
      <div className="mt-4">
        <ApiFeedback {...users} />
        <ApiFeedback {...schools} />
        <ApiFeedback {...departments} />
        <ApiFeedback {...sections} />
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <fieldset disabled={users.busy} className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-3">
          <label className="min-w-0 text-sm font-medium text-content">
            User
            <SearchableSelect
              required
              className={`${fieldClass} mt-2`}
              value={userId}
              disabled={users.loading}
              onChange={(event) => {
                const user = users.records.find((entry) => String(entry.id) === event.target.value);
                setUserId(event.target.value);
                setSectionId(user?.section ? String(user.section) : '');
                setSchoolId(user?.school ? String(user.school) : '');
                setDepartmentId(user?.department ? String(user.department) : '');
                setNotice('');
                users.setError('');
              }}
            >
              <option value="">{users.loading ? 'Loading users…' : 'Select user'}</option>
              {users.records.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name === user.username ? user.username : `${user.name} (${user.username})`}
                  {user.is_active ? '' : ' · Inactive'}
                </option>
              ))}
            </SearchableSelect>
          </label>
          <label className="min-w-0 text-sm font-medium text-content">
            School
            <SearchableSelect
              required
              className={`${fieldClass} mt-2`}
              value={schoolId}
              disabled={!selected || schools.loading}
              onChange={(event) => {
                setSchoolId(event.target.value);
                setSectionId('');
                setDepartmentId('');
                setNotice('');
                users.setError('');
              }}
            >
              <option value="">Select school</option>
              {schools.records.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </SearchableSelect>
          </label>
          <label className="min-w-0 text-sm font-medium text-content">
            Department
            <SearchableSelect
              required
              className={`${fieldClass} mt-2`}
              value={departmentId}
              disabled={!schoolId || departments.loading}
              onChange={(event) => {
                setDepartmentId(event.target.value);
                setNotice('');
                users.setError('');
              }}
            >
              <option value="">
                {schoolId && !departments.loading && !availableDepartments.length
                  ? 'No departments in this school'
                  : 'Select department'}
              </option>
              {availableDepartments.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </SearchableSelect>
          </label>
          <label className="min-w-0 text-sm font-medium text-content">
            Section
            <SearchableSelect
              className={`${fieldClass} mt-2`}
              value={sectionId}
              disabled={!schoolId || sections.loading}
              onChange={(event) => setSectionId(event.target.value)}
            >
              <option value="">No section</option>
              {sections.records
                .filter((item) => String(item.school_id) === schoolId)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
            </SearchableSelect>
          </label>
        </fieldset>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted">
            {selected
              ? selected.school
                ? `Current assignment: ${[selected.school_name, selected.section_name, selected.department_name].filter(Boolean).join(' / ')}`
                : 'No school and department saved here yet. Select both to assign this user.'
              : 'Choose a user to view or update their assignment.'}
          </p>
          <Button
            type="submit"
            disabled={
              users.busy ||
              !selected ||
              !schoolId ||
              !availableDepartments.some((item) => String(item.id) === departmentId)
            }
            iconStart={<LuCheck size={16} />}
            className="shrink-0"
          >
            {users.busy ? 'Saving…' : 'Save assignment'}
          </Button>
        </div>
        {notice && (
          <p role="status" className="mt-3 text-sm text-emerald-600 dark:text-emerald-400">
            {notice}
          </p>
        )}
      </form>
      {selected && (
        <ReviewerAssignments
          key={selected.id}
          user={selected.id}
          schools={schools.records}
          departments={departments.records}
          sections={sections.records.map((item) => ({
            ...item,
            name: [schools.records.find((entry) => entry.id === item.school_id)?.name, item.name]
              .filter(Boolean)
              .join(' / '),
          }))}
        />
      )}
    </section>
  );
}
