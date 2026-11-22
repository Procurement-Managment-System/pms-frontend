import { roleProfileOptions, type PreviewRoleId } from './roleProfiles.ts';
import { SearchableSelect } from '../design-system/ui/index.ts';

interface RolePreviewControlProps {
  value: PreviewRoleId;
  onChange: (roleId: PreviewRoleId) => void;
  className?: string;
}

export function RolePreviewControl({
  value,
  onChange,
  className,
}: RolePreviewControlProps) {
  return (
    <label
      className={`header-role-preview flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-900 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-200 ${className ?? ''}`}
    >
      <span>Preview role</span>
      <SearchableSelect
        aria-label="Preview application as role"
        value={value}
        onChange={(event) => onChange(event.target.value as PreviewRoleId)}
        className="max-w-40 bg-transparent text-xs font-semibold outline-none"
      >
        {roleProfileOptions.map((profile) => (
          <option key={profile.id} value={profile.id}>
            {profile.label}
          </option>
        ))}
      </SearchableSelect>
    </label>
  );
}
