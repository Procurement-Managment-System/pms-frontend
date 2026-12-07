import type { FormEvent } from 'react';
import { request } from '../../api/client.ts';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import { Button, SearchableSelect } from '../../design-system/ui/index.ts';
import { ApiFeedback } from '../ui/ApiFeedback.tsx';

type Campus = { id: number; name: string };
type School = Campus & { physical_campus: number | null; school_type: string };
type Section = Campus & { school: number; parent: number | null };

const endpoint = '/api/organisation-structure/';

export function CampusAndSectionSettings() {
  const campuses = useApiCollection<Campus>(endpoint + 'physical-campuses/');
  const schools = useApiCollection<School>(endpoint + 'schools/');
  const sections = useApiCollection<Section>(endpoint + 'sections/');

  async function addCampus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const name = new FormData(form).get('name');
    const saved = await campuses.run(() =>
      request<Campus>(endpoint + 'physical-campuses/', {
        method: 'POST',
        body: JSON.stringify({ name }),
      }),
    );
    if (saved) {
      campuses.setRecords((rows) => [...rows, saved]);
      form.reset();
    }
  }

  async function addSection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const saved = await sections.run(() =>
      request<Section>(endpoint + 'sections/', {
        method: 'POST',
        body: JSON.stringify({
          name: data.get('name'),
          school: Number(data.get('school')),
          parent: Number(data.get('parent')) || null,
        }),
      }),
    );
    if (saved) {
      sections.setRecords((rows) => [...rows, saved]);
      form.reset();
    }
  }

  return (
    <section
      className="rounded-xl border border-line bg-panel p-4"
      aria-labelledby="campus-section-heading"
    >
      <h2 id="campus-section-heading">Campuses and sections</h2>
      <ApiFeedback {...campuses} />
      <ApiFeedback {...schools} />
      <ApiFeedback {...sections} />
      <form onSubmit={addCampus} className="flex flex-wrap items-end gap-3 py-3">
        <label>
          Campus name <input name="name" required maxLength={120} />
        </label>
        <Button type="submit" disabled={campuses.busy}>
          Add campus
        </Button>
      </form>
      {schools.records.map((school) => (
        <div key={school.id} className="flex flex-wrap items-center gap-3 py-2">
          <span>{school.name}</span>
          <SearchableSelect
            aria-label={`Campus for ${school.name}`}
            value={school.physical_campus ?? ''}
            disabled={schools.busy}
            onChange={async (event) => {
              const physical_campus = Number(event.target.value) || null;
              const saved = await schools.run(() =>
                request<School>(`${endpoint}schools/${school.id}/`, {
                  method: 'PATCH',
                  body: JSON.stringify({ physical_campus }),
                }),
              );
              if (saved)
                schools.setRecords((rows) =>
                  rows.map((row) => (row.id === saved.id ? saved : row)),
                );
            }}
          >
            <option value="">No campus assigned</option>
            {campuses.records.map((campus) => (
              <option key={campus.id} value={campus.id}>
                {campus.name}
              </option>
            ))}
          </SearchableSelect>
          <SearchableSelect
            aria-label={`School type for ${school.name}`}
            value={school.school_type}
            disabled={schools.busy}
            onChange={async (event) => {
              const school_type = event.target.value;
              const saved = await schools.run(() =>
                request<School>(`${endpoint}schools/${school.id}/`, {
                  method: 'PATCH',
                  body: JSON.stringify({ school_type }),
                }),
              );
              if (saved)
                schools.setRecords((rows) =>
                  rows.map((row) => (row.id === saved.id ? saved : row)),
                );
            }}
          >
            <option value="">No school type</option>
            <option value="nursery">Nursery</option>
            <option value="primary">Primary</option>
            <option value="secondary">Secondary</option>
            <option value="international">International</option>
          </SearchableSelect>
          <span>
            {sections.records
              .filter((section) => section.school === school.id)
              .map((section) => section.name)
              .join(', ')}
          </span>
        </div>
      ))}
      <form onSubmit={addSection} className="flex flex-wrap items-end gap-3 py-3">
        <label>
          Section name <input name="name" required maxLength={120} />
        </label>
        <label>
          School{' '}
          <select name="school" required defaultValue="">
            <option value="">Select school</option>
            {schools.records.map((school) => (
              <option key={school.id} value={school.id}>
                {school.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Parent section{' '}
          <select name="parent" defaultValue="">
            <option value="">None</option>
            {sections.records.map((section) => (
              <option key={section.id} value={section.id}>
                {schools.records.find((school) => school.id === section.school)?.name} /{' '}
                {section.name}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" disabled={sections.busy}>
          Add section
        </Button>
      </form>
    </section>
  );
}
