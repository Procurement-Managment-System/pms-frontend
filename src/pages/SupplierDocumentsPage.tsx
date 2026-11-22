import { useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent, type ReactNode } from 'react';
import { LuChevronDown, LuChevronLeft, LuChevronRight, LuDownload, LuEllipsis, LuEye, LuGrid2X2, LuList, LuPencil, LuPlus, LuSearch, LuTrash2, LuUpload, LuX } from 'react-icons/lu';
type SupplierDocumentType = 'REGISTRATION_CERTIFICATE' | 'TAX_CLEARANCE' | 'TRADING_LICENSE' | 'BANK_LETTER' | 'OTHER';
import { SupplierFilePreview, supplierFileFormat } from '../components/supplier/SupplierFilePreview.tsx';
import { supplierPortalApi, type SupplierDocument } from '../api/supplierPortal.ts';

type DocumentRow = {
  id: number; document_type: SupplierDocumentType; original_name: string; expiry_date: string | null;
  status: 'PENDING_REVIEW' | 'VERIFIED' | 'REJECTED'; effective_status: string; uploaded_at: string; review_comment?: string;
  localFile?: File;
  localName?: string;
  localType?: SupplierDocumentType;
  localCategory?: string;
  localSizeLabel?: string;
  issueDate?: string;
  description?: string;
  signature?: string;
  locallyEdited?: boolean;
};
type UploadForm = { file: File | null; name: string; category: SupplierDocumentType; issueDate: string; expiryDate: string; description: string; needsSignature: boolean; signature: string };
type Dialog = 'upload' | 'submission' | 'edit' | 'delete' | 'replace' | null;
type Tab = 'All Documents' | 'Required' | 'Expiring Soon' | 'Expired';

const categories: { label: string; value: SupplierDocumentType }[] = [
  { label: 'Registration', value: 'REGISTRATION_CERTIFICATE' },
  { label: 'Tax Compliance', value: 'TAX_CLEARANCE' },
  { label: 'Regulatory', value: 'TRADING_LICENSE' },
  { label: 'Statutory', value: 'OTHER' },
  { label: 'Company', value: 'OTHER' },
  { label: 'Submission', value: 'OTHER' },
  { label: 'Identification', value: 'OTHER' },
  { label: 'Financial', value: 'BANK_LETTER' },
  { label: 'Other', value: 'OTHER' },
];
const requiredTypes: { label: string; value: SupplierDocumentType }[] = [
  { label: 'Business registration certificate', value: 'REGISTRATION_CERTIFICATE' },
  { label: 'Tax clearance certificate', value: 'TAX_CLEARANCE' },
  { label: 'Trading license', value: 'TRADING_LICENSE' },
  { label: 'Bank letter', value: 'BANK_LETTER' },
];
const emptyUpload: UploadForm = { file: null, name: '', category: 'OTHER', issueDate: '', expiryDate: '', description: '', needsSignature: false, signature: '' };
const submissions: { id: number; date: string; signature: string }[] = [];
const extensions = ['.pdf', '.png', '.jpg', '.jpeg', '.doc', '.docx', '.xls', '.xlsx'];

function useObjectUrl(file: Blob | null) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) { setUrl(null); return; }
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url;
}

function displayName(document: DocumentRow) { return document.localName ?? document.original_name; }
function documentType(document: DocumentRow) { return document.localType ?? document.document_type; }
function fileDetails(document: DocumentRow) {
  const format = supplierFileFormat(displayName(document));
  const extension = displayName(document).split('.').pop()?.toLowerCase() ?? '';
  const fileType = format === 'excel' ? (extension === 'csv' ? 'CSV' : 'XLSX') : format === 'word' ? (extension === 'doc' ? 'DOC' : 'DOCX') : format === 'image' ? extension.toUpperCase() : format === 'powerpoint' ? (extension === 'ppt' ? 'PPT' : 'PPTX') : format === 'archive' ? extension.toUpperCase() : 'FILE';
  const size = document.localSizeLabel ?? (document.localFile ? `${(document.localFile.size / 1024).toFixed(0)} KB` : 'Size not provided');
  return `${fileType} · ${size}`;
}
function categoryName(document: DocumentRow) {
  if (document.localCategory) return document.localCategory;
  const preferred = categories.find((item) => item.value === documentType(document) && item.label !== 'Other');
  return preferred?.label ?? 'Other';
}
function statusName(document: DocumentRow) {
  if (document.expiry_date) {
    const expiry = new Date(`${document.expiry_date}T00:00:00`);
    const daysRemaining = Math.ceil((expiry.getTime() - new Date().setHours(0, 0, 0, 0)) / 86_400_000);
    if (daysRemaining >= 0 && daysRemaining <= 60 && document.effective_status.toUpperCase() !== 'EXPIRED') return 'Expiring Soon';
  }
  const value = (document.effective_status || document.status).toUpperCase();
  if (value === 'EXPIRED') return 'Expired';
  if (value === 'VERIFIED') return 'Valid';
  if (value === 'REJECTED') return 'Rejected';
  return 'Pending Review';
}
function statusTone(document: DocumentRow) {
  const status = statusName(document);
  return status === 'Valid' ? 'valid' : status === 'Expiring Soon' ? 'expiring' : status === 'Expired' ? 'expired' : status === 'Rejected' ? 'rejected' : 'pending';
}
function dateLabel(value: string | null | undefined) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}
function formatFromName(name: string) {
  return supplierFileFormat(name);
}
function DocumentFileIcon({ name }: { name: string }) {
  const format = formatFromName(name);
  const extension = name.split('.').pop()?.toLowerCase() ?? '';
  const mark = format === 'pdf' ? 'PDF' : format === 'excel' ? (extension === 'csv' ? 'CSV' : 'X') : format === 'word' ? 'W' : format === 'image' ? '▧' : format === 'powerpoint' ? 'P' : format === 'archive' ? 'ZIP' : 'FILE';
  return <span className={`supplier-file-icon supplier-file-icon-${format}`} aria-label={`${format} file`}>{mark}</span>;
}

function SignaturePad({ value, onChange, label = 'Draw your signature' }: { value: string; onChange: (value: string) => void; label?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !value) return;
    const image = new Image();
    image.onload = () => canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.src = value;
  }, [value]);
  function point(event: PointerEvent<HTMLCanvasElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: (event.clientX - box.left) * (event.currentTarget.width / box.width), y: (event.clientY - box.top) * (event.currentTarget.height / box.height) };
  }
  function begin(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = event.currentTarget;
    canvas.setPointerCapture(event.pointerId);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawing.current = true;
    const current = point(event);
    ctx.beginPath(); ctx.moveTo(current.x, current.y); ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#1d2939';
  }
  function move(event: PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const current = point(event);
    const context = event.currentTarget.getContext('2d');
    if (!context) return;
    context.lineTo(current.x, current.y); context.stroke();
  }
  function finish() {
    if (!drawing.current) return;
    drawing.current = false;
    const canvas = canvasRef.current;
    if (canvas) onChange(canvas.toDataURL('image/png'));
  }
  function clear() {
    const canvas = canvasRef.current;
    canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    onChange('');
  }
  return <div className="supplier-signature-field"><div className="supplier-signature-label"><span>{label}</span><button type="button" onClick={clear}>Clear signature</button></div><canvas ref={canvasRef} width={560} height={130} aria-label="Signature drawing area" onPointerDown={begin} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish}/>{value && <img src={value} alt="Signature preview" className="supplier-signature-preview"/>}<small>Draw with a mouse, stylus or touch. The signature stays in this page session only.</small></div>;
}

function Popup({ title, onClose, children, className = '' }: { title: string; onClose: () => void; children: ReactNode; className?: string }) {
  return <div className="supplier-document-popup-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className={`supplier-document-popup ${className}`} role="dialog" aria-modal="true" aria-labelledby="supplier-popup-title"><header><h2 id="supplier-popup-title">{title}</h2><button type="button" aria-label="Close popup" onClick={onClose}><LuX/></button></header>{children}</section></div>;
}

export function SupplierDocumentsPage() {
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Categories');
  const [tab, setTab] = useState<Tab>('All Documents');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [view, setView] = useState<'list' | 'grid'>('list');
  const [selectedDocument, setSelectedDocument] = useState<DocumentRow | null>(null);
  const [previewBlob, setPreviewBlob] = useState<{ key: string; blob: Blob } | null>(null);
  const [previewError, setPreviewError] = useState('');
  const [previewPage, setPreviewPage] = useState(1);
  const [previewZoom, setPreviewZoom] = useState(100);
  const [menuId, setMenuId] = useState<number | null>(null);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0 });
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [uploadForm, setUploadForm] = useState<UploadForm>(emptyUpload);
  const [uploadReview, setUploadReview] = useState(false);
  const [editTarget, setEditTarget] = useState<DocumentRow | null>(null);
  const [editForm, setEditForm] = useState({ name: '', category: 'OTHER' as SupplierDocumentType, issueDate: '', expiryDate: '', description: '' });
  const [deleteTarget, setDeleteTarget] = useState<DocumentRow | null>(null);
  const [replaceTarget, setReplaceTarget] = useState<DocumentRow | null>(null);
  const [replaceFile, setReplaceFile] = useState<File | null>(null);
  const [uploadZoom, setUploadZoom] = useState(100);
  const [uploadPage, setUploadPage] = useState(1);
  const [replaceZoom, setReplaceZoom] = useState(100);
  const [replacePage, setReplacePage] = useState(1);
  const [submissionStep, setSubmissionStep] = useState(1);
  const [submissionProfile, setSubmissionProfile] = useState({ name: '', registration: '', taxId: '', contactPerson: '', email: '', phone: '' });
  const [submissionDocs, setSubmissionDocs] = useState<number[]>([]);
  const [declarationAccepted, setDeclarationAccepted] = useState(false);
  const [submissionSignature, setSubmissionSignature] = useState('');
  const [returnToSubmission, setReturnToSubmission] = useState(false);
  const uploadInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const uploadUrl = useObjectUrl(uploadForm.file);
  const replaceUrl = useObjectUrl(replaceFile);
  const previewUrl = useObjectUrl(previewBlob?.blob ?? null);

  useEffect(() => {
    const controller = new AbortController();
    supplierPortalApi.documents(controller.signal).then((records) => {
      setDocuments(records.map((record: SupplierDocument) => ({ ...record, document_type: record.document_type as SupplierDocumentType })));
      setActionError('');
    }).catch((reason: unknown) => { if (!controller.signal.aborted) setActionError(reason instanceof Error ? reason.message : 'Unable to load supplier documents.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  const previewKey = selectedDocument ? `${selectedDocument.id}:${selectedDocument.localFile?.name ?? ''}:${selectedDocument.localFile?.lastModified ?? ''}` : '';
  useEffect(() => {
    if (!selectedDocument) { setPreviewBlob(null); setPreviewError(''); return; }
    if (selectedDocument.localFile) { setPreviewBlob({ key: previewKey, blob: selectedDocument.localFile }); setPreviewError(''); return; }
    const controller = new AbortController();
    supplierPortalApi.downloadDocument(selectedDocument.id, controller.signal).then((blob) => { setPreviewBlob({ key: previewKey, blob }); setPreviewError(''); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) { setPreviewBlob(null); setPreviewError(reason instanceof Error ? reason.message : 'Document preview could not be loaded.'); } });
    return () => controller.abort();
  }, [selectedDocument?.id, selectedDocument?.localFile, previewKey]);

  const tabCounts: Record<Tab, number> = {
    'All Documents': documents.length,
    Required: documents.filter((document) => requiredTypes.some((type) => type.value === documentType(document))).length,
    'Expiring Soon': documents.filter((document) => statusName(document) === 'Expiring Soon').length,
    Expired: documents.filter((document) => statusName(document) === 'Expired').length,
  };
  const filtered = useMemo(() => documents.filter((document) => {
    const term = search.trim().toLowerCase();
    const textMatch = !term || `${displayName(document)} ${categoryName(document)} ${document.description ?? ''} ${document.id}`.toLowerCase().includes(term);
    const categoryMatch = selectedCategory === 'All Categories' || categoryName(document) === selectedCategory;
    const status = statusName(document);
    const tabMatch = tab === 'All Documents' || (tab === 'Required' ? requiredTypes.some((type) => type.value === documentType(document)) : tab === 'Expiring Soon' ? status === 'Expiring Soon' : status === 'Expired');
    return textMatch && categoryMatch && tabMatch;
  }), [documents, search, selectedCategory, tab]);
  const pages = Math.max(1, Math.ceil(filtered.length / 7));
  const currentPage = Math.min(page, pages);
  const rows = filtered.slice((currentPage - 1) * 7, currentPage * 7);
  const currentPreviewBlob = previewBlob?.key === previewKey ? previewBlob.blob : null;
  const uploadPreview = uploadForm.file;
  const replacePreview = replaceFile;
  const uploadedTypeSet = new Set(documents.map(documentType));
  const selectedDocumentIndex = selectedDocument ? documents.findIndex((item) => item.id === selectedDocument.id) : -1;
  const selectedExpiryDays = selectedDocument?.expiry_date
    ? Math.ceil((new Date(`${selectedDocument.expiry_date}T00:00:00`).getTime() - new Date().setHours(0, 0, 0, 0)) / 86_400_000)
    : null;

  function updateUpload<K extends keyof UploadForm>(key: K, value: UploadForm[K]) { setUploadForm((current) => ({ ...current, [key]: value })); }
  function chooseUpload(file?: File) {
    if (!file) return;
    const extension = `.${file.name.split('.').pop()?.toLowerCase() ?? ''}`;
    if (!extensions.includes(extension)) { setActionError('Choose a PDF, Excel, Word or image document supported by the supplier portal.'); return; }
    if (file.size > 5 * 1024 * 1024) { setActionError('Choose a document smaller than 5 MB.'); return; }
    setActionError(''); setUploadReview(false);
    setUploadForm((current) => ({ ...current, file, name: current.name || file.name }));
  }
  function openUpload() { setUploadForm(emptyUpload); setUploadReview(false); setReturnToSubmission(false); setActionError(''); setDialog('upload'); }
  function closeUpload() {
    if (busy) return;
    setDialog(returnToSubmission ? 'submission' : null);
    setReturnToSubmission(false);
    setActionError('');
  }
  async function submitUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!uploadReview) {
      if (!uploadForm.file || !uploadForm.name.trim()) { setActionError('Choose a file and enter a document name.'); return; }
      if (uploadForm.needsSignature && !uploadForm.signature) { setActionError('Add your signature or turn off the optional signature requirement.'); return; }
      setActionError(''); setUploadReview(true); return;
    }
    if (!uploadForm.file || !uploadForm.name.trim()) { setActionError('Choose a file and enter a document name.'); return; }
    if (uploadForm.needsSignature && !uploadForm.signature) { setActionError('Add your signature or turn off the optional signature requirement.'); return; }
    const body = new FormData(); body.append('document_type', uploadForm.category); body.append('file', uploadForm.file);
    if (uploadForm.expiryDate) body.append('expiry_date', uploadForm.expiryDate);
    setBusy(true); setActionError('');
    try {
      const saved = await supplierPortalApi.uploadDocument(body);
      setDocuments((current) => [{ ...saved, document_type: saved.document_type as SupplierDocumentType }, ...current]);
      setTab('All Documents'); setSelectedCategory('All Categories'); setSearch(''); setPage(1); setDialog(returnToSubmission ? 'submission' : null); setReturnToSubmission(false);
      setNotice(`${saved.original_name} uploaded and sent for review.`);
    } catch (reason) { setActionError(reason instanceof Error ? reason.message : 'Document upload failed.'); }
    finally { setBusy(false); }
  }
  async function downloadDocument(document: DocumentRow) {
    try {
      const blob = document.localFile ?? await supplierPortalApi.downloadDocument(document.id);
      const url = URL.createObjectURL(blob);
      const anchor = window.document.createElement('a'); anchor.href = url; anchor.download = displayName(document); anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (reason) { setNotice(reason instanceof Error ? reason.message : 'The document could not be downloaded.'); }
  }
  function openEdit(document: DocumentRow) {
    setEditTarget(document); setActionError('Document metadata update is not supported by the backend.'); setNotice('Document metadata update is not supported by the backend.'); setMenuId(null);
  }
  function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editTarget || !editForm.name.trim()) { setActionError('Document name is required.'); return; }
    const updated = { ...editTarget, localName: editForm.name.trim(), localType: editForm.category, issueDate: editForm.issueDate, expiry_date: editForm.expiryDate || null, description: editForm.description.trim(), locallyEdited: true };
    setDocuments((current) => current.map((item) => item.id === editTarget.id ? updated : item));
    if (selectedDocument?.id === updated.id) setSelectedDocument(updated);
    setDialog(null); setNotice('Document details could not be saved because the backend does not support metadata updates.');
  }
  function startReplace(document: DocumentRow) { setReplaceTarget(document); setReplaceFile(null); setActionError('Replacing an existing document is not supported by the backend.'); setNotice('Replacing an existing document is not supported by the backend.'); setMenuId(null); }
  function chooseReplacement(file?: File) {
    if (!file) return;
    const extension = `.${file.name.split('.').pop()?.toLowerCase() ?? ''}`;
    if (!extensions.includes(extension)) { setActionError('Choose a supported document file.'); return; }
    if (file.size > 5 * 1024 * 1024) { setActionError('Choose a document smaller than 5 MB.'); return; }
    setReplaceFile(file); setActionError('');
  }
  async function confirmDelete() {
    if (!deleteTarget) return;
    if (deleteTarget.status === 'VERIFIED') { setActionError('Verified documents are protected from deletion.'); return; }
    setBusy(true); setActionError('');
    try { await supplierPortalApi.deleteDocument(deleteTarget.id); setDocuments((current) => current.filter((item) => item.id !== deleteTarget.id)); if (selectedDocument?.id === deleteTarget.id) setSelectedDocument(null); setDialog(null); setNotice('Document deleted.'); }
    catch (reason) { setActionError(reason instanceof Error ? reason.message : 'Document could not be deleted.'); }
    finally { setBusy(false); }
  }
  function openSubmissionForm() {
    setActionError('Submission Form is not supported by an endpoint; no data will be submitted.');
    setNotice('Supporting documents can be uploaded individually. A consolidated submission workflow is not available from the backend.');
  }
  function toggleSubmissionDocument(id: number) { setSubmissionDocs((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]); }
  function nextSubmissionStep() {
    if (submissionStep === 1 && (!submissionProfile.name.trim() || !submissionProfile.email.trim())) { setActionError('Supplier name and email are required.'); return; }
    if (submissionStep === 2 && requiredTypes.some((type) => !uploadedTypeSet.has(type.value))) { setActionError('Upload each missing required document before continuing.'); return; }
    if (submissionStep === 2 && requiredTypes.some((type) => !documents.some((document) => documentType(document) === type.value && submissionDocs.includes(document.id)))) { setActionError('Select each required document for this submission.'); return; }
    setActionError(''); setSubmissionStep((step) => Math.min(3, step + 1));
  }
  function submitChecklist() {
    setActionError('Submission Form does not have a backend endpoint; no submission was sent.');
  }
  function confirmReplace() { setActionError('Replacing a document is not supported by the backend.'); }
  function chooseDocumentsFromSubmission(id: number) {
    const document = documents.find((item) => item.id === id);
    if (!document) return;
    setSelectedDocument(document);
  }

  return <section className="supplier-documents-page" aria-label="Supplier document management">
    <header className="supplier-documents-heading"><div><h1>Document Management</h1><p>Upload, view and manage your company, compliance and statutory documents.</p></div><div className="supplier-documents-header-actions"><button className="supplier-submission-form" type="button" onClick={openSubmissionForm}><LuPencil/>Submission Form</button><button className="supplier-upload-button" type="button" onClick={openUpload}><LuPlus/>Upload Documents</button></div></header>
    {notice && <div className="supplier-documents-notice" role="status">{notice}<button type="button" aria-label="Dismiss notice" onClick={() => setNotice('')}><LuX size={12}/></button></div>}{actionError && !dialog && <p role="alert" className="supplier-popup-error">{actionError}</p>}
    <nav className="supplier-document-tabs" aria-label="Document status">{(['All Documents', 'Required', 'Expiring Soon', 'Expired'] as Tab[]).map((item) => <button type="button" key={item} className={tab === item ? 'active' : ''} onClick={() => { setTab(item); setPage(1); }}>{item} ({tabCounts[item]})</button>)}</nav>
    <div className="supplier-document-workspace"><section className="supplier-document-table-panel" aria-label="Document list">
      <div className="supplier-document-controls"><label className="supplier-document-search"><LuSearch/><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search documents..." aria-label="Search documents"/></label><label className="supplier-category-select"><select aria-label="Filter by category" value={selectedCategory} onChange={(event) => { setSelectedCategory(event.target.value); setPage(1); }}><option>All Categories</option>{[...new Set(documents.map(categoryName))].map((category) => <option key={category}>{category}</option>)}</select><LuChevronDown/></label><div className="supplier-view-toggle"><button type="button" aria-label="List view" className={view === 'list' ? 'active' : ''} onClick={() => setView('list')}><LuList/></button><button type="button" aria-label="Grid view" className={view === 'grid' ? 'active' : ''} onClick={() => setView('grid')}><LuGrid2X2/></button></div></div>
      {loading ? <div className="supplier-document-empty" role="status">Loading supplier documents…</div> : view === 'list' ? <div className="supplier-document-table-scroll"><table className="supplier-documents-table"><thead><tr><th><input type="checkbox" aria-label="Select all documents"/></th><th>Document Name</th><th>Category</th><th>Date Uploaded</th><th>Expiry Date</th><th>Status</th><th>Actions</th></tr></thead><tbody>{rows.map((document) => <tr key={document.id} className={selectedDocument?.id === document.id ? 'selected' : ''} onClick={() => { setPreviewPage(1); setPreviewZoom(100); setSelectedDocument(document); }}><td><input type="checkbox" aria-label={`Select ${displayName(document)}`} onClick={(event) => event.stopPropagation()}/></td><td><DocumentFileIcon name={displayName(document)}/><span className="supplier-file-name"><strong title={displayName(document)}>{displayName(document)}</strong><small>{fileDetails(document)}</small></span></td><td><span className="supplier-document-category">{categoryName(document)}</span></td><td>{dateLabel(document.uploaded_at)}</td><td>{dateLabel(document.expiry_date)}</td><td><span className={`supplier-document-status ${statusTone(document)}`}>{statusName(document)}</span></td><td><div className="supplier-row-actions"><button type="button" aria-label={`Preview ${displayName(document)}`} onClick={(event) => { event.stopPropagation(); setPreviewPage(1); setPreviewZoom(100); setSelectedDocument(document); }}><LuEye/></button><button type="button" aria-label={`Download ${displayName(document)}`} onClick={(event) => { event.stopPropagation(); void downloadDocument(document); }}><LuDownload/></button><button type="button" aria-label={`More actions for ${displayName(document)}`} onClick={(event) => { event.stopPropagation(); const rect = event.currentTarget.getBoundingClientRect(); setMenuPosition({ top: rect.bottom + 154 > window.innerHeight ? Math.max(8, rect.top - 154) : rect.bottom + 2, left: Math.max(8, Math.min(rect.right - 164, window.innerWidth - 172)) }); setMenuId(menuId === document.id ? null : document.id); }}><LuEllipsis/></button>{menuId === document.id && <div className="supplier-row-menu" style={menuPosition}><button type="button" onClick={(event) => { event.stopPropagation(); openEdit(document); }}><LuPencil/>Update Details</button><button type="button" onClick={(event) => { event.stopPropagation(); startReplace(document); }}><LuUpload/>Replace File</button><button type="button" onClick={(event) => { event.stopPropagation(); setDeleteTarget(document); setDialog('delete'); setMenuId(null); }}><LuTrash2/>Delete</button></div>}</div></td></tr>)}</tbody></table>{rows.length === 0 && <div className="supplier-document-empty">{filtered.length ? 'No documents are on this page.' : 'No documents match these filters.'}</div>}</div> : <div className="supplier-document-grid">{rows.map((document) => <button type="button" key={document.id} onClick={() => setSelectedDocument(document)}><DocumentFileIcon name={displayName(document)}/><strong>{displayName(document)}</strong><small>{categoryName(document)} · {dateLabel(document.expiry_date)}</small></button>)}</div>}
      <footer className="supplier-document-pagination"><span>Showing {rows.length ? (currentPage - 1) * 7 + 1 : 0}–{Math.min(currentPage * 7, filtered.length)} of {filtered.length} documents</span><div><button type="button" aria-label="Previous page" disabled={currentPage <= 1} onClick={() => setPage(Math.max(1, currentPage - 1))}><LuChevronLeft/></button><span>{currentPage} / {pages}</span><button type="button" aria-label="Next page" disabled={currentPage >= pages} onClick={() => setPage(Math.min(pages, currentPage + 1))}><LuChevronRight/></button></div></footer>
    </section></div>
    {selectedDocument && <div className="supplier-document-preview-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedDocument(null); }}><aside className="supplier-document-preview supplier-document-viewer" aria-label="Document preview" role="dialog" aria-modal="true" aria-labelledby="supplier-document-viewer-title">
      <header className="supplier-document-viewer-header"><DocumentFileIcon name={displayName(selectedDocument)}/><div><strong id="supplier-document-viewer-title">{displayName(selectedDocument)}</strong><small>{fileDetails(selectedDocument)}</small></div><span className={`supplier-document-status ${statusTone(selectedDocument)}`}>{statusName(selectedDocument)}</span><button type="button" aria-label="Previous document" disabled={selectedDocumentIndex <= 0} onClick={() => { const previous = documents[selectedDocumentIndex - 1]; if (previous) { setSelectedDocument(previous); setPreviewPage(1); setPreviewZoom(100); } }}><LuChevronLeft/></button><button type="button" aria-label="Next document" disabled={selectedDocumentIndex < 0 || selectedDocumentIndex >= documents.length - 1} onClick={() => { const next = documents[selectedDocumentIndex + 1]; if (next) { setSelectedDocument(next); setPreviewPage(1); setPreviewZoom(100); } }}><LuChevronRight/></button><button type="button" aria-label="Close document preview" onClick={() => setSelectedDocument(null)}><LuX/></button></header>
      {previewError ? <div className="supplier-real-preview-note" role="alert">{previewError}</div> : <SupplierFilePreview file={currentPreviewBlob} url={previewUrl} name={displayName(selectedDocument)} zoom={previewZoom} onZoom={setPreviewZoom} page={previewPage} onPage={setPreviewPage}/>}
      {selectedExpiryDays !== null && <section className={`supplier-document-validity ${selectedExpiryDays < 0 ? 'expired' : selectedExpiryDays <= 60 ? 'expiring' : ''}`}><small>Validity</small><strong>{selectedExpiryDays < 0 ? `${Math.abs(selectedExpiryDays)} days expired` : `${selectedExpiryDays} days left`}</strong><span>{selectedExpiryDays < 0 ? 'Expired' : 'Expires'} {dateLabel(selectedDocument.expiry_date)}</span></section>}
      <section className="supplier-document-viewer-details"><h3>Document details</h3><dl><div><dt>Category</dt><dd>{categoryName(selectedDocument)}</dd></div><div><dt>Type</dt><dd>{fileDetails(selectedDocument).split(' · ')[0]}</dd></div><div><dt>Size</dt><dd>{fileDetails(selectedDocument).split(' · ')[1] ?? 'Size unavailable'}</dd></div><div><dt>Uploaded</dt><dd>{dateLabel(selectedDocument.uploaded_at)}</dd></div><div><dt>Uploaded by</dt><dd>Supplier account</dd></div><div><dt>Admin check</dt><dd>{selectedDocument.status === 'VERIFIED' ? 'Verified' : selectedDocument.status === 'REJECTED' ? 'Rejected' : 'Pending review'}</dd></div></dl></section>
      <footer className="supplier-document-viewer-footer"><span><button type="button" className="download" onClick={() => void downloadDocument(selectedDocument)}><LuDownload/>Download</button><button type="button" onClick={() => window.print()}>Print</button><button type="button" onClick={() => { setSelectedDocument(null); startReplace(selectedDocument); }}><LuUpload/>Replace file</button></span><span><button type="button" className="delete" disabled={selectedDocument.status === 'VERIFIED'} onClick={() => { setDeleteTarget(selectedDocument); setSelectedDocument(null); setDialog('delete'); }}>Delete</button><button type="button" onClick={() => setSelectedDocument(null)}>Close</button></span></footer>
    </aside></div>}

    {dialog === 'upload' && <Popup title="Upload Documents" className="supplier-upload-popup" onClose={closeUpload}><form onSubmit={(event) => void submitUpload(event)}><div className="supplier-popup-form-grid"><label>Document name<input value={uploadForm.name} onChange={(event) => updateUpload('name', event.target.value)} required/></label><label>Document category<select value={uploadForm.category} onChange={(event) => updateUpload('category', event.target.value as SupplierDocumentType)}>{[...new Map(categories.map((item) => [item.value, item.label])).entries()].map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label>Issue date<input type="date" value={uploadForm.issueDate} onChange={(event) => updateUpload('issueDate', event.target.value)}/></label><label>Expiry date<input type="date" value={uploadForm.expiryDate} onChange={(event) => updateUpload('expiryDate', event.target.value)}/></label><label className="supplier-popup-wide">Description<textarea value={uploadForm.description} onChange={(event) => updateUpload('description', event.target.value)} rows={2}/></label></div><div className="supplier-upload-file-row"><input hidden ref={uploadInput} type="file" accept={extensions.join(',')} onChange={(event) => { chooseUpload(event.target.files?.[0]); event.target.value = ''; }}/><button type="button" className="supplier-submission-form" onClick={() => uploadInput.current?.click()}><LuUpload/>{uploadForm.file ? 'Select Another Document' : 'Choose Document'}</button>{uploadForm.file && <span>{uploadForm.file.name} · {(uploadForm.file.size / 1024).toFixed(0)} KB</span>}</div>{uploadForm.file && <div className="supplier-upload-preview"><DocumentFileIcon name={uploadForm.file.name}/><strong>Selected file preview</strong><div><SupplierFilePreview file={uploadPreview} url={uploadUrl} name={uploadForm.file.name} zoom={uploadZoom} onZoom={setUploadZoom} page={uploadPage} onPage={setUploadPage}/></div></div>}<label className="supplier-signature-checkbox"><input type="checkbox" checked={uploadForm.needsSignature} onChange={(event) => updateUpload('needsSignature', event.target.checked)}/> Add a local signature preview (the API does not store signatures)</label>{uploadForm.needsSignature && <SignaturePad value={uploadForm.signature} onChange={(value) => updateUpload('signature', value)} />}{uploadReview && <div className="supplier-upload-review"><strong>Review before upload</strong><span>{uploadForm.name} · {uploadForm.category}</span><span>Issue date: {uploadForm.issueDate || 'Not provided'} · Expiry: {uploadForm.expiryDate || 'Not provided'}</span><span>Signature preview: {uploadForm.needsSignature ? 'shown locally only; not uploaded' : 'not requested'}</span>{uploadForm.signature && <img src={uploadForm.signature} alt="Signature review"/>}</div>}{actionError && <p className="supplier-popup-error" role="alert">{actionError}</p>}<p className="supplier-popup-note">Uploads are sent to the supplier document service. The API accepts the document category, file and optional expiry date; names, descriptions and signatures are not stored by this endpoint.</p><footer><button type="button" onClick={closeUpload}>Cancel</button><button type="button" onClick={() => setUploadReview(false)} hidden={!uploadReview} disabled={busy}>Back to Edit</button><button type="submit" disabled={busy || !uploadForm.file}>{busy ? 'Uploading…' : uploadReview ? 'Confirm Upload' : 'Review Document'}</button></footer></form></Popup>}

    {dialog === 'submission' && <Popup title="Supplier Document Submission" className="supplier-submission-popup" onClose={() => setDialog(null)}><div className="supplier-submission-progress"><span className={submissionStep >= 1 ? 'active' : ''}>1 Supplier Information</span><span className={submissionStep >= 2 ? 'active' : ''}>2 Document Checklist</span><span className={submissionStep >= 3 ? 'active' : ''}>3 Declaration &amp; Signature</span></div>{submissionStep === 1 && <div className="supplier-popup-form-grid">{([['name','Supplier name'],['registration','Registration number'],['taxId','TIN'],['contactPerson','Contact person'],['email','Email'],['phone','Phone number']] as const).map(([key,label]) => <label key={key}>{label}<input value={submissionProfile[key]} onChange={(event) => setSubmissionProfile((current) => ({ ...current, [key]: event.target.value }))} required={key === 'name' || key === 'email'}/></label>)}</div>}{submissionStep === 2 && <div className="supplier-checklist">{requiredTypes.map((type) => { const matches = documents.filter((document) => documentType(document) === type.value); return <section key={type.value}><strong>{type.label}</strong>{matches.length ? matches.map((document) => <label key={document.id}><input type="checkbox" checked={submissionDocs.includes(document.id)} onChange={() => toggleSubmissionDocument(document.id)}/><span>{displayName(document)} · {statusName(document)}</span><button type="button" onClick={() => chooseDocumentsFromSubmission(document.id)}>Preview</button></label>) : <div className="supplier-missing-doc"><small className="missing">Missing</small><button type="button" onClick={() => { setUploadForm({ ...emptyUpload, category: type.value }); setUploadReview(false); setSubmissionStep(2); setReturnToSubmission(true); setDialog('upload'); }}>Upload now</button></div>}</section>; })}</div>}{submissionStep === 3 && <div className="supplier-submission-declaration"><p>I declare that the information and documents selected for this submission are accurate and current.</p><label><input type="checkbox" checked={declarationAccepted} onChange={(event) => setDeclarationAccepted(event.target.checked)}/> I confirm that the supplied information is accurate.</label><SignaturePad value={submissionSignature} onChange={setSubmissionSignature} label="Electronic signature"/><small>Submission date: {dateLabel(new Date().toISOString())}</small></div>}{actionError && <p className="supplier-popup-error" role="alert">{actionError}</p>}{submissions.length > 0 && <div className="supplier-submission-records"><strong>{submissions.length} submission(s) recorded in this page session</strong>{submissions.slice(0, 2).map((record) => <div key={record.id}><span>{dateLabel(record.date)} · {record.id}</span><img src={record.signature} alt="Submitted signature"/></div>)}</div>}<footer><button type="button" onClick={() => setDialog(null)}>Cancel</button>{submissionStep > 1 && <button type="button" onClick={() => { setActionError(''); setSubmissionStep((step) => step - 1); }}>Previous</button>}{submissionStep < 3 ? <button type="button" onClick={nextSubmissionStep}>Next</button> : <button type="button" onClick={submitChecklist}>Submit</button>}</footer></Popup>}

    {dialog === 'edit' && editTarget && <Popup title="Update Details" onClose={() => setDialog(null)}><form onSubmit={saveEdit} className="supplier-popup-form-grid"><label>Document name<input value={editForm.name} onChange={(event) => setEditForm((current) => ({ ...current, name: event.target.value }))} required/></label><label>Category<select value={editForm.category} onChange={(event) => setEditForm((current) => ({ ...current, category: event.target.value as SupplierDocumentType }))}>{[...new Map(categories.map((item) => [item.value, item.label])).entries()].map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label>Issue date<input type="date" value={editForm.issueDate} onChange={(event) => setEditForm((current) => ({ ...current, issueDate: event.target.value }))}/></label><label>Expiry date<input type="date" value={editForm.expiryDate} onChange={(event) => setEditForm((current) => ({ ...current, expiryDate: event.target.value }))}/></label><label className="supplier-popup-wide">Description<textarea rows={3} value={editForm.description} onChange={(event) => setEditForm((current) => ({ ...current, description: event.target.value }))}/></label>{actionError && <p className="supplier-popup-error supplier-popup-wide" role="alert">{actionError}</p>}<p className="supplier-popup-note supplier-popup-wide">These edits are local to this page session; no document edit API is available.</p><footer className="supplier-popup-wide"><button type="button" onClick={() => setDialog(null)}>Cancel</button><button type="submit">Save Details</button></footer></form></Popup>}

    {dialog === 'replace' && replaceTarget && <Popup title="Replace File" className="supplier-upload-popup" onClose={() => setDialog(null)}><div className="supplier-replace-current"><strong>Current document</strong><span>{displayName(replaceTarget)}</span></div><input hidden ref={replaceInput} type="file" accept={extensions.join(',')} onChange={(event) => { chooseReplacement(event.target.files?.[0]); event.target.value = ''; }}/><button type="button" className="supplier-submission-form" onClick={() => replaceInput.current?.click()}><LuUpload/>{replaceFile ? 'Select Another Document' : 'Choose Replacement File'}</button>{replaceFile && <div className="supplier-upload-preview"><DocumentFileIcon name={replaceFile.name}/><strong>{replaceFile.name}</strong><div><SupplierFilePreview file={replacePreview} url={replaceUrl} name={replaceFile.name} zoom={replaceZoom} onZoom={setReplaceZoom} page={replacePage} onPage={setReplacePage}/></div></div>}{actionError && <p className="supplier-popup-error" role="alert">{actionError}</p>}<p className="supplier-popup-note">Replacing an existing file is unavailable because the backend does not provide a replacement endpoint.</p><footer><button type="button" onClick={() => setDialog(null)}>Cancel</button><button type="button" disabled={!replaceFile} onClick={confirmReplace}>Confirm Replacement</button></footer></Popup>}

    {dialog === 'delete' && deleteTarget && <Popup title="Delete Document?" onClose={() => { if (!busy) { setDialog(null); setActionError(''); } }}><p className="supplier-delete-copy">Delete <strong>{displayName(deleteTarget)}</strong>? This removes the sample from this page session.</p>{deleteTarget.status === 'VERIFIED' && <p className="supplier-popup-error" role="alert">Verified compliance documents are protected and cannot be deleted.</p>}{actionError && <p className="supplier-popup-error" role="alert">{actionError}</p>}<footer><button type="button" disabled={busy} onClick={() => setDialog(null)}>Cancel</button><button type="button" className="supplier-delete-confirm" disabled={busy || deleteTarget.status === 'VERIFIED'} onClick={() => void confirmDelete()}>{busy ? 'Deleting…' : 'Delete Document'}</button></footer></Popup>}
  </section>;
}
