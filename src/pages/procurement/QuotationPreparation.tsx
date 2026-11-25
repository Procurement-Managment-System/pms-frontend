import { useEffect, useState } from 'react';
import { Button, DataTable, Dialog, FormField, Input, SearchableSelect, Textarea } from '../../design-system/index.ts';
import { quotationFilesApi, type QuotationFile, type QuotationItem } from '../../api/procurement/quotationFiles.ts';
import { formatDate } from '../../lib/format/index.ts';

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
  const [removing, setRemoving] = useState<QuotationFile | null>(null);
  const [title, setTitle] = useState('');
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
      const file = await quotationFilesApi.create({ title: title.trim(), items: members.map((item) => item.id),
        required_delivery_date: delivery || null, instructions: instructions.trim() });
      setFiles((previous) => [file, ...previous]);
      setItems((previous) => previous.filter((item) => !members.some((member) => member.id === item.id)));
      setEditing(false); setPreview(file);
    } catch (reason) { setError(errorMessage(reason)); }
    finally { setBusy(false); }
  }
  async function download(file: QuotationFile, format: 'xlsx' | 'docx') {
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
          setTitle(`${group?.label || 'Items'} RFQ`); setInstructions('');
          setDelivery(members.map((item) => item.required_date).filter((value): value is string => Boolean(value)).sort()[0] || '');
          setEditing(true);
        }}>Generate RFQ</Button>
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
    {!!files.length && <div className="mt-5 border-t border-line pt-4"><h3 className="text-base font-semibold">RFQ files</h3>
      {files.map((file) => <div key={file.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3 text-xs">
        <button type="button" onClick={() => setPreview(file)} className="text-left font-semibold text-brand-700">{file.title}<span className="block font-normal text-muted">{file.reference} · {file.content.items.length} items</span></button>
        <div className="flex gap-2"><Button variant="outline" disabled={busy} onClick={() => void download(file, 'xlsx')}>Excel</Button><Button variant="outline" disabled={busy} onClick={() => void download(file, 'docx')}>Word</Button><Button variant="ghost" disabled={busy} onClick={() => setRemoving(file)}>Remove</Button></div>
      </div>)}
    </div>}
    <Dialog open={editing} onClose={() => { if (!busy) setEditing(false); }} title="Generate RFQ" description={`${members.length} items · Supplier prices stay blank.`}
      footer={<><Button variant="ghost" disabled={busy} onClick={() => setEditing(false)}>Cancel</Button><Button loading={busy} disabled={!title.trim() || !members.length} onClick={() => void generate()}>Generate file</Button></>}>
      <div className="grid gap-4"><FormField label="Title"><Input value={title} maxLength={150} onChange={(event) => setTitle(event.target.value)} /></FormField>
        <FormField label="Required delivery date"><Input type="date" value={delivery} onChange={(event) => setDelivery(event.target.value)} /></FormField>
        <FormField label="Instructions (optional)"><Textarea value={instructions} maxLength={5000} onChange={(event) => setInstructions(event.target.value)} /></FormField>
        {error && <p role="alert" className="text-danger">{error}</p>}</div>
    </Dialog>
    <Dialog open={Boolean(preview)} onClose={() => setPreview(null)} title="Request for quotation" size="lg"
      footer={preview && <><Button variant="outline" disabled={busy} onClick={() => void download(preview, 'xlsx')}>Download Excel</Button><Button disabled={busy} onClick={() => void download(preview, 'docx')}>Download Word</Button></>}>
      {preview && <div className="text-xs"><strong className="block text-base">GREENHILL SCHOOLS</strong>
        {preview.content.schools.map((school) => <p key={school.name}>{school.name}<span className="block text-muted">{[school.address, school.phone].filter(Boolean).join(' · ')}</span></p>)}
        <p>{preview.reference} · {formatDate(preview.content.issued_on)}</p><p>Supplier / business name: ____________________</p>
        <p>Required delivery date: {formatDate(preview.content.required_delivery_date)}</p><p>Supplier’s proposed delivery date: ____________________</p>
        <DataTable label="Supplier quotation" framed={false} rows={preview.content.items} rowKey={(item) => item.id}
          columns={[
            { key: 'number', header: 'No.', cell: (item) => preview.content.items.indexOf(item) + 1 },
            { key: 'item', header: 'Item / specification', cell: (item) => <>{item.name}<span className="block whitespace-pre-wrap text-muted">{item.details}</span></> },
            { key: 'unit', header: 'UOM', cell: (item) => item.unit },
            { key: 'quantity', header: 'Quantity', cell: (item) => item.quantity },
            { key: 'price', header: 'Unit cost', cell: () => <span /> },
            { key: 'total', header: 'Total cost', cell: () => <span /> },
          ]}
          totals={['Subtotal', 'Discount', 'VAT / tax', 'Delivery / other charges', 'TOTAL COST · UGX'].map((label) => ({ key: label, label, values: { total: <span /> } }))} />
        <p>Payment terms: ____________________</p><p>Offer valid until: ____________________</p><p>Authorised supplier representative: ____________________</p><p>Signature / stamp: ____________________</p><p className="whitespace-pre-wrap">{preview.content.instructions}</p>
        {error && <p role="alert" className="text-danger">{error}</p>}</div>}
    </Dialog>
    <Dialog open={Boolean(removing)} onClose={() => { if (!busy) setRemoving(null); }} title="Remove RFQ?" description="Its items will be available again."
      footer={<><Button variant="ghost" disabled={busy} onClick={() => setRemoving(null)}>Cancel</Button><Button loading={busy} onClick={() => void remove()}>Remove RFQ</Button></>}>
      {error && <p role="alert" className="text-danger">{error}</p>}
    </Dialog>
  </div>;
}
