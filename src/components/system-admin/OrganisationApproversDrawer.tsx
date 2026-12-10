import { useEffect, useId, useState, type FormEvent } from 'react';
import { request } from '../../api/client.ts';
import { Button, Drawer, SearchableSelect } from '../../design-system/index.ts';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import { ApiFeedback } from '../ui/ApiFeedback.tsx';

type ApproverField = 'academic_approver' | 'non_academic_approver' | 'services_approver';
type Assignments = Partial<Record<ApproverField, number | null>>;
type Target = { id: number; name: string; kind: 'schools' | 'shops' };
const structure = '/api/organisation-structure/';
const schoolFields = [
  ['academic_approver', 'Academic approver'],
  ['non_academic_approver', 'Non-academic approver'],
] as const;
const shopFields = [['services_approver', 'Shop services approver']] as const;

export function OrganisationApproversDrawer({
  target,
  onClose,
  onSaved,
}: {
  target: Target;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const formId = useId();
  const endpoint = `${structure}${target.kind}/${target.id}/approvers/`;
  const fields = target.kind === 'schools' ? schoolFields : shopFields;
  const candidates = useApiCollection<{ id: number; name: string }>(
    `${structure}approver-candidates/`,
  );
  const [assignments, setAssignments] = useState<Assignments | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    request<Assignments>(endpoint, { signal: controller.signal })
      .then((saved) => {
        if (!controller.signal.aborted) setAssignments(saved);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Unable to load approvers.');
      });
    return () => controller.abort();
  }, [endpoint]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!assignments || saving || candidates.loading || candidates.error) return;
    setSaving(true);
    setError('');
    try {
      const body = Object.fromEntries(fields.map(([field]) => [field, assignments[field] ?? null]));
      await request(endpoint, { method: 'PATCH', body: JSON.stringify(body) });
      onSaved?.();
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to save approvers.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Drawer
      open
      title="Manage approvers"
      description={target.name}
      onClose={() => {
        if (!saving) onClose();
      }}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            disabled={!assignments || saving || candidates.loading || Boolean(candidates.error)}
          >
            Save approvers
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={save} className="grid gap-4 p-5">
        <p className="text-sm text-muted">
          Only staff with a verified PMS Approver grant in GreenHill Auth can be assigned.
        </p>
        <ApiFeedback {...candidates} />
        {error && <p role="alert">{error}</p>}
        {!assignments && !error && <p role="status">Loading assignments…</p>}
        {assignments &&
          fields.map(([field, label]) => {
            const selected = assignments[field];
            const unavailable =
              selected &&
              !candidates.loading &&
              !candidates.records.some((person) => person.id === selected);
            return (
              <label key={field} className="grid gap-1">
                {label}
                <SearchableSelect
                  value={selected ?? ''}
                  disabled={saving || candidates.loading || Boolean(candidates.error)}
                  onChange={(event) =>
                    setAssignments({ ...assignments, [field]: Number(event.target.value) || null })
                  }
                >
                  <option value="">Unassigned</option>
                  {unavailable && (
                    <option value={selected} disabled>
                      Current assignment · Eligibility unavailable
                    </option>
                  )}
                  {candidates.records.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                    </option>
                  ))}
                </SearchableSelect>
              </label>
            );
          })}
      </form>
    </Drawer>
  );
}
