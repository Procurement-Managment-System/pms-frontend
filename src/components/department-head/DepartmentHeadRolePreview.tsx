import { useDepartmentHeadPreviewControl } from '../../access/DepartmentHeadPreviewContext.ts';
import { RolePreviewControl } from '../../access/RolePreviewControl.tsx';
import { useRolePreview } from '../../access/useRolePreview.ts';

export function DepartmentHeadRolePreview() {
  const previewControl = useDepartmentHeadPreviewControl();
  const rolePreview = useRolePreview();

  if (previewControl) return previewControl;
  if (!rolePreview.enabled) return null;

  return (
    <RolePreviewControl
      value={rolePreview.profile.id}
      onChange={(roleId) => {
        rolePreview.selectRole(roleId);
        window.location.assign('/');
      }}
      className="department-head-role-preview max-[760px]:hidden"
    />
  );
}
