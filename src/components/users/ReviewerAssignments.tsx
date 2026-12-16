import type { FormEvent } from 'react';
import { request } from '../../api/client.ts';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import { Button, Input, Select } from '../../design-system/ui/index.ts';
import { ApiFeedback } from '../ui/ApiFeedback.tsx';

type Scope = { id: number; name: string };
type Reviewer = {
  id: number;
  user: number;
  title: string;
  school: number | null;
  section: number | null;
  department: number | null;
  request_type: 'any' | 'goods' | 'services';
  assignment_source?: 'pms' | 'auth';
};

const endpoint = '/api/organisation-structure/reviewers/';

export function ReviewerAssignments({
  user,
  reviewerEligible,
  schools,
  sections,
  departments,
}: {
  user: number;
  reviewerEligible: boolean;
  schools: Scope[];
  sections: Scope[];
  departments: Scope[];
}) {
  const reviewers = useApiCollection<Reviewer>(endpoint);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const result = await reviewers.run(() =>
      request<Reviewer>(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          user,
          title: data.get('title'),
          school: Number(data.get('school')) || null,
          section: Number(data.get('section')) || null,
          department: Number(data.get('department')) || null,
          request_type: String(data.get('request_type') || 'any'),
        }),
      }),
    );
    if (result) {
      reviewers.setRecords((rows) => [...rows, result]);
      form.reset();
    }
  }

  const scopes = [
    { label: 'School', name: 'school', options: schools },
    { label: 'Section', name: 'section', options: sections },
    { label: 'Department', name: 'department', options: departments },
  ] as const;

  return (
    <div className="mt-5 border-t border-line pt-4">
      <h3 className="text-sm font-semibold">Reviewer assignments</h3>
      <ApiFeedback {...reviewers} />
      {reviewers.records
        .filter((row) => row.user === user)
        .map((row) => (
          <div key={row.id} className="flex flex-wrap items-center gap-3 py-2">
            <span>
              {row.title}{row.assignment_source === 'auth' ? ' · Managed by GreenHill Auth' : ''} · {row.request_type === 'any' ? 'Any request type' : row.request_type} ·{' '}
              {scopes
                .map(({ name, options }) => options.find((item) => item.id === row[name])?.name)
                .filter(Boolean)
                .join(' / ')}
            </span>
            <Button
              type="button"
              disabled={reviewers.busy || row.assignment_source === 'auth'}
              onClick={async () => {
                const removed = await reviewers.run(async () => {
                  await request(`${endpoint}${row.id}/`, { method: 'DELETE' });
                  return true;
                });
                if (removed)
                  reviewers.setRecords((rows) => rows.filter((item) => item.id !== row.id));
              }}
            >
              Remove reviewer assignment
            </Button>
          </div>
        ))}
      {reviewerEligible ? (
        <form onSubmit={add} className="flex flex-wrap items-end gap-3 pt-3">
          <label>
            Reviewer title <Input name="title" required maxLength={120} />
          </label>
          {scopes.map(({ label, name, options }) => (
            <label key={name}>
              {label}{' '}
              <Select name={name} defaultValue="">
                <option value="">Any {label.toLowerCase()}</option>
                {options.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </Select>
            </label>
          ))}
          <label>
            Request type{' '}
            <Select name="request_type" defaultValue="any">
              <option value="any">Any request type</option>
              <option value="goods">Goods</option>
              <option value="services">Services</option>
            </Select>
          </label>
          <Button type="submit" disabled={reviewers.busy}>
            Add reviewer assignment
          </Button>
        </form>
      ) : (
        <p className="pt-3 text-sm text-muted">
          Reviewer scope can be assigned after this user is given the Reviewer role in GreenHill Auth.
        </p>
      )}
    </div>
  );
}
