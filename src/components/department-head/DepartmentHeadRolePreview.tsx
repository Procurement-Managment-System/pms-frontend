import { useEffect, useState } from 'react';
import { useDepartmentHeadPreviewControl } from '../../access/DepartmentHeadPreviewContext.ts';
import { RolePreviewControl } from '../../access/RolePreviewControl.tsx';
import { useRolePreview } from '../../access/useRolePreview.ts';
import { getPreviewUserId, setPreviewUserId } from '../../access/previewIdentity.ts';
import { useCurrentSessionUser } from '../../access/CurrentSessionContext.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';

type PreviewDepartment = {
  id: number;
  name: string;
  head: { id: number; full_name?: string; first_name?: string; last_name?: string; username?: string } | null;
};

export function DepartmentHeadRolePreview() {
  const previewControl = useDepartmentHeadPreviewControl();
  const rolePreview = useRolePreview();
  const sessionUser = useCurrentSessionUser();
  const [heads, setHeads] = useState<{ id: number; name: string }[]>([]);
  const [selectedHeadId, setSelectedHeadId] = useState(getPreviewUserId);

  useEffect(() => {
    // The head identity selector is only a local development feature. In a
    // production UI-only role preview, setting this identity would trigger a
    // reload loop because production correctly clears preview identities.
    if (!rolePreview.enabled || !import.meta.env.DEV) return;
    const controller = new AbortController();
    void listRecords<PreviewDepartment>('/api/departments/?page_size=100', controller.signal, true)
      .then((departments) => {
        const unique = new Map<number, string>();
        departments.forEach(({ head }) => {
          if (!head) return;
          const name = head.full_name?.trim() || [head.first_name, head.last_name].filter(Boolean).join(' ') || head.username || `User ${head.id}`;
          unique.set(head.id, name);
        });
        const nextHeads = [...unique].map(([id, name]) => ({ id, name }));
        setHeads(nextHeads);
        if (!nextHeads.some((head) => String(head.id) === getPreviewUserId()) && nextHeads[0]) {
          const nextHeadId = String(nextHeads[0].id);
          setPreviewUserId(nextHeadId);
          setSelectedHeadId(nextHeadId);
          // Storage may be unavailable; only reload when the selected identity
          // was actually persisted, otherwise this would reload indefinitely.
          if (getPreviewUserId() === nextHeadId) window.location.reload();
        }
      })
      .catch(() => setHeads([]));
    return () => controller.abort();
  }, [rolePreview.enabled]);

  if (!rolePreview.enabled || sessionUser) return null;

  return (
    <div className="department-head-preview-controls flex items-center gap-2 max-[760px]:hidden">
      {previewControl ?? <RolePreviewControl
          value={rolePreview.profile.id}
          onChange={(roleId) => {
            rolePreview.selectRole(roleId);
            window.location.assign('/');
          }}
          className="department-head-role-preview"
        />}
      {import.meta.env.DEV && rolePreview.profile.id === 'department-head' && heads.length > 0 && (
        <label className="flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-900 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-200">
          <span>Preview head</span>
          <select
            aria-label="Preview department head identity"
            className="max-w-40 bg-transparent text-xs font-semibold outline-none"
            value={selectedHeadId}
            onChange={(event) => {
              const id = event.target.value;
              setSelectedHeadId(id);
              setPreviewUserId(id);
              window.location.reload();
            }}
          >
            {heads.map((head) => <option key={head.id} value={head.id}>{head.name}</option>)}
          </select>
        </label>
      )}
    </div>
  );
}
