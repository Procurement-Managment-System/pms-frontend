import { useEffect, useState } from 'react';
import { request } from '../../api/client.ts';
import { Button, Drawer } from '../../design-system/index.ts';
import type { OrganisationApprover } from './organisationApprovers.ts';

type Target = { id: number; name: string; kind: 'schools' | 'shops' };
const structure = '/api/organisation-structure/';

/**
 * Read-only list of who approves for a school or shop.
 *
 * Approvers are not assigned in PMS: anyone with the Approver role in
 * GreenHill Auth who is linked to the school (or granted the shop) approves
 * its requests. Change approvers in GreenHill Auth.
 */
export function OrganisationApproversDrawer({
  target,
  onClose,
}: {
  target: Target;
  onClose: () => void;
}) {
  const endpoint = `${structure}${target.kind}/${target.id}/approvers/`;
  const [approvers, setApprovers] = useState<OrganisationApprover[] | null>(null);
  const [error, setError] = useState('');
  const place = target.kind === 'schools' ? 'school' : 'shop';

  useEffect(() => {
    const controller = new AbortController();
    request<OrganisationApprover[]>(endpoint, { signal: controller.signal })
      .then((people) => {
        if (!controller.signal.aborted) setApprovers(people);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setError(reason instanceof Error ? reason.message : 'Unable to load approvers.');
      });
    return () => controller.abort();
  }, [endpoint]);

  return (
    <Drawer
      open
      title="Approvers"
      description={target.name}
      onClose={onClose}
      footer={
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="grid gap-4 p-5">
        <p className="text-sm text-muted">
          Anyone with the Approver role in GreenHill Auth who is linked to this {place} can approve
          its requests. To add or remove an approver, change their role or {place} in GreenHill Auth.
        </p>
        {error && <p role="alert">{error}</p>}
        {!approvers && !error && <p role="status">Loading approvers…</p>}
        {approvers && approvers.length === 0 && (
          <p role="status">
            No approvers yet. Requests for this {place} cannot be submitted until someone with the
            Approver role is linked to it.
          </p>
        )}
        {approvers && approvers.length > 0 && (
          <ul aria-label={`Approvers for ${target.name}`} className="grid gap-2">
            {approvers.map((person) => (
              <li key={person.id} className="grid rounded-lg border border-line p-3">
                <strong>{person.name}</strong>
                {person.email && <span className="text-sm text-muted">{person.email}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Drawer>
  );
}

