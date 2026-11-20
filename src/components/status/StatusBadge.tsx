import { Badge } from '../../design-system/ui/index.ts';
import type { StatusDisplay } from '../../lib/status/index.ts';

/** A status pill: the shared label and tone from src/lib/status, drawn with the design-system Badge. */
export function StatusBadge({ status, className }: { status: StatusDisplay; className?: string }) {
  return (
    <Badge tone={status.tone} dot className={className}>
      {status.label}
    </Badge>
  );
}
