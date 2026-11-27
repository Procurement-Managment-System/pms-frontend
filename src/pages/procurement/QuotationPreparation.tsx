import { useEffect, useState } from 'react';
import { Button, DataTable, Dialog, FormField, Input, SearchableSelect, Select, Textarea } from '../../design-system/index.ts';
import { quotationFilesApi, type QuotationFile, type QuotationItem } from '../../api/procurement/quotationFiles.ts';
import { formatDate } from '../../lib/format/index.ts';
import '../../styles/procurement/quotationDocument.css';
import { CompetitiveSourcingWorkspace } from './CompetitiveSourcingWorkspace.tsx';
import { solicitationsApi, type SolicitationRecord, type SourcingKind } from '../../api/procurement/solicitations.ts';

const ungrouped = '__ungrouped__';
const categoryKey = (item: QuotationItem) => item.category.trim().toLocaleLowerCase() || 'other';
const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Could not load RFQs.';

export function QuotationPreparation({ search }: { search: string }) {
  const [items, setItems] = useState<QuotationItem[]>([]);
  const [files, setFiles] = useState<QuotationFile[]>([]);
  const [assignments, setAssignments] = useState<Record<number, string>>({});
  const [active, setActive] = useState('');
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [preview, setPreview] = useState<QuotationFile | null>(null);
  const [sourcing, setSourcing] = useState<QuotationFile | null>(null);
  const [existingSourcing, setExistingSourcing] = useState<SolicitationRecord | undefined>();
  const [method, setMethod] = useState<SourcingKind | ''>('');
  const [methodConfirmed, setMethodConfirmed] = useState(false);
  const [removing, setRemoving] = useState<QuotationFile | null>(null);
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<'RFQ' | 'RFP'>('RFQ');
  const [delivery, setDelivery] = useState('');
  const [instructions, setInstructions] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void Promise.all([quotationFilesApi.items(controller.signal), quotationFilesApi.list(controller.signal)])
      .then(([rows, documents]) => { if (!controller.signal.aborted) { setItems(rows); setFiles(documents); setError(''); } })
      .catch((reason) => { if (!controller.signal.aborted) setError(errorMessage(reason)); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [revision]);

  const groups = new Map<string, { label: string; items: QuotationItem[] }>();
  for (const item of items) groups.set(categoryKey(item), { label: item.category || 'Other', items: [] });
  for (const item of items) {
    const key = assignments[item.id] || categoryKey(item);
    if (!groups.has(key)) groups.set(key, { label: key === ungrouped ? 'Ungrouped' : key, items: [] });
    groups.get(key)!.items.push(item);
  }
  const currentKey = groups.has(active) ? active : groups.keys().next().value || '';
  const group = groups.get(currentKey);
  const members = group?.items || [];
  const otherItems = items.filter((item) => !members.some((member) => member.id === item.id));
  const visible = members.filter((item) => `${item.name} ${item.details} ${item.reference} ${item.school} ${item.department}`
    .toLowerCase().includes(search.trim().toLowerCase()));
  const refresh = () => { setLoading(true); setRevision((value) => value + 1); };

  async function generate() {
    setBusy(true); setError('');
    try {
      const file = await quotationFilesApi.create({ title: title.trim(), kind, items: members.map((item) => item.id),
        required_delivery_date: delivery || null, instructions: instructions.trim() });
      setFiles((previous) => [file, ...previous]);
      setItems((previous) => previous.filter((item) => !members.some((member) => member.id === item.id)));
      setEditing(false); setPreview(file);
    } catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  }
  async function download(file: QuotationFile, format: 'xlsx' | 'docx' | 'pdf') {
    setBusy(true); setError('');
    try { await quotationFilesApi.download(file, format); }
    catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!removing) return;
    setBusy(true); setError('');
    try { await quotationFilesApi.remove(removing.id); setRemoving(null); refresh(); }
    catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  }
  async function startSourcing(file: QuotationFile) {
    setBusy(true); setError('');
    try {
      setMethod(''); setMethodConfirmed(false);
      setExistingSourcing(file.sourcing_id ? await solicitationsApi.get(file.sourcing_id) : undefined);
      setSourcing(file);
    } catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  }
  if (sourcing && !existingSourcing && !methodConfirmed) return <section className="p-4 sm:p-5">
    <h2 className="text-xl font-semibold">Choose a sourcing method</h2>
    <p className="mt-2 text-muted">Select how to send {sourcing.reference}. The prepared document and its items will be used for this sourcing.</p>
    <fieldset className="my-5 grid gap-3">
      <legend className="sr-only">Sourcing method</legend>
      {([
        ['OPEN_TENDER', 'Open bidding / open tender', 'Send to all active registered suppliers.'],
        ['RESTRICTED_TENDER', 'Restricted tender', 'Choose the registered suppliers to invite.'],
        ['DIRECT', 'Direct procurement', 'Choose one registered supplier.'],
      ] as const).map(([value, label, description]) => <label key={value} className="flex cursor-pointer items-start gap-3 rounded-lg border border-line bg-panel p-4">
        <input type="radio" name="sourcing-method" value={value} checked={method === value} onChange={() => setMethod(value)} />
        <span><strong className="block">{label}</strong><span className="text-muted">{description}</span></span>
      </label>)}
    </fieldset>
    {method === 'OPEN_TENDER' && <p className="mb-4 text-muted">Public tender links are not yet available; this route currently sends to registered suppliers only.</p>}
    <div className="flex gap-3"><Button variant="ghost" onClick={() => setSourcing(null)}>Back</Button>
      <Button disabled={!method} onClick={() => setMethodConfirmed(true)}>Continue</Button></div>
  </section>;
  if (sourcing) return <CompetitiveSourcingWorkspace
    initialKind={method || sourcing.content.kind || 'RFQ'}
    initialIds={[...new Set(sourcing.content.items.map((item) => item.requisition_id))]}
    preparedQuotation={sourcing}
    existing={existingSourcing}
    onBack={() => { if (!existingSourcing && methodConfirmed) setMethodConfirmed(false); else { setSourcing(null); refresh(); } }}
  />;

  return <div className="p-4 sm:p-5">
    {error && <p role="alert" className="text-danger">{error} <Button variant="ghost" onClick={refresh}>Retry</Button></p>}
    {loading ? <p role="status" className="text-xs text-muted">Loading items...</p> : (!error || items.length > 0) && <>
      <div className="flex flex-wrap gap-2" aria-label="Item categories">
        {[...groups].map(([key, entry]) => <button key={key} type="button" aria-pressed={currentKey === key}
          onClick={() => setActive(key)} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${key === currentKey ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-line bg-panel text-muted'}`}>
          {entry.label} ({entry.items.length})
        </button>)}
      </div>
      {!!items.length && <div className="my-4 flex flex-wrap items-end justify-between gap-3">
        <FormField label="Add item"><SearchableSelect aria-label="Add item to RFQ group" value="" onChange={(event) => {
          if (event.target.value) setAssignments((previous) => ({ ...previous, [Number(event.target.value)]: currentKey }));
        }}><option value="">Choose item</option>{otherItems.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.reference} · {item.category}</option>)}</SearchableSelect></FormField>
        <Button disabled={!members.length} onClick={() => {
          setTitle(`${group?.label || 'Items'} ${kind}`); setInstructions('');
          setDelivery(members.map((item) => item.required_date).filter((value): value is string => Boolean(value)).sort()[0] || '');
          setEditing(true);
        }}>Prepare RFQ / RFP</Button>
      </div>}
      <DataTable label="Approved RFQ items" framed={false} rows={visible} rowKey={(item) => item.id}
        empty={{ title: items.length ? 'No items in this group.' : 'No approved items awaiting RFQ.' }}
        columns={[
          { key: 'item', header: 'Item / specification', cell: (item) => <><strong>{item.name}</strong><p className="mb-0 whitespace-pre-wrap text-muted">{item.details}</p></> },
          { key: 'request', header: 'Request', cell: (item) => <>{item.reference}<span className="block text-muted">{[item.school, item.department].filter(Boolean).join(' · ')}</span></> },
          { key: 'unit', header: 'UOM', cell: (item) => item.unit || '—' },
          { key: 'quantity', header: 'Quantity', cell: (item) => item.quantity },
          { key: 'action', header: 'Action', cell: (item) => currentKey !== ungrouped && <Button variant="ghost" aria-label={`Remove ${item.name} from group`} onClick={() => setAssignments((previous) => ({ ...previous, [item.id]: ungrouped }))}>Remove</Button> },
        ]} />
    </>}
    {!!files.length && <div className="mt-5 border-t border-line pt-4"><h3 className="text-base font-semibold">Prepared documents</h3>
      {files.map((file) => <div key={file.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3 text-xs">
        <button type="button" onClick={() => setPreview(file)} className="text-left font-semibold text-brand-700">{file.title}<span className="block font-normal text-muted">{file.reference} · {file.content.items.length} items</span></button>
        <div className="flex flex-wrap gap-2"><Button disabled={busy} onClick={() => void startSourcing(file)}>{file.sourcing_id ? 'View sourcing' : 'Start sourcing'}</Button><Button variant="ghost" disabled={busy || Boolean(file.sourcing_id)} onClick={() => setRemoving(file)}>Remove</Button></div>
      </div>)}
    </div>}
    <Dialog open={editing} onClose={() => { if (!busy) setEditing(false); }} title="Prepare a supplier document" description={`${members.length} items · Supplier prices stay blank.`}
      footer={<><Button variant="ghost" disabled={busy} onClick={() => setEditing(false)}>Cancel</Button><Button loading={busy} disabled={!title.trim() || !members.length} onClick={() => void generate()}>Generate file</Button></>}>
      <div className="grid gap-4"><p className="m-0 text-sm text-muted">The document will be saved under Prepared documents. You can download it later.</p><FormField label="Document type"><Select aria-label="Document type" value={kind} onChange={(event) => { const next = event.target.value as 'RFQ' | 'RFP'; setKind(next); setTitle((current) => current.replace(/\bRF[QP]$/, next)); }}><option value="RFQ">Request for quotation (RFQ)</option><option value="RFP">Request for proposal (RFP)</option></Select></FormField><FormField label="Title"><Input value={title} maxLength={150} onChange={(event) => setTitle(event.target.value)} /></FormField>
        <FormField label="Required delivery date"><Input type="date" value={delivery} onChange={(event) => setDelivery(event.target.value)} /></FormField>
        <FormField label="Instructions (optional)"><Textarea value={instructions} maxLength={5000} onChange={(event) => setInstructions(event.target.value)} /></FormField>
        {error && <p role="alert" className="text-danger">{error}</p>}</div>
    </Dialog>
    <Dialog open={Boolean(preview)} onClose={() => setPreview(null)} title={preview?.content.kind === 'RFP' ? 'Request for proposal' : 'Request for quotation'} size="lg" className="quotation-preview-dialog"
      description="Saved under Prepared documents. Download a copy whenever you need it."
      footer={preview && <><Button variant="outline" disabled={busy} onClick={() => void download(preview, 'xlsx')}>Download Excel</Button><Button variant="outline" disabled={busy} onClick={() => void download(preview, 'docx')}>Download Word</Button><Button variant="outline" disabled={busy} onClick={() => void download(preview, 'pdf')}>Download PDF</Button><Button disabled={busy} onClick={() => setPreview(null)}>Done</Button></>}>
      {preview && <article className="quotation-document" aria-label="Supplier document preview">
        <header className="quotation-document__header"><div><strong>GREENHILL</strong><span>SCHOOLS</span>{preview.content.schools.map((school) => <p key={school.name}>{school.name}<br />{[school.address, school.phone].filter(Boolean).join(' · ')}</p>)}</div><small>PROCUREMENT<br />SUPPLIER COPY</small></header>
        <div className="quotation-document__banner"><div>REQUEST FOR <strong>{preview.content.kind === 'RFP' ? 'PROPOSAL' : 'QUOTATION'}</strong></div><div><small>REFERENCE NUMBER</small><b>{preview.reference}</b><small>Issued {formatDate(preview.content.issued_on)}</small></div></div>
        <div className="quotation-document__meta"><div><small>REQUESTING SCHOOL / BUSINESS UNIT</small><b>{preview.content.schools.map((school) => school.name).join(', ') || 'Not specified'}</b></div><div><small>DEPARTMENT</small><b>{[...new Set(preview.content.items.map((item) => item.department).filter(Boolean))].join(', ') || 'Not specified'}</b></div></div>
        <p className="quotation-document__supplier"><small>SUPPLIER / BUSINESS NAME</small></p>
        <div className="quotation-document__dates"><div><small>REQUIRED DELIVERY DATE</small><b>{formatDate(preview.content.required_delivery_date)}</b></div><div><small>SUPPLIER PROPOSED DATE</small><b>________________________</b></div></div>
        <h3>01 &nbsp; ITEMS &amp; SPECIFICATIONS <small>CURRENCY UGX</small></h3>
        <div className="quotation-document__scroll"><table><thead><tr><th>No.</th><th>Item / specification</th><th>UOM</th><th>Qty</th><th>Unit cost</th><th>Total cost</th></tr></thead><tbody>{preview.content.items.map((item, index) => <tr key={item.id}><td>{String(index + 1).padStart(2, '0')}</td><td><b>{item.name}</b><p>{item.details}</p><small>{item.reference}</small></td><td>{item.unit}</td><td>{item.quantity}</td><td></td><td></td></tr>)}</tbody><tfoot>{['Subtotal', 'Discount', 'VAT / tax', 'Delivery / other charges', 'TOTAL QUOTATION · UGX'].map((label) => <tr key={label}><th colSpan={5}>{label}</th><td></td></tr>)}</tfoot></table></div>
        {preview.content.instructions && <p className="quotation-document__instructions"><b>Instructions</b><br />{preview.content.instructions}</p>}
        <div className="quotation-document__signature"><span>Payment terms: ____________________</span><span>Offer valid until: ____________________</span><span>Authorised supplier representative: ____________________</span></div>
        <footer>GREENHILL SCHOOLS / {preview.content.kind || 'RFQ'} / {preview.reference}</footer>
        {error && <p role="alert" className="text-danger">{error}</p>}</article>}
    </Dialog>
    <Dialog open={Boolean(removing)} onClose={() => { if (!busy) setRemoving(null); }} title="Remove RFQ?" description="Its items will be available again."
      footer={<><Button variant="ghost" disabled={busy} onClick={() => setRemoving(null)}>Cancel</Button><Button loading={busy} onClick={() => void remove()}>Remove RFQ</Button></>}>
      {error && <p role="alert" className="text-danger">{error}</p>}
    </Dialog>
  </div>;
}
