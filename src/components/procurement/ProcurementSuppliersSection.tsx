import { useEffect, useRef, useState } from 'react';
import { suppliersApi, type StaffSupplier, type StaffSupplierDocument } from '../../api/suppliers.ts';
import { Dialog, Input, SearchInput } from '../../design-system/ui/index.ts';
import { FinanceDecisionDialog } from '../finance/FinanceDecisionDialog.tsx';
import { SupplierRegistrationWorkspace } from './SupplierRegistrationWorkspace.tsx';

type Review = { action: 'approve' | 'reject' } | { action: 'verify' | 'reject'; document: StaffSupplierDocument };

export function ProcurementSuppliersSection({ createRequest }: { createRequest: number }) {
  const lastCreate = useRef(createRequest);
  const saving = useRef(false);
  const [registering, setRegistering] = useState(false);
  const [rows, setRows] = useState<StaffSupplier[]>([]);
  const [pending, setPending] = useState(false);
  const [search, setSearch] = useState('');
  const [revision, refresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState<StaffSupplier | null>(null);
  const supplierId = selected?.id;
  const [documents, setDocuments] = useState<StaffSupplierDocument[]>([]);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [documentError, setDocumentError] = useState('');
  const [review, setReview] = useState<Review | null>(null);
  const [account, setAccount] = useState('');
  const [primary, setPrimary] = useState(false);
  const [linking, setLinking] = useState(false);

  useEffect(() => {
    if (createRequest !== lastCreate.current) {
      lastCreate.current = createRequest;
      setRegistering(true);
    }
  }, [createRequest]);

  useEffect(() => {
    const controller = new AbortController();
    void suppliersApi.list(pending, controller.signal).then((result) => {
      if (!controller.signal.aborted) setRows(result);
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Suppliers could not be loaded.');
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [pending, revision]);

  useEffect(() => {
    if (supplierId == null) return;
    const controller = new AbortController();
    void suppliersApi.documents(supplierId, controller.signal).then((result) => {
      if (!controller.signal.aborted) setDocuments(result);
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) setDocumentError(reason instanceof Error ? reason.message : 'Documents could not be loaded.');
    }).finally(() => { if (!controller.signal.aborted) setDocumentsLoading(false); });
    return () => controller.abort();
  }, [supplierId]);

  function open(supplier: StaffSupplier) {
    setAccount('');
    setPrimary(false);
    setNotice('');
    setDocumentError('');
    setDocuments([]);
    setDocumentsLoading(true);
    setSelected(supplier);
  }

  async function decide(reason: string) {
    if (!review || !selected) return;
    if ('document' in review) {
      const updated = await suppliersApi.reviewDocument(selected.id, review.document.id, review.action, reason);
      setDocuments((current) => current.map((document) => document.id === updated.id ? updated : document));
      return;
    }
    const updated = review.action === 'approve'
      ? await suppliersApi.approve(selected.id)
      : await suppliersApi.reject(selected.id, reason);
    setSelected(updated);
    window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path: '/api/suppliers/' } }));
    setRows((current) => current.flatMap((row) => row.id !== updated.id ? [row] : pending ? [] : [updated]));
  }

  async function linkAccount(event: React.FormEvent) {
    event.preventDefault();
    const id = Number(account);
    if (!selected || saving.current || !Number.isSafeInteger(id) || id < 1) return;
    saving.current = true;
    setLinking(true);
    setNotice('');
    setDocumentError('');
    try {
      await suppliersApi.linkAccount(selected.id, id, primary);
      setAccount('');
      setNotice('Supplier account linked.');
    } catch (reason) {
      setDocumentError(reason instanceof Error ? reason.message : 'The account could not be linked.');
    } finally {
      saving.current = false;
      setLinking(false);
    }
  }

  const query = search.trim().toLowerCase();
  const visible = rows.filter((row) => [row.name, row.registration_number, row.email].some((value) => value?.toLowerCase().includes(query)));
  return <section className="min-w-0 rounded-xl border border-line bg-panel p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="m-0 text-base font-bold">Supplier directory</h2>
      <button className="primary-button min-h-10" type="button" onClick={() => setRegistering(true)}>Register supplier</button>
    </div>
    <div className="my-3 flex flex-wrap items-center gap-3">
      <SearchInput value={search} onValueChange={setSearch} aria-label="Search suppliers" />
      <label><input type="checkbox" checked={pending} onChange={(event) => { setPending(event.target.checked); setRows([]); setError(''); setLoading(true); }} /> Pending suppliers only</label>
    </div>
    {error && <p role="alert">{error}</p>}
    {loading ? <p role="status">Loading suppliers…</p> : !error && (visible.length ? <div className="overflow-x-auto">
      <table className="w-full min-w-[500px] text-left text-sm"><thead><tr><th>Supplier</th><th>Email</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>{visible.map((supplier) => <tr className="border-t border-line" key={supplier.id}><td>{supplier.name}</td><td>{supplier.email}</td><td>{supplier.status.toLowerCase()}</td><td><button className="secondary-button min-h-10" type="button" onClick={() => open(supplier)}>Manage supplier</button></td></tr>)}</tbody>
      </table>
    </div> : <p>No suppliers match these filters.</p>)}
    {registering && <Dialog open title="Register supplier" onClose={() => setRegistering(false)}><SupplierRegistrationWorkspace onSaved={() => { setError(''); refresh((value) => value + 1); window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path: '/api/suppliers/' } })); }} /></Dialog>}
    {selected && <Dialog open title={selected.name} onClose={() => { if (!linking && !review) setSelected(null); }}>
      <p className="break-words">{selected.contact_person || 'Contact person unavailable'} · {selected.email}</p>
      <p>Status: {selected.status.toLowerCase()}</p>
      {selected.status === 'PENDING' && <div className="flex flex-wrap gap-2">
        <button className="primary-button min-h-10" type="button" onClick={() => setReview({ action: 'approve' })}>Approve supplier</button>
        <button className="secondary-button min-h-10" type="button" onClick={() => setReview({ action: 'reject' })}>Reject supplier</button>
      </div>}
      <h3>Supplier documents</h3>
      {documentsLoading ? <p role="status">Loading documents…</p> : !documents.length && !documentError && <p>No documents uploaded.</p>}
      <ul className="grid gap-2 p-0">{documents.map((document) => <li className="grid gap-1 break-words border-t border-line pt-2" key={document.id}>
        <span>{document.original_name} · {document.effective_status.toLowerCase()}</span>
        <div className="flex flex-wrap gap-2">
          <button className="secondary-button min-h-10" type="button" onClick={() => {
            setDocumentError('');
            void suppliersApi.downloadDocument(selected.id, document).catch((reason: unknown) => setDocumentError(reason instanceof Error ? reason.message : 'The document could not be downloaded.'));
          }}>Download document</button>
          <button className="secondary-button min-h-10" type="button" onClick={() => setReview({ action: 'verify', document })}>Verify document</button>
          <button className="secondary-button min-h-10" type="button" onClick={() => setReview({ action: 'reject', document })}>Reject document</button>
        </div>
      </li>)}</ul>
      <form className="grid gap-2" onSubmit={linkAccount}>
        <label className="grid gap-1">Supplier user ID <Input type="number" min={1} step={1} required value={account} onChange={(event) => setAccount(event.target.value)} /></label>
        <label><input type="checkbox" checked={primary} onChange={(event) => setPrimary(event.target.checked)} /> Primary account</label>
        <button className="secondary-button min-h-10 justify-self-start" type="submit" disabled={linking || !account}>{linking ? 'Linking…' : 'Link account'}</button>
      </form>
      {notice && <p role="status">{notice}</p>}
      {documentError && <p role="alert">{documentError}</p>}
    </Dialog>}
    {review && <FinanceDecisionDialog
      decision={review.action === 'reject' ? 'reject' : 'approve'}
      title={review.action === 'verify' ? 'Verify document' : review.action === 'approve' ? 'Approve supplier' : 'document' in review ? 'Reject document' : 'Reject supplier'}
      confirmationText={review.action === 'verify' ? 'Confirm this supplier document is valid.' : 'Confirm approval of this supplier registration.'}
      onClose={() => setReview(null)}
      onConfirm={decide}
    />}
  </section>;
}
