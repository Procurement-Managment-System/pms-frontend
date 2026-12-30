import { useState } from 'react';
import { LuFileText } from 'react-icons/lu';
import type { BidEvaluationRecord, ConflictDeclarationRecord } from '../../../api/procurement/evaluations.ts';
import type { RequisitionAttachment } from '../../../api/requisitions/requisitions.ts';
import { Badge, Drawer, EmptyState, Tabs } from '../../../design-system/ui/index.ts';
import { formatDate, formatDateTime } from '../../../lib/format/index.ts';
import { evaluatorLabel } from '../../../lib/procurement/awardReview.ts';

export interface RecordDrawerProps {
  open: boolean;
  onClose: () => void;
  requisitionCode: string;
  attachments: RequisitionAttachment[];
  documentsLoading: boolean;
  evaluations: BidEvaluationRecord[];
  declaration?: ConflictDeclarationRecord;
}

const decisionTone = { review: 'warning', award: 'success', rebid: 'warning', reject: 'danger' } as const;
const declarationLabel = { none: 'No conflict', declared: 'Conflict declared', recused: 'Stepped aside' } as const;

/** Documents and evaluation history: looked up, not worked through, so they slide in from "Record". */
export function RecordDrawer({ open, onClose, requisitionCode, attachments, documentsLoading, evaluations, declaration }: RecordDrawerProps) {
  const [tab, setTab] = useState('history');
  const historyCount = evaluations.length + (declaration ? 1 : 0);

  const documents = documentsLoading ? <p role="status" className="m-0 text-sm text-muted">Loading documents…</p>
    : attachments.length === 0 ? <EmptyState icon={<LuFileText />} title="No documents" description="No supporting documents are attached to this requisition." />
      : <ul className="mt-0 divide-y divide-line p-0">{attachments.map((item) => <li key={item.id} className="flex list-none items-center justify-between gap-3 py-3">
        <span className="flex min-w-0 items-center gap-3"><LuFileText aria-hidden="true" className="shrink-0 text-accent" /><span className="min-w-0"><strong className="block truncate text-sm">{item.original_name}</strong><span className="text-xs text-muted">Uploaded {formatDate(item.uploaded_at)}</span></span></span>
        <a className="shrink-0 text-sm font-semibold text-accent hover:underline" href={item.file} target="_blank" rel="noreferrer">Open</a>
      </li>)}</ul>;

  const history = historyCount === 0 ? <EmptyState title="Nothing recorded yet" description="Your declaration and saved evaluations appear here." />
    : <ol className="mt-0 divide-y divide-line p-0">
      {evaluations.map((record) => <li key={record.id} className="list-none py-3">
        <div className="flex flex-wrap items-center gap-2"><strong className="text-sm">Evaluation saved · {Number(record.score).toFixed(2)}</strong><Badge tone={decisionTone[record.recommendation]}>{record.recommendation === 'review' ? 'Split decision' : record.recommendation === 'award' ? 'Recommended' : record.recommendation === 'rebid' ? 'Rebid' : 'Reject'}</Badge></div>
        <p className="m-0 text-xs text-muted">{evaluatorLabel(record)} · {formatDateTime(record.evaluation_date)}</p>
        <details className="mt-1 text-sm"><summary className="cursor-pointer text-accent">Full breakdown</summary><p className="m-0 mt-2 whitespace-pre-wrap text-xs text-muted">{record.criteria}{record.notes ? `\n${record.notes}` : ''}</p></details>
      </li>)}
      {declaration && <li className="list-none py-3">
        <strong className="text-sm">Conflict declaration · {declarationLabel[declaration.status]}</strong>
        <p className="m-0 text-xs text-muted">{declaration.declarer_name} · {formatDateTime(declaration.declaration_date)}</p>
        {declaration.details && <p className="m-0 mt-1 whitespace-pre-wrap text-sm">{declaration.details}</p>}
      </li>}
    </ol>;

  return <Drawer open={open} onClose={onClose} title={`Record · ${requisitionCode}`} description="Documents and everything saved for this requisition.">
    <Tabs label="Record sections" value={tab} onValueChange={setTab} items={[
      { value: 'documents', label: 'Documents', count: attachments.length, content: documents },
      { value: 'history', label: 'History', count: historyCount, content: history },
    ]} />
  </Drawer>;
}
