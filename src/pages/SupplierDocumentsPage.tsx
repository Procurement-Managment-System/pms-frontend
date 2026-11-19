import { useMemo, useRef, useState } from 'react';
import { LuArchive, LuClock3, LuEllipsisVertical, LuFileText, LuFilter, LuSearch, LuShieldCheck, LuUpload, LuX } from 'react-icons/lu';
import { DataTable } from '../components/data/index.ts';
import { StatusBadge } from '../components/status/StatusBadge.tsx';
import { IconButton } from '../design-system/ui/index.ts';
import { supplierDocumentStatus } from '../lib/status/index.ts';

type DocumentStatus = 'Verified' | 'Expiring Soon' | 'Submitted' | 'Review Required' | 'Active' | 'Accepted';
type DocumentRecord = { id: string; name: string; category: string; owner: string; status: DocumentStatus; version: string; updated: string; expiry: string };

const categories = [
  ['Company registration documents', 6], ['Tax documents', 4], ['Certificates', 8], ['Quotations', 18], ['Compliance documents', 7], ['Contracts', 5], ['Delivery documents', 12],
] as const;
const documentSamples: DocumentRecord[] = [
  { id: 'DOC-001', name: 'Certificate of Incorporation', category: 'Company registration documents', owner: 'A. Patel', status: 'Verified', version: 'v2.0', updated: '12 Aug 2026', expiry: 'No expiry' },
  { id: 'DOC-002', name: 'Tax Clearance Certificate 2025', category: 'Tax documents', owner: 'M. Bello', status: 'Expiring Soon', version: 'v1.0', updated: '04 Jan 2026', expiry: '31 Jan 2026' },
  { id: 'DOC-003', name: 'ISO 9001:2015 Quality Certificate', category: 'Certificates', owner: 'A. Patel', status: 'Verified', version: 'v3.1', updated: '15 Jul 2024', expiry: '14 Jul 2027' },
  { id: 'DOC-004', name: 'QT-2026-0191 · Network switches', category: 'Quotations', owner: 'R. Mensah', status: 'Submitted', version: 'v1.0', updated: '18 Sep 2026', expiry: '17 Nov 2026' },
  { id: 'DOC-005', name: 'Supplier Code of Conduct', category: 'Compliance documents', owner: 'A. Patel', status: 'Review Required', version: 'v1.0', updated: '09 Mar 2025', expiry: '09 Mar 2027' },
  { id: 'DOC-006', name: 'CN-2026-0094 · Electrical spares', category: 'Contracts', owner: 'A. Patel', status: 'Active', version: 'v2.0', updated: '14 Sep 2026', expiry: '13 Sep 2027' },
  { id: 'DOC-007', name: 'POD-DEL-2026-0148', category: 'Delivery documents', owner: 'R. Mensah', status: 'Accepted', version: 'v1.0', updated: '12 Sep 2026', expiry: 'No expiry' },
  { id: 'DOC-008', name: 'Business Registration Extract', category: 'Company registration documents', owner: 'A. Patel', status: 'Verified', version: 'v1.0', updated: '08 Aug 2026', expiry: 'No expiry' },
  { id: 'DOC-009', name: 'VAT Registration Certificate', category: 'Tax documents', owner: 'M. Bello', status: 'Verified', version: 'v2.0', updated: '20 Jun 2026', expiry: 'No expiry' },
  { id: 'DOC-010', name: 'Product Quality Certificate', category: 'Certificates', owner: 'A. Patel', status: 'Active', version: 'v1.2', updated: '02 Jun 2026', expiry: '01 Jun 2027' },
  { id: 'DOC-011', name: 'QT-2026-0182 · Office stationery', category: 'Quotations', owner: 'R. Mensah', status: 'Submitted', version: 'v1.0', updated: '11 Sep 2026', expiry: '11 Nov 2026' },
  { id: 'DOC-012', name: 'Environmental Compliance Statement', category: 'Compliance documents', owner: 'A. Patel', status: 'Review Required', version: 'v1.0', updated: '28 May 2026', expiry: '28 May 2027' },
  { id: 'DOC-013', name: 'CN-2026-0088 · Computer accessories', category: 'Contracts', owner: 'A. Patel', status: 'Active', version: 'v1.0', updated: '05 Sep 2026', expiry: '04 Sep 2027' },
  { id: 'DOC-014', name: 'Delivery Note · PO-2026-0387', category: 'Delivery documents', owner: 'R. Mensah', status: 'Accepted', version: 'v1.0', updated: '06 Sep 2026', expiry: 'No expiry' },
  { id: 'DOC-015', name: 'Certificate of Good Standing', category: 'Company registration documents', owner: 'A. Patel', status: 'Verified', version: 'v2.1', updated: '19 Jul 2026', expiry: 'No expiry' },
  { id: 'DOC-016', name: 'NSSF Compliance Certificate', category: 'Tax documents', owner: 'M. Bello', status: 'Expiring Soon', version: 'v1.3', updated: '02 Jun 2026', expiry: '30 Nov 2026' },
  { id: 'DOC-017', name: 'Product Safety Certificate', category: 'Certificates', owner: 'A. Patel', status: 'Verified', version: 'v1.0', updated: '16 Apr 2026', expiry: '15 Apr 2027' },
  { id: 'DOC-018', name: 'QT-2026-0174 · Laboratory equipment', category: 'Quotations', owner: 'R. Mensah', status: 'Submitted', version: 'v1.0', updated: '01 Sep 2026', expiry: '01 Nov 2026' },
  { id: 'DOC-019', name: 'Anti-Bribery Declaration', category: 'Compliance documents', owner: 'A. Patel', status: 'Verified', version: 'v2.0', updated: '20 Mar 2026', expiry: '20 Mar 2027' },
  { id: 'DOC-020', name: 'CN-2026-0071 · Network maintenance', category: 'Contracts', owner: 'A. Patel', status: 'Active', version: 'v1.0', updated: '29 Aug 2026', expiry: '28 Aug 2027' },
  { id: 'DOC-021', name: 'Delivery Receipt · PO-2026-0341', category: 'Delivery documents', owner: 'R. Mensah', status: 'Accepted', version: 'v1.0', updated: '25 Aug 2026', expiry: 'No expiry' },
];
const documentRecords = categories.flatMap(([category, total]) => {
  const existing = documentSamples.filter((document) => document.category === category);
  const additional = Array.from({ length: Math.max(0, total - existing.length) }, (_, index) => {
    const template = existing[index % existing.length]!;
    const id = String(22 + categories.slice(0, categories.findIndex(([name]) => name === category)).reduce((sum, [, count]) => sum + count, 0) + index).padStart(3, '0');
    return { ...template, id: `DOC-${id}`, name: `${template.name} · Archive ${index + 1}` };
  });
  return [...existing, ...additional];
});


export function SupplierDocumentsPage() {
  const [selectedCategory, setSelectedCategory] = useState('All documents');
  const [status, setStatus] = useState('All status');
  const [search, setSearch] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [selectedDocument, setSelectedDocument] = useState<DocumentRecord | null>(null);
  const [notice, setNotice] = useState('');
  const uploadInput = useRef<HTMLInputElement>(null);
  const filtered = useMemo(() => documentRecords.filter((document) =>
    (selectedCategory === 'All documents' || document.category === selectedCategory) &&
    (status === 'All status' || document.status === status) &&
    (!search.trim() || `${document.name} ${document.category} ${document.id}`.toLowerCase().includes(search.trim().toLowerCase()))), [selectedCategory, status, search]);
  const pages = Math.max(1, Math.ceil(filtered.length / 7));
  const currentPage = Math.min(page, pages);
  const rows = filtered.slice((currentPage - 1) * 7, currentPage * 7);

  function resetPage() { setPage(1); }
  function onUpload(file?: File) { if (file) setNotice(`${file.name} selected. Upload will be available when the document service is connected.`); }

  return <section className="supplier-documents-page" aria-label="Supplier document management">
    <header className="supplier-documents-heading"><div><h1>Document management</h1><p>Maintain current corporate, compliance, quotation, contract and delivery records for procurement review.</p></div><button type="button" onClick={() => uploadInput.current?.click()}><LuUpload size={12}/>Upload document</button><input ref={uploadInput} type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" hidden onChange={(event) => { onUpload(event.target.files?.[0]); event.target.value = ''; }}/></header>
    {notice && <div className="supplier-documents-notice" role="status">{notice}<button type="button" aria-label="Dismiss upload notice" onClick={() => setNotice('')}><LuX size={12}/></button></div>}
    <div className="supplier-document-stats">
      <article className="completion"><span>Profile completeness</span><strong>92%</strong><i><b style={{ width: '92%' }}/></i><small>2 compliance documents need attention</small></article>
      <article><span><i className="total"><LuFileText/></i><b>60</b></span><small>Total documents</small></article>
      <article><span><i className="valid"><LuShieldCheck/></i><b>48</b></span><small>Verified</small></article>
      <article><span><i className="expiring"><LuClock3/></i><b>3</b></span><small>Expiring in 60 days</small></article>
      <article><span><i className="action"><LuArchive/></i><b>2</b></span><small>Action required</small></article>
    </div>
    <div className="supplier-documents-content">
      <aside className="supplier-document-rail">
        <section className="supplier-document-categories"><h2>Document categories</h2><p>60 files across 7 groups</p>{categories.map(([name, count]) => <button type="button" key={name} className={selectedCategory === name ? 'active' : ''} onClick={() => { setSelectedCategory(name); resetPage(); }}><LuFileText/>{name}<span>{count} files</span></button>)}</section>
        <section className="supplier-document-storage"><h2>Storage</h2><p><strong>188 MB</strong> used <span>of 1 GB</span></p><i><b style={{ width: '18.8%' }}/></i><small>Procurement records are retained for seven years after contract completion.</small></section>
      </aside>
      <section className="supplier-document-table-panel" aria-label="Document list">
        <div className="supplier-document-controls"><label><LuSearch size={12}/><input value={search} onChange={(event) => { setSearch(event.target.value); resetPage(); }} placeholder="Search by document name or reference" aria-label="Search documents"/></label><select aria-label="Filter by category" value={selectedCategory} onChange={(event) => { setSelectedCategory(event.target.value); resetPage(); }}><option value="All documents">All categories</option>{categories.map(([name]) => <option key={name}>{name}</option>)}</select><select aria-label="Filter by status" value={status} onChange={(event) => { setStatus(event.target.value); resetPage(); }}><option>All status</option>{(['Verified','Expiring Soon','Submitted','Review Required','Active','Accepted'] as DocumentStatus[]).map((item) => <option key={item}>{item}</option>)}</select><button type="button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)}><LuFilter size={11}/>Filters</button></div>
        {filtersOpen && <div className="supplier-document-extra-filter"><span>Showing records by selected category and status.</span><button type="button" onClick={() => { setSelectedCategory('All documents'); setStatus('All status'); setSearch(''); resetPage(); }}>Reset filters</button></div>}
        <DataTable
          label="Documents"
          framed={false}
          minWidthClass="min-w-150"
          rows={rows}
          rowKey={(document) => document.id}
          activeRow={{ activeKey: selectedDocument?.id, onActivate: setSelectedDocument }}
          empty={{ title: 'No documents match these filters.' }}
          summary={`Showing ${rows.length ? (currentPage - 1) * 7 + 1 : 0}–${Math.min(currentPage * 7, filtered.length)} of ${filtered.length} documents`}
          pagination={{ page: currentPage, pageCount: pages, onPageChange: setPage }}
          columns={[
            { key: 'document', header: 'Document', cell: (document) => <div className="flex items-center gap-2"><span className="grid size-7 shrink-0 place-items-center rounded-md bg-brand-50 text-accent dark:bg-brand-900/30"><LuFileText aria-hidden="true" /></span><span className="min-w-0"><strong className="block truncate text-content">{document.name}</strong><small className="text-muted">{document.category} · {document.owner}</small></span></div> },
            { key: 'status', header: 'Status', cell: (document) => <StatusBadge status={supplierDocumentStatus(document.status)} /> },
            { key: 'version', header: 'Version', cell: (document) => document.version },
            { key: 'updated', header: 'Updated', className: 'whitespace-nowrap', cell: (document) => document.updated },
            { key: 'expiry', header: 'Expiry', className: 'whitespace-nowrap', cell: (document) => document.expiry },
            { key: 'view', header: <span className="sr-only">Actions</span>, cell: (document) => <IconButton size="sm" icon={<LuEllipsisVertical />} aria-label={`View ${document.name}`} onClick={(event) => { event.stopPropagation(); setSelectedDocument(document); }} /> },
          ]}
        />
      </section>
    </div>
    {selectedDocument && <div className="supplier-document-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedDocument(null); }}><section className="supplier-document-modal" role="dialog" aria-modal="true" aria-labelledby="supplier-document-modal-title"><button type="button" aria-label="Close document details" onClick={() => setSelectedDocument(null)}>×</button><h2 id="supplier-document-modal-title">{selectedDocument.name}</h2><dl>{[['Category',selectedDocument.category],['Status',selectedDocument.status],['Version',selectedDocument.version],['Updated',selectedDocument.updated],['Expiry',selectedDocument.expiry],['Record reference',selectedDocument.id]].map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section></div>}
  </section>;
}
