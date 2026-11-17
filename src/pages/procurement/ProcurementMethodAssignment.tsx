import { useEffect, useRef } from 'react';
import { LuExternalLink, LuX } from 'react-icons/lu';
import type { ProcurementRuleRecord } from '../../api/configuration/procurementRules.ts';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import type { SolicitationRecord } from '../../api/procurement/solicitations.ts';
import { CompetitiveSourcingWorkspace } from './CompetitiveSourcingWorkspace.tsx';

function requestCode(id: number) {
  return `REQ-${String(id).padStart(4, '0')}`;
}

/** Sourcing for one approved request, opened over its details as a dialog. */
export function ProcurementMethodAssignment({
  record,
  existingSolicitation,
  onClose,
  onComplete,
  onOpenWorkspace,
}: {
  record: RequisitionRecord;
  rules: ProcurementRuleRecord[];
  existingSolicitation?: SolicitationRecord;
  onClose: () => void;
  onComplete: (solicitation: SolicitationRecord) => void;
  onOpenWorkspace?: () => void;
}) {
  const dialogRef = useRef<HTMLElement>(null);
  const title = existingSolicitation
    ? `${existingSolicitation.kind} for ${requestCode(record.id)}`
    : `Start sourcing: ${requestCode(record.id)}`;

  useEffect(() => {
    dialogRef.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[110] grid place-items-center bg-slate-950/55 p-3 sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sourcing-dialog-title"
        tabIndex={-1}
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-line bg-panel text-content shadow-2xl outline-none"
      >
        <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 id="sourcing-dialog-title" className="m-0 text-base font-bold">{title}</h2>
            <p className="mb-0 mt-1 truncate text-xs text-muted">{record.title || 'Purchase request'}{record.department_name ? ` · ${record.department_name}` : ''}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {onOpenWorkspace && (
              <button type="button" onClick={onOpenWorkspace} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-accent hover:bg-surface">
                Open in Sourcing &amp; RFQs <LuExternalLink size={13} aria-hidden="true" />
              </button>
            )}
            <button type="button" aria-label="Close sourcing" onClick={onClose} className="rounded-md p-1.5 text-muted hover:bg-surface hover:text-content"><LuX size={18} /></button>
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          <CompetitiveSourcingWorkspace
            variant="dialog"
            initialIds={[record.id]}
            existing={existingSolicitation}
            onBack={onClose}
            onPublished={(documents) => {
              const issued = documents.find((document) => document.requisition === record.id) ?? documents[0];
              if (issued) onComplete(issued);
            }}
          />
        </div>
      </section>
    </div>
  );
}
