import type { FormEvent, ReactNode } from 'react';
import { useState } from 'react';
import { LuTrash2 } from 'react-icons/lu';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import { Button, Dialog, IconButton, SearchableSelect } from '../../design-system/index.ts';
import { ApiFeedback } from '../ui/ApiFeedback.tsx';

type Campus = { id: number; name: string };
type School = Campus & { physical_campus: number | null; school_type: string };
type Section = Campus & { school: number; parent: number | null };

const endpoint = '/api/organisation-structure/';
const schoolTypes = [
  ['nursery', 'Nursery'],
  ['primary', 'Primary'],
  ['secondary', 'Secondary'],
  ['international', 'International'],
];

function SectionList({ sections, parent = null }: { sections: Section[]; parent?: number | null }) {
  const children = sections.filter((section) => section.parent === parent);
  if (!children.length) return null;
  return (
    <ul className="my-2 space-y-1 border-l border-line pl-4">
      {children.map((section) => (
        <li key={section.id}>
          {section.name}
          <SectionList sections={sections} parent={section.id} />
        </li>
      ))}
    </ul>
  );
}

export function CampusAndSectionSettings({
  schoolDetails,
  schoolEditAction,
  onSchoolDeleted,
}: {
  schoolDetails: (id: number) => ReactNode;
  schoolEditAction?: (id: number) => ReactNode;
  onSchoolDeleted?: () => void;
}) {
  const campuses = useApiCollection<Campus>(endpoint + 'physical-campuses/');
  const schools = useApiCollection<School>(endpoint + 'schools/');
  const sections = useApiCollection<Section>(endpoint + 'sections/');
  const [schoolToDelete, setSchoolToDelete] = useState<School | null>(null);
  const [addingSection, setAddingSection] = useState<number | null>(null);

  async function addCampus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (await campuses.save({ name: String(new FormData(form).get('name') || '') })) form.reset();
  }

  async function addSection(event: FormEvent<HTMLFormElement>, school: number) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const saved = await sections.save({
      name: String(data.get('name') || ''),
      school,
      parent: Number(data.get('parent')) || null,
    });
    if (saved) setAddingSection(null);
  }

  function renderSchool(school: School) {
    const ownSections = sections.records.filter((section) => section.school === school.id);
    return (
      <article key={school.id} className="rounded-lg border border-line bg-panel p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h4 className="m-0 text-base font-semibold">{school.name}</h4>
          {schoolDetails(school.id)}
          <div
            role="group"
            aria-label={`Actions for ${school.name}`}
            className="flex items-center gap-1"
          >
            <span className="mr-1 text-xs font-medium text-muted">Actions</span>
            {schoolEditAction?.(school.id)}
            <IconButton
              type="button"
              variant="ghost"
              size="sm"
              title="Delete school"
              disabled={schools.busy}
              aria-label={`Delete school ${school.name}`}
              onClick={() => {
                schools.setError('');
                setSchoolToDelete(school);
              }}
              icon={<LuTrash2 />}
            />
          </div>
        </div>
        <div className="my-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="grid gap-1">
            Campus
            <SearchableSelect
              aria-label={`Campus for ${school.name}`}
              value={school.physical_campus ?? ''}
              disabled={schools.busy || campuses.loading || Boolean(campuses.error)}
              onChange={(event) => {
                void schools.save({
                  id: school.id,
                  physical_campus: Number(event.target.value) || null,
                });
              }}
            >
              <option value="">Campus unassigned</option>
              {campuses.records.map((campus) => (
                <option key={campus.id} value={campus.id}>
                  {campus.name}
                </option>
              ))}
            </SearchableSelect>
          </label>
          <label className="grid gap-1">
            School type
            <SearchableSelect
              aria-label={`School type for ${school.name}`}
              value={school.school_type}
              disabled={schools.busy}
              onChange={(event) => {
                void schools.save({ id: school.id, school_type: event.target.value });
              }}
            >
              <option value="">Choose type</option>
              {schoolTypes.map(([value, name]) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </SearchableSelect>
          </label>
        </div>
        <div className="border-t border-line pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h5 className="m-0 text-sm font-semibold">Sections</h5>
            <Button
              type="button"
              variant="secondary"
              aria-expanded={addingSection === school.id}
              aria-label={`Add section to ${school.name}`}
              disabled={sections.loading || sections.busy || Boolean(sections.error)}
              onClick={() => setAddingSection(addingSection === school.id ? null : school.id)}
            >
              {addingSection === school.id ? 'Cancel' : 'Add section'}
            </Button>
          </div>
          <SectionList sections={ownSections} />
          {!ownSections.length && !sections.loading && !sections.error && (
            <p className="my-2 text-sm text-muted">No sections configured.</p>
          )}
          {addingSection === school.id && (
            <form
              className="mt-3 flex flex-wrap items-end gap-3"
              onSubmit={(event) => void addSection(event, school.id)}
            >
              <label className="grid gap-1">
                Section name{' '}
                <input
                  className="rounded-lg border border-line px-3 py-2"
                  name="name"
                  required
                  maxLength={120}
                />
              </label>
              {ownSections.length > 0 && (
                <label className="grid gap-1">
                  Parent section
                  <select
                    className="rounded-lg border border-line px-3 py-2"
                    name="parent"
                    defaultValue=""
                  >
                    <option value="">None</option>
                    {ownSections.map((section) => (
                      <option key={section.id} value={section.id}>
                        {section.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <Button type="submit" disabled={sections.busy}>
                Save section
              </Button>
              <ApiFeedback {...sections} />
            </form>
          )}
        </div>
      </article>
    );
  }

  const unassigned = schools.records.filter(
    (school) => !campuses.records.some((campus) => campus.id === school.physical_campus),
  );
  return (
    <div role="region" aria-label="Campus directory" className="space-y-5">
      <form className="flex flex-wrap items-end gap-3" onSubmit={addCampus}>
        <label className="grid gap-1">
          Campus name{' '}
          <input
            className="rounded-lg border border-line px-3 py-2"
            name="name"
            required
            maxLength={120}
          />
        </label>
        <Button type="submit" disabled={campuses.loading || campuses.busy}>
          Add campus
        </Button>
      </form>
      <ApiFeedback
        loading={campuses.loading || schools.loading || sections.loading}
        busy={campuses.busy || schools.busy}
        reload={() => {
          if (campuses.error) campuses.reload();
          if (schools.error) schools.reload();
          if (sections.error) sections.reload();
        }}
        error={[campuses.error, schools.error, addingSection === null ? sections.error : '']
          .filter(Boolean)
          .join(' ')}
      />
      {campuses.records.map((campus) => {
        const campusSchools = schools.records.filter(
          (school) => school.physical_campus === campus.id,
        );
        return (
          <section
            key={campus.id}
            className="space-y-3 rounded-xl border border-line bg-surface p-4"
          >
            <h3 className="m-0 text-lg font-semibold">{campus.name}</h3>
            {campusSchools.map(renderSchool)}
            {!schools.loading && !schools.error && !campusSchools.length && (
              <p className="text-sm text-muted">No schools assigned to this campus.</p>
            )}
          </section>
        );
      })}
      {unassigned.length > 0 && !campuses.loading && !campuses.error && (
        <section className="space-y-3 rounded-xl border border-line bg-surface p-4">
          <h3 className="m-0 text-lg font-semibold">Schools without a campus</h3>
          {unassigned.map(renderSchool)}
        </section>
      )}
      <Dialog
        open={schoolToDelete !== null}
        onClose={() => {
          if (!schools.busy) {
            schools.setError('');
            setSchoolToDelete(null);
          }
        }}
        title={schoolToDelete ? `Delete ${schoolToDelete.name}?` : 'Delete school'}
        description="This permanently removes the school from the directory."
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              disabled={schools.busy}
              onClick={() => {
                schools.setError('');
                setSchoolToDelete(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={schools.busy}
              onClick={async () => {
                if (schoolToDelete && (await schools.remove(schoolToDelete.id))) {
                  setSchoolToDelete(null);
                  onSchoolDeleted?.();
                }
              }}
            >
              Delete school
            </Button>
          </>
        }
      >
        {schools.error && (
          <p role="alert" className="api-error">
            {schools.error}
          </p>
        )}
      </Dialog>
    </div>
  );
}
