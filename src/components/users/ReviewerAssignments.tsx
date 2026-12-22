import { useApiCollection } from '../../hooks/useApiCollection.ts';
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
  is_active?: boolean;
};

const endpoint = '/api/organisation-structure/reviewers/';

/** Read-only: a user's reviewer scope, as synced from their GreenHill Auth placements. */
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

  const scopes = [
    { label: 'School', name: 'school', options: schools },
    { label: 'Section', name: 'section', options: sections },
    { label: 'Department', name: 'department', options: departments },
  ] as const;

  return (
    <div className="mt-5 border-t border-line pt-4">
      <h3 className="text-sm font-semibold">Reviewer scope</h3>
      <ApiFeedback {...reviewers} />
      {reviewers.records
        .filter((row) => row.user === user && row.is_active !== false)
        .map((row) => (
          <div key={row.id} className="flex flex-wrap items-center gap-3 py-2">
            <span>
              {row.title} · {row.request_type === 'any' ? 'Any request type' : row.request_type} ·{' '}
              {scopes
                .map(({ name, options }) => options.find((item) => item.id === row[name])?.name)
                .filter(Boolean)
                .join(' / ')}
            </span>
          </div>
        ))}
      {reviewers.records.every((row) => row.user !== user) && (
        <p className="pt-2 text-sm text-muted">No reviewer scope.</p>
      )}
      <p className="pt-3 text-sm text-muted">
        {reviewerEligible
          ? 'Reviewer scope comes from GreenHill Auth: this user reviews requests for the schools and departments they are placed in there.'
          : 'This user reviews nothing until they are given the Reviewer role in GreenHill Auth and placed in a school.'}
      </p>
    </div>
  );
}
