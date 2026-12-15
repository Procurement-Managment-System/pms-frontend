import { useReviewerPreviewControl } from '../../access/ReviewerPreviewContext.ts';
import { RolePreviewControl } from '../../access/RolePreviewControl.tsx';
import { useRolePreview } from '../../access/useRolePreview.ts';
import { useCurrentSessionUser } from '../../access/CurrentSessionContext.ts';

export function ReviewerRolePreview() {
  const previewControl = useReviewerPreviewControl();
  const rolePreview = useRolePreview();
  const sessionUser = useCurrentSessionUser();

  if (!rolePreview.enabled || sessionUser) return null;

  return (
    <div className="reviewer-preview-controls flex items-center gap-2 max-[760px]:hidden">
      {previewControl ?? (
        <RolePreviewControl
          value={rolePreview.profile.id}
          onChange={(roleId) => {
            rolePreview.selectRole(roleId);
            window.location.assign('/');
          }}
          className="reviewer-role-preview"
        />
      )}
    </div>
  );
}
