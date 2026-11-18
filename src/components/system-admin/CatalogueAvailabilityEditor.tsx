import { useApiCollection } from '../../hooks/useApiCollection.ts';

export type CatalogueAssignment = { school: number; department: number | null; school_name?: string; department_name?: string };

export function CatalogueAvailabilityEditor({ value, onChange }: {
  value: CatalogueAssignment[];
  onChange: (value: CatalogueAssignment[]) => void;
}) {
  const schools = useApiCollection<{ id: number; name: string }>('/api/requisition-lookups/schools/');
  const departments = useApiCollection<{ id: number; name: string; campus: string; school_ids: number[] }>('/api/requisition-lookups/departments/');
  const change = (index: number, patch: Partial<CatalogueAssignment>) =>
    onChange(value.map((row, position) => position === index ? { ...row, ...patch } : row));
  return <fieldset className="col-span-full grid min-w-0 gap-2 rounded-lg border border-line p-3">
    <legend>Availability</legend>
    {!value.length && <span className="text-sm text-muted">All schools and departments</span>}
    {(schools.error || departments.error) && <p role="alert">Could not load schools and departments.</p>}
    {value.map((row, index) => <div key={index} className="grid min-w-0 gap-2 sm:grid-cols-[1fr_1fr_auto]">
      <select aria-label={`School ${index + 1}`} value={row.school || ''} required
        onChange={(event) => change(index, { school: Number(event.target.value), department: null })}>
        <option value="">Select school</option>
        {schools.records.map((school) => <option key={school.id} value={school.id}>{school.name}</option>)}
      </select>
      <select aria-label={`Department ${index + 1}`} value={row.department ?? ''} disabled={!row.school}
        onChange={(event) => change(index, { department: event.target.value ? Number(event.target.value) : null })}>
        <option value="">All departments</option>
        {departments.records.filter((department) => department.school_ids?.includes(row.school) ||
          (!department.school_ids?.length && department.campus === schools.records.find((school) => school.id === row.school)?.name))
          .map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
      </select>
      <button type="button" className="text-rose-600" onClick={() => onChange(value.filter((_, position) => position !== index))}>Remove</button>
    </div>)}
    <button type="button" className="w-fit text-accent" disabled={schools.loading || Boolean(schools.error)}
      onClick={() => onChange([...value, { school: 0, department: null }])}>Add school</button>
  </fieldset>;
}
