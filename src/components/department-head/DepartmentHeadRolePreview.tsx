import { useDepartmentHeadPreviewControl } from '../../access/DepartmentHeadPreviewContext.ts';
import { RolePreviewControl } from '../../access/RolePreviewControl.tsx';
import { useRolePreview } from '../../access/useRolePreview.ts';
import { useCurrentSessionUser } from '../../access/CurrentSessionContext.ts';

export function DepartmentHeadRolePreview() {
  const previewControl = useDepartmentHeadPreviewControl();
  const rolePreview = useRolePreview();
  const sessionUser = useCurrentSessionUser();

  if (!rolePreview.enabled || sessionUser) return null;

  return (
    <div className="department-head-preview-controls flex items-center gap-2 max-[760px]:hidden">
      {previewControl ?? (
        <RolePreviewControl
          value={rolePreview.profile.id}
          onChange={(roleId) => {
            rolePreview.selectRole(roleId);
            window.location.assign('/');
          }}
          className="department-head-role-preview"
        />
      )}
    </div>
  );
}
