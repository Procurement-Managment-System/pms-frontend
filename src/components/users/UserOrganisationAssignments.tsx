import { useState } from 'react';
import { LuPlus, LuTrash2 } from 'react-icons/lu';
import { request } from '../../api/client.ts';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import { Button, IconButton, Radio, SearchableSelect } from '../../design-system/index.ts';
import { ApiFeedback } from '../ui/ApiFeedback.tsx';
import { ReviewerAssignments } from './ReviewerAssignments.tsx';

export interface OrganisationAssignment {
  id: number;
  physical_campus: number | null;
  physical_campus_name: string;
  school: number | null;
  school_name: string;
  department: number | null;
  department_name: string;
  section: number | null;
  section_name: string;
  shop?: number | null;
  shop_name?: string;
  is_primary: boolean;
  assignment_source?: 'pms' | 'auth';
}

export interface UserOrganisation {
  id: number;
  assignments: OrganisationAssignment[];
}

type Choice = { id: number; name: string };
type AssignmentFields = Pick<
  OrganisationAssignment,
  'physical_campus' | 'school' | 'department' | 'section' | 'shop' | 'is_primary'
>;
type AssignmentDraft = AssignmentFields & { key: string; assignment_source?: 'pms' | 'auth' };
const endpoint = '/api/user-organisation-assignments/';
const emptyAssignment = () => ({
  key: crypto.randomUUID(),
  physical_campus: null,
  school: null,
  section: null,
  department: null,
  is_primary: false,
});

export function UserOrganisationAssignments({
  user,
  reviewerEligible,
  onSaved,
}: {
  user: UserOrganisation;
  reviewerEligible: boolean;
  onSaved: (record: UserOrganisation) => void;
}) {
  const campuses = useApiCollection<Choice>('/api/organisation-structure/physical-campuses/');
  const schools = useApiCollection<Choice & { physical_campus_id: number | null }>(
    '/api/requisition-lookups/schools/',
  );
  const departments = useApiCollection<Choice & { campus: string; school_ids: number[] }>(
    '/api/requisition-lookups/departments/',
  );
  const shops = useApiCollection<Choice & { physical_campus: number | null }>(
    '/api/organisation-structure/shops/',
  );
  const sections = useApiCollection<Choice & { school_id: number }>(
    '/api/requisition-lookups/sections/',
  );
  const [rows, setRows] = useState<AssignmentDraft[]>(() =>
    (user.assignments ?? []).map((assignment) => ({
      key: String(assignment.id),
      physical_campus: assignment.physical_campus,
      school: assignment.school,
      section: assignment.section,
      ...(assignment.shop ? { shop: assignment.shop } : {}),
      department: assignment.department,
      is_primary: assignment.is_primary,
      assignment_source: assignment.assignment_source,
    })),
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const choicesLoading =
    campuses.loading || schools.loading || departments.loading || sections.loading || shops.loading;

  function updateRow(key: string, change: Partial<AssignmentFields>) {
    setSaved(false);
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...change } : row)));
  }

  async function save() {
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      const result = await request<UserOrganisation>(`${endpoint}${user.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ assignments: rows.map(({ key: _key, assignment_source: _source, ...assignment }) => assignment) }),
      });
      onSaved(result);
      setRows((result.assignments ?? []).map((row) => ({ ...row, key: String(row.id) })));
      setSaved(true);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : 'Unable to save organisation assignments.',
      );
    } finally {
      setBusy(false);
    }
  }

  function choice(
    label: string,
    value: number | null,
    options: Choice[],
    change: (value: number | null) => void,
    disabled = false,
  ) {
    return (
      <label className="grid min-w-0 gap-1">
        {label}
        <SearchableSelect
          value={value ?? ''}
          disabled={disabled || choicesLoading || busy}
          onChange={(event) => change(Number(event.target.value) || null)}
        >
          <option value="">Unassigned</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </SearchableSelect>
      </label>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        Add a school for school-wide placement. Add a department only when the person
        needs a narrower scope. A default requisition assignment requires both.
      </p>
      <ApiFeedback {...campuses} />
      <ApiFeedback {...schools} />
      <ApiFeedback {...departments} />
      <ApiFeedback {...sections} />
      <ApiFeedback {...shops} />
      {rows.length === 0 && <p className="text-sm text-muted">No organisation assignments.</p>}
      {rows.map((row, index) => {
        const school = schools.records.find((item) => item.id === row.school);
        const managedByAuth = row.assignment_source === 'auth';
        const availableSchools = row.physical_campus
          ? schools.records.filter((item) => item.physical_campus_id === row.physical_campus)
          : schools.records;
        const availableDepartments = school
          ? departments.records.filter((item) =>
              item.school_ids.length
                ? item.school_ids.includes(school.id)
                : item.campus === school.name,
            )
          : departments.records;
        const canBeDefault = Boolean(row.school && row.department);
        return (
          <fieldset key={row.key} className="rounded-lg border border-line p-3">
            <legend className="px-1 text-sm font-semibold">
              Assignment {index + 1}{managedByAuth ? ' · Managed by GreenHill Auth' : ''}
            </legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {choice('Campus', row.physical_campus, campuses.records, (physical_campus) =>
                updateRow(row.key, {
                  physical_campus,
                  school: null,
                  section: null,
                  shop: undefined,
                  is_primary: false,
                }),
                managedByAuth,
              )}
              {choice('School', row.school, availableSchools, (schoolId) => {
                const selected = schools.records.find((item) => item.id === schoolId);
                updateRow(row.key, {
                  school: schoolId,
                  physical_campus: selected ? selected.physical_campus_id : row.physical_campus,
                  department: null,
                  section: null,
                  shop: undefined,
                  is_primary: false,
                });
              }, managedByAuth)}
              {choice('Department', row.department, availableDepartments, (department) =>
                updateRow(row.key, {
                  department,
                  ...(!department ? { shop: undefined } : {}),
                  is_primary: department ? row.is_primary : false,
                }),
                managedByAuth,
              )}
              {choice(
                'Section',
                row.section,
                sections.records.filter((item) => item.school_id === row.school),
                (section) => updateRow(row.key, { section }),
                !row.school || managedByAuth,
              )}
              {choice(
                'Shop',
                row.shop ?? null,
                shops.records.filter(
                  (shop) =>
                    !shop.physical_campus || shop.physical_campus === school?.physical_campus_id,
                ),
                (shop) => updateRow(row.key, { shop }),
                !row.school || !row.department || managedByAuth,
              )}
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-sm">
                <Radio
                  name="primary-organisation-assignment"
                  checked={row.is_primary}
                  disabled={!canBeDefault || busy || managedByAuth}
                  onChange={() => {
                    setSaved(false);
                    setRows((current) =>
                      current.map((item) => ({ ...item, is_primary: item.key === row.key })),
                    );
                  }}
                />
                Default for requisitions
              </label>
              <IconButton
                aria-label={`Remove assignment ${index + 1}`}
                title="Remove assignment"
                icon={<LuTrash2 />}
                size="sm"
                disabled={busy || managedByAuth}
                onClick={() => {
                  setSaved(false);
                  setRows((current) => current.filter((item) => item.key !== row.key));
                }}
              />
            </div>
          </fieldset>
        );
      })}
      {error && (
        <p role="alert" className="text-sm">
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="text-sm">
          Organisation assignments saved.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          iconStart={<LuPlus />}
          disabled={busy || rows.length >= 100}
          onClick={() => {
            setSaved(false);
            setRows((current) => [...current, emptyAssignment()]);
          }}
        >
          Add assignment
        </Button>
        <Button
          type="button"
          disabled={
            busy ||
            choicesLoading ||
            rows.some((row) => !row.physical_campus && !row.school && !row.department)
          }
          onClick={() => void save()}
        >
          Save assignments
        </Button>
      </div>
      <ReviewerAssignments
        user={user.id}
        reviewerEligible={reviewerEligible}
        schools={schools.records}
        departments={departments.records}
        sections={sections.records.map((section) => ({
          ...section,
          name: [
            schools.records.find((school) => school.id === section.school_id)?.name,
            section.name,
          ]
            .filter(Boolean)
            .join(' / '),
        }))}
      />
    </div>
  );
}
