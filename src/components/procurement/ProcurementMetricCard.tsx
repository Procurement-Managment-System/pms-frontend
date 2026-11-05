import type { ReactNode } from 'react';

export function ProcurementMetricCard({
  icon,
  label,
  value,
  detail,
}: {
  icon: ReactNode;
  label: string;
  value: number | string;
  detail: string;
}) {
  return (
    <article className="flex min-w-0 items-center gap-3 rounded-xl border border-line bg-panel p-4">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#2aa4dd]/10 text-[#168abb] dark:text-[#2aa4dd]">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="m-0 text-xs text-muted">{label}</p>
        <strong className="mt-1 block truncate text-xl text-content">{value}</strong>
        <small className="mt-1 block text-[10px] text-muted">{detail}</small>
      </div>
    </article>
  );
}
