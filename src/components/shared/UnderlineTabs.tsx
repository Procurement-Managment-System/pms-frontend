/**
 * Status tabs with an underline under the selected one: the same look as the auditor workspace
 * tabs (AuditTabs). Keeps tab semantics (role="tab", aria-selected) for screen readers and tests.
 */
export function UnderlineTabs<T extends string>({
  label,
  value,
  onChange,
  items,
  className = '',
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  items: { value: T; label: string; count?: number | string | null }[];
  className?: string;
}) {
  return (
    <div className={`underline-tabs flex flex-wrap border-b border-line ${className}`} role="tablist" aria-label={label}>
      {items.map((item) => {
        const selected = value === item.value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={selected}
            className={`-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold ${
              selected ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-content'
            }`}
            onClick={() => onChange(item.value)}
          >
            {item.label}
            {item.count != null && (
              <span
                className={`rounded-pill px-2 text-xs ${
                  selected ? 'bg-accent-soft text-accent-ink' : 'bg-table text-muted'
                }`}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
