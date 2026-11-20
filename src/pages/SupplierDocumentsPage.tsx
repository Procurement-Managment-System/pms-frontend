import { useMemo, useRef, useState } from 'react';
import { LuCheck, LuChevronDown, LuChevronLeft, LuChevronRight, LuDownload, LuEllipsis, LuEye, LuFileText, LuGrid2X2, LuList, LuMaximize2, LuMinus, LuPlus, LuSearch, LuUpload, LuX } from 'react-icons/lu';

type DocumentStatus = 'Verified' | 'Expiring Soon' | 'Submitted' | 'Review Required' | 'Active' | 'Accepted' | 'Expired';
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
  const [status, setStatus] = useState('All documents');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedDocument, setSelectedDocument] = useState<DocumentRecord | null>(null);
  const [notice, setNotice] = useState('');
  const [view, setView] = useState<'list' | 'grid'>('list');
  const [menuId, setMenuId] = useState<string | null>(null);
  const uploadInput = useRef<HTMLInputElement>(null);
  const tabCounts = { 'All documents': documentRecords.length, Required: documentRecords.filter((document) => ['Company registration documents', 'Tax documents'].includes(document.category)).length, 'Expiring Soon': documentRecords.filter((document) => document.status === 'Expiring Soon').length, Expired: documentRecords.filter((document) => document.status === 'Expired').length };
  const filtered = useMemo(() => documentRecords.filter((document) =>
    (selectedCategory === 'All documents' || document.category === selectedCategory) &&
    (status === 'All documents' || (status === 'Required' ? ['Company registration documents', 'Tax documents'].includes(document.category) : document.status === status)) &&
    (!search.trim() || `${document.name} ${document.category} ${document.id}`.toLowerCase().includes(search.trim().toLowerCase()))), [selectedCategory, status, search]);
  const pages = Math.max(1, Math.ceil(filtered.length / 7));
  const currentPage = Math.min(page, pages);
  const rows = filtered.slice((currentPage - 1) * 7, currentPage * 7);

  function resetPage() { setPage(1); }
  function onUpload(file?: File) { if (file) setNotice(`${file.name} selected. Upload will be available when the document service is connected.`); }

  return <section className="supplier-documents-page" aria-label="Supplier document management">
    <header className="supplier-documents-heading"><div><h1>Document Management</h1><p>Upload, view and manage your company, compliance and statutory documents.</p></div><div className="supplier-documents-header-actions"><button className="supplier-submission-form" type="button" onClick={() => setNotice('Submission form is not connected yet.')}><LuFileText/>Submission Form</button><button className="supplier-upload-button" type="button" onClick={() => uploadInput.current?.click()}><LuPlus/>Upload Documents</button><input ref={uploadInput} type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" hidden onChange={(event) => { onUpload(event.target.files?.[0]); event.target.value = ''; }}/></div></header>
    {notice && <div className="supplier-documents-notice" role="status">{notice}<button type="button" aria-label="Dismiss upload notice" onClick={() => setNotice('')}><LuX size={12}/></button></div>}
    <nav className="supplier-document-tabs" aria-label="Document status">{(['All documents','Required','Expiring Soon','Expired'] as const).map((item) => <button type="button" key={item} className={status === item ? 'active' : ''} onClick={() => { setStatus(item); resetPage(); }}>{item} ({tabCounts[item]})</button>)}</nav>
    <div className="supplier-document-workspace">
      <section className="supplier-document-table-panel" aria-label="Document list">
        <div className="supplier-document-controls"><label className="supplier-document-search"><LuSearch/><input value={search} onChange={(event) => { setSearch(event.target.value); resetPage(); }} placeholder="Search documents..." aria-label="Search documents"/></label><label className="supplier-category-select"><select aria-label="Filter by category" value={selectedCategory} onChange={(event) => { setSelectedCategory(event.target.value); resetPage(); }}><option value="All documents">All Categories</option>{categories.map(([name]) => <option key={name}>{name}</option>)}</select><LuChevronDown/></label><div className="supplier-view-toggle"><button type="button" aria-label="List view" className={view === 'list' ? 'active' : ''} onClick={() => setView('list')}><LuList/></button><button type="button" aria-label="Grid view" className={view === 'grid' ? 'active' : ''} onClick={() => setView('grid')}><LuGrid2X2/></button></div></div>
        {view === 'list' ? <div className="supplier-documents-table-scroll"><table className="supplier-documents-table"><thead><tr><th><input type="checkbox" aria-label="Select all documents"/></th><th>Document Name</th><th>Category</th><th>Date Uploaded</th><th>Expiry Date</th><th>Status</th><th>Actions</th></tr></thead><tbody>{rows.map((document) => <tr key={document.id} className={selectedDocument?.id === document.id ? 'selected' : ''} onClick={() => setSelectedDocument(document)}><td><input type="checkbox" aria-label={`Select ${document.name}`} onClick={(event) => event.stopPropagation()}/></td><td><span className="supplier-file-icon">{document.name.toLowerCase().endsWith('.xlsx') ? 'XLS' : 'PDF'}</span><span className="supplier-file-name"><strong>{document.name}</strong><small>{document.version} · {document.id}</small></span></td><td>{document.category.replace(' documents','')}</td><td>{document.updated}</td><td>{document.expiry}</td><td><span className={`supplier-document-status ${document.status === 'Verified' || document.status === 'Accepted' || document.status === 'Active' ? 'valid' : document.status === 'Expiring Soon' ? 'expiring' : 'pending'}`}>{document.status}</span></td><td><div className="supplier-row-actions"><button type="button" aria-label={`Preview ${document.name}`} onClick={(event) => { event.stopPropagation(); setSelectedDocument(document); }}><LuEye/></button><button type="button" aria-label={`Download ${document.name}`} onClick={(event) => { event.stopPropagation(); setNotice(`Download is unavailable until the document service is connected.`); }}><LuDownload/></button><button type="button" aria-label={`More actions for ${document.name}`} onClick={(event) => { event.stopPropagation(); setMenuId(menuId === document.id ? null : document.id); }}><LuEllipsis/></button>{menuId === document.id && <div className="supplier-row-menu"><button onClick={() => { setSelectedDocument(document); setMenuId(null); }}>Update Details</button><button onClick={() => { setNotice(`Choose a replacement file for ${document.name}.`); uploadInput.current?.click(); setMenuId(null); }}>Replace File</button><button onClick={() => { setNotice('Delete is unavailable until the document service is connected.'); setMenuId(null); }}>Delete</button></div>}</div></td></tr>)}</tbody></table>{rows.length === 0 && <div className="supplier-document-empty">No documents match these filters.</div>}</div> : <div className="supplier-document-grid">{rows.map((document) => <button type="button" key={document.id} className={selectedDocument?.id === document.id ? 'selected' : ''} onClick={() => setSelectedDocument(document)}><span className="supplier-file-icon">PDF</span><strong>{document.name}</strong><small>{document.category} · {document.expiry}</small></button>)}</div>}
        <footer className="supplier-document-pagination"><span>Showing {rows.length ? (currentPage - 1) * 7 + 1 : 0}–{Math.min(currentPage * 7, filtered.length)} of {filtered.length} documents</span><div><button type="button" aria-label="Previous page" disabled={currentPage <= 1} onClick={() => setPage(Math.max(1, currentPage - 1))}><LuChevronLeft/></button><span>{currentPage} / {pages}</span><button type="button" aria-label="Next page" disabled={currentPage >= pages} onClick={() => setPage(Math.min(pages, currentPage + 1))}><LuChevronRight/></button></div></footer>
      </section>
      {selectedDocument && <div className="supplier-document-preview-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedDocument(null); }}><aside className="supplier-document-preview" aria-label="Document preview" role="dialog" aria-modal="true">{selectedDocument ? <><header><span className="supplier-file-icon">PDF</span><div><strong>{selectedDocument.name}</strong><small>{selectedDocument.version} · 1.0 MB</small></div><button type="button" aria-label="Close document preview" onClick={() => setSelectedDocument(null)}><LuX/></button></header><div className="supplier-preview-toolbar"><span>1 / 2</span><button type="button" aria-label="Zoom out"><LuMinus/></button><button type="button" aria-label="Zoom in"><LuPlus/></button><button type="button" aria-label="Download document" onClick={() => setNotice('Document download is unavailable until the document service is connected.')}><LuDownload/></button><button type="button" aria-label="Open preview"><LuMaximize2/></button></div><div className="supplier-pdf-stage"><article className="supplier-pdf-page"><div className="supplier-pdf-brand"><span>✦</span><div><b>NSSF</b><small>National Social Security Fund</small></div></div><h3>{selectedDocument.name}</h3><hr/><dl><dt>Employer:</dt><dd>{selectedDocument.owner === 'M. Bello' ? 'Peace Suppliers Ltd' : 'GreenHill Supplier Ltd'}</dd><dt>Reference:</dt><dd>{selectedDocument.id}</dd><dt>Category:</dt><dd>{selectedDocument.category.replace(' documents','')}</dd><dt>Valid Until:</dt><dd>{selectedDocument.expiry}</dd></dl><div className="supplier-pdf-compliant"><LuCheck/> Compliant</div><div className="supplier-pdf-signature">✓</div></article></div></> : <div className="supplier-preview-empty"><LuFileText/><strong>Select a document</strong><span>Choose a row to preview its details.</span></div>}</aside>
    </div>
  </section>;
}
