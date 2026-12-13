import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { LuPlus, LuTrash2, LuX } from 'react-icons/lu';
import { request } from '../../api/client.ts';
import { listRecords } from '../../hooks/useApiCollection.ts';
import { Button, Input, Textarea } from '../../design-system/index.ts';

type SuggestedItem = { name: string; description: string; unit: string };
type Suggestion = {
  id: number;
  submission_type: string;
  status: string;
  rows: Array<Partial<SuggestedItem> & { category: string; type?: string }>;
  source_name: string;
  review_note: string;
  revision_of?: number | null;
};
const blankItem = (): SuggestedItem => ({ name: '', description: '', unit: '' });

export function CatalogueSuggestionForm({
  open,
  initialItems = [],
  dark = false,
  onClose,
  onSubmitted,
}: {
  open: boolean;
  initialItems?: Array<Partial<SuggestedItem> & { type?: string }>;
  dark?: boolean;
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const [category, setCategory] = useState('');
  const [categoryType, setCategoryType] = useState<'goods' | 'services'>(() =>
    initialItems[0]?.type === 'services' ? 'services' : 'goods',
  );
  const [items, setItems] = useState<SuggestedItem[]>(() =>
    initialItems.length
      ? initialItems.map((item) => ({ ...blankItem(), ...item }))
      : [blankItem()],
  );
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [revisionOf, setRevisionOf] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    void listRecords<Suggestion>('/api/catalogue/suggestions/', controller.signal)
      .then((records) => setSuggestions(records))
      .catch((reason) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Could not load your suggestions.');
      });
    return () => controller.abort();
  }, [open]);

  if (!open) return null;

  const updateItem = (index: number, patch: Partial<SuggestedItem>) =>
    setItems((current) => current.map((item, position) => position === index ? { ...item, ...patch } : item));

  const revise = (suggestion: Suggestion) => {
    setRevisionOf(suggestion.id);
    setCategory(suggestion.rows[0]?.category ?? '');
    setCategoryType(suggestion.rows[0]?.type === 'services' ? 'services' : 'goods');
    setItems(suggestion.rows.map((row) => ({
      ...blankItem(),
      name: row.name ?? '',
      description: row.description ?? '',
      unit: row.unit ?? '',
    })));
    setNotice(`Correcting suggestion #${suggestion.id}`);
    setError('');
  };
  const awaitingRevision = new Set(suggestions
    .filter((suggestion) => suggestion.status === 'Pending' && suggestion.revision_of)
    .map((suggestion) => suggestion.revision_of));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const saved = await request<Suggestion>('/api/catalogue/suggestions/', {
        method: 'POST',
        body: JSON.stringify({
          category,
          items: items.map((item) => ({ ...item, type: categoryType })),
          ...(revisionOf ? { revision_of: revisionOf } : {}),
        }),
      });
      setNotice('Suggestion sent to Finance. It will appear in the catalogue after approval and routing.');
      setCategory('');
      setItems([blankItem()]);
      setRevisionOf(undefined);
      setSuggestions((current) => [saved, ...current]);
      onSubmitted();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The suggestion could not be submitted.');
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div
      className={`requisition-workflow fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/50 p-3 sm:p-6 ${dark ? 'theme-dark dark' : 'theme-light'}`}
      data-theme={dark ? 'dark' : 'light'}
      onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}
    >
      <section role="dialog" aria-modal="true" aria-labelledby="catalogue-suggestion-title" className="my-auto grid max-h-[min(92vh,900px)] w-full max-w-4xl grid-rows-[auto_minmax(0,1fr)] overflow-hidden rounded-2xl border border-line bg-panel shadow-2xl">
        <header className="flex items-start justify-between gap-4 border-b border-line p-5 sm:p-6">
          <div>
            <h2 id="catalogue-suggestion-title" className="m-0 text-xl font-semibold">Suggest catalogue items</h2>
            <p className="mb-0 mt-1 text-sm text-muted">Suggest a category and list the items you want considered for the catalogue.</p>
          </div>
          <Button variant="ghost" size="sm" aria-label="Close suggestion form" disabled={busy} onClick={onClose}><LuX size={19} /></Button>
        </header>
        <div className="overflow-y-auto p-5 sm:p-6">
          <form onSubmit={(event) => void submit(event)} className="grid gap-5">
            <label className="grid gap-1.5 text-sm font-medium">
              Suggested catalogue category <span className="text-red-600">*</span>
              <Input required maxLength={100} value={category} onChange={(event) => setCategory(event.target.value)} placeholder="e.g. Laboratory equipment" />
              <span className="text-xs font-normal text-muted">You can suggest a new category or use an existing category name.</span>
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              Category item type <span className="text-red-600">*</span>
              <select required className="min-h-10 rounded-lg border border-line bg-panel px-3 text-sm" value={categoryType} onChange={(event) => setCategoryType(event.target.value as 'goods' | 'services')}><option value="goods">Goods</option><option value="services">Services</option></select>
              <span className="text-xs font-normal text-muted">All items in one catalogue category must use the same type.</span>
            </label>
            <div className="grid gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="m-0 text-base font-semibold">Items in this category</h3>
                <Button type="button" variant="outline" size="sm" iconStart={<LuPlus size={15} />} onClick={() => setItems((current) => [...current, blankItem()])}>Add item</Button>
              </div>
              {items.map((item, index) => (
                <article key={index} className="grid gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2">
                  <label className="grid gap-1 text-sm">Item name <span className="text-red-600">*</span><Input required maxLength={200} value={item.name} onChange={(event) => updateItem(index, { name: event.target.value })} placeholder="e.g. Digital microscope" /></label>
                  <label className="grid gap-1 text-sm">Unit of measure <span className="text-red-600">*</span><Input required maxLength={50} value={item.unit} onChange={(event) => updateItem(index, { unit: event.target.value })} placeholder="e.g. Each, box, day" /></label>
                  <label className="grid gap-1 text-sm sm:col-span-2">Description or specifications <Textarea rows={2} maxLength={10000} value={item.description} onChange={(event) => updateItem(index, { description: event.target.value })} placeholder="Describe the item or service requirements" /></label>
                  {items.length > 1 && <div className="sm:col-span-2"><Button type="button" variant="ghost" size="sm" iconStart={<LuTrash2 size={15} />} onClick={() => setItems((current) => current.filter((_, position) => position !== index))}>Remove item</Button></div>}
                </article>
              ))}
            </div>
            <p className="m-0 rounded-lg border border-line bg-surface p-3 text-sm text-muted">A suggestion is not a purchase request. Once approved, published items can be selected in a normal request.</p>
            {error && <p role="alert" className="m-0 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            {notice && <p role="status" className="m-0 rounded-lg border border-line bg-surface p-3 text-sm">{notice}</p>}
            <footer className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
              <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Close</Button>
              <Button type="submit" disabled={busy}>{busy ? 'Sending…' : revisionOf ? 'Resubmit suggestion' : 'Send to Finance'}</Button>
            </footer>
          </form>
          {suggestions.length > 0 && <section aria-label="My catalogue suggestions" className="mt-7 border-t border-line pt-5"><h3 className="m-0 text-base font-semibold">My suggestions</h3><div className="mt-3 grid gap-2">{suggestions.map((suggestion) => <article key={suggestion.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line p-3"><div><strong className="text-sm">{suggestion.rows[0]?.category || suggestion.source_name}</strong><p className="m-0 mt-1 text-xs text-muted">#{suggestion.id} · {suggestion.rows.length} items · {suggestion.status}</p>{suggestion.review_note && <p className="m-0 mt-1 text-xs text-muted">Finance note: {suggestion.review_note}</p>}</div>{suggestion.status === 'Returned' && !awaitingRevision.has(suggestion.id) && <Button type="button" variant="outline" size="sm" onClick={() => revise(suggestion)}>Correct and resubmit</Button>}</article>)}</div></section>}
        </div>
      </section>
    </div>,
    document.body,
  );
}
