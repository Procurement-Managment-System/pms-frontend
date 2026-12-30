import { useState } from 'react';
import type { ProcurementSolicitationRecord, SupplierQuoteRecord } from '../../../api/procurement/evaluations.ts';
import { Badge, Button, DataTable, FilterPills, SearchInput, type DataTableColumn } from '../../../design-system/index.ts';
import type { NextStep } from '../../../lib/procurement/officerEvaluation.ts';
import { requestCode } from '../../../utils/recordCodes.ts';

export type ResponseRow = {
  document: ProcurementSolicitationRecord;
  quotes: SupplierQuoteRecord[];
  next: NextStep;
};

export function StartList({ rows, loading, onOpen, direct = false, query = '' }: {
  rows: ResponseRow[];
  loading: boolean;
  onOpen: (row: ResponseRow) => void;
  direct?: boolean;
  query?: string;
}) {
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState('all');
  const term = (direct ? query : search).trim().toLowerCase();
  const proposals = rows.filter((row) => row.document.kind === 'RFP').length;
  const visible = rows.filter(({ document: doc, quotes }) =>
    (kind === 'all' || (kind === 'RFP') === (doc.kind === 'RFP')) &&
    [requestCode(doc.requisition), doc.reference, doc.title, doc.requisition_title, ...quotes.map((q) => q.supplier_name)]
      .some((value) => value?.toLowerCase().includes(term)));
  const columns: DataTableColumn<ResponseRow>[] = [
    { key: 'document', header: 'Document', cell: ({ document: doc }) => <strong>{doc.reference}</strong> },
    { key: 'request', header: 'Requisition', cell: ({ document: doc }) => <>{requestCode(doc.requisition)} &middot; {doc.title || doc.requisition_title}</> },
    { key: 'type', header: 'Type', cell: ({ document: doc }) => doc.kind === 'RFP' ? 'Proposal' : 'Quotation' },
    { key: 'responses', header: direct ? 'Supplier' : 'Responses', cell: ({ quotes }) => direct ? quotes[0].supplier_name : quotes.length },
    { key: 'next', header: 'Next step', cell: ({ next }) => <Badge tone={next.tone}>{next.label}</Badge> },
    { key: 'action', header: '', align: 'end', cell: (row) =>
      <Button size="sm" onClick={(event) => { event.stopPropagation(); onOpen(row); }}>
        {row.next.group === 'done' ? 'View' : direct ? 'Review' : row.next.step === 'bids' ? 'Start' : 'Continue'}
      </Button> },
  ];
  return <DataTable label="Supplier responses" title={direct ? 'Direct responses' : 'Ready for evaluation'}
    countLabel={`${visible.length} documents`} loading={loading} rows={visible} columns={columns}
    rowKey={(row) => row.document.id} activeRow={{ activeKey: null, onActivate: onOpen }}
    toolbar={<div className="flex flex-wrap items-center justify-between gap-3">
      {!direct && <SearchInput value={search} onValueChange={setSearch} placeholder="Search request, document or supplier" aria-label="Search responses" />}
      <FilterPills label="Response type" value={kind} onValueChange={setKind} options={[
        { value: 'all', label: 'All', count: rows.length },
        { value: 'RFQ', label: 'Quotations', count: rows.length - proposals },
        { value: 'RFP', label: 'Proposals', count: proposals },
      ]} />
    </div>}
    empty={{ title: 'No matching responses', description: direct ? 'Direct responses appear after submission.' : 'Tender responses appear after closing and opening.' }} />;
}
