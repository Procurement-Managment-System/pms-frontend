import { useState } from 'react';
import { LuBuilding2, LuCheck } from 'react-icons/lu';
import { request } from '../../api/client.ts';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import { ApiFeedback } from '../ui/ApiFeedback.tsx';
import { SearchableSelect } from '../../design-system/ui/index.ts';

interface Assignment {
  id: number;
  username: string;
  name: string;
  is_active: boolean;
  school: number | null;
  school_name: string;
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
        body: JSON.stringify({ school: Number(schoolId), department: Number(departmentId) }),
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
            School &amp; department assignments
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
        </fieldset>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted">
            {selected
              ? selected.school
                ? `Current assignment: ${selected.school_name} / ${selected.department_name}`
                : 'No school and department saved here yet. Select both to assign this user.'
              : 'Choose a user to view or update their assignment.'}
          </p>
          <button
            type="submit"
            disabled={
              users.busy ||
              !selected ||
              !schoolId ||
              !availableDepartments.some((item) => String(item.id) === departmentId)
            }
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            <LuCheck size={16} aria-hidden="true" />
            {users.busy ? 'Saving…' : 'Save assignment'}
          </button>
        </div>
        {notice && (
          <p role="status" className="mt-3 text-sm text-emerald-600 dark:text-emerald-400">
            {notice}
          </p>
        )}
      </form>
    </section>
  );
}
