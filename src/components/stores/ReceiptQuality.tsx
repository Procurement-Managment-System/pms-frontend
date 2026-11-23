import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError } from '../../api/client.ts';
import type { GoodsReceipt } from '../../api/stores/receiving.ts';
import {
  discrepancyLabels, discrepancyPhotoError, receiptQualityApi, supplierScoreCriteria,
  type Discrepancy, type DiscrepancyType, type ScoreInput, type SupplierScore,
} from '../../api/stores/receiptQuality.ts';
import { Input, Select, Textarea } from '../../design-system/ui/index.ts';

function message(cause: unknown) {
  return cause instanceof Error ? cause.message : 'Could not complete this action. Try again.';
}

const criteria = Object.keys(supplierScoreCriteria) as (keyof typeof supplierScoreCriteria)[];

export function ReceiptQuality({ receipt }: { receipt: GoodsReceipt }) {
  const [items, setItems] = useState<Discrepancy[]>([]);
  const [kind, setKind] = useState<DiscrepancyType>('DAMAGED');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [score, setScore] = useState<SupplierScore | null>(null);
  const [scoreLoad, setScoreLoad] = useState<'waiting' | 'missing' | 'loaded' | 'error'>('waiting');
  const pending = useRef(false);
  const receiptId = receipt.id;
  const verified = receipt.status === 'VERIFIED';

  useEffect(() => {
    const controller = new AbortController();
    void receiptQualityApi.discrepancies(receiptId, controller.signal)
      .then(result => { if (!controller.signal.aborted) setItems(result); })
      .catch((cause: unknown) => { if (!controller.signal.aborted) setError(message(cause)); });
    return () => controller.abort();
  }, [receiptId]);

  useEffect(() => {
    if (!verified) return;
    const controller = new AbortController();
    void receiptQualityApi.score(receiptId, controller.signal).then(result => {
      if (!controller.signal.aborted) { setScore(result); setScoreLoad('loaded'); }
    }).catch((cause: unknown) => {
      if (controller.signal.aborted) return;
      if (cause instanceof ApiError && cause.status === 404) setScoreLoad('missing');
      else { setScoreLoad('error'); setError(message(cause)); }
    });
    return () => controller.abort();
  }, [receiptId, verified]);

  async function run(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true); setError('');
    try { await action(); }
    catch (cause) { setError(message(cause)); }
    finally { pending.current = false; setBusy(false); }
  }

  function report(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const line = receipt.lines.find(item => item.id === Number(data.get('line')));
    const quantity = Number(data.get('quantity'));
    const description = String(data.get('description') ?? '').trim();
    if (!description) { setError('Enter a description.'); return; }
    if (kind !== 'OTHER' && (!line || quantity < 1)) {
      setError('Choose an item and enter a quantity of at least one.'); return;
    }
    if (!Number.isSafeInteger(quantity) || quantity < 0) { setError('Enter a whole quantity.'); return; }
    if (line && ['DAMAGED', 'WRONG_ITEM'].includes(kind) && quantity > line.received_qty) {
      setError('The quantity cannot be more than the quantity received.'); return;
    }
    void run(async () => {
      const saved = await receiptQualityApi.report(receiptId, { type: kind, line: line?.id, quantity, description });
      setItems(current => [...current, saved]);
      form.reset(); setKind('DAMAGED');
    });
  }

  return <section className="grid min-w-0 gap-3 rounded-lg border border-line bg-panel p-3">
    <h4 className="font-semibold">Delivery problems</h4>
    {!verified && <p className="text-sm text-muted">If too many items arrived, record the extra quantity as a delivery problem before verifying this receipt.</p>}
    {error && <p role="alert" className="break-words text-sm text-rose-700">{error}</p>}
    {items.map(item => <article key={item.id} className="grid min-w-0 gap-2 rounded border border-line p-3">
      <p className="font-semibold">{discrepancyLabels[item.type]} · {item.quantity} · {item.status === 'OPEN' ? 'Open' : 'Resolved'}</p>
      <p className="break-words">{item.description}</p>
      {item.resolution_note && <p className="break-words">{item.resolution_note}</p>}
      {item.photos.map(photo => <button key={photo.id} type="button" className="secondary-button justify-self-start break-all" disabled={busy}
        onClick={() => void run(() => receiptQualityApi.downloadPhoto(item.id, photo))}>Download {photo.original_name}</button>)}
      {item.status === 'OPEN' && <>
        <label>Attach a photo ({item.photos.length}/5)<Input type="file" accept=".jpg,.jpeg,.png,.webp"
          disabled={busy || item.photos.length >= 5} onChange={event => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (!file) return;
            const problem = discrepancyPhotoError(file, item.photos.length);
            if (problem) { setError(problem); return; }
            void run(async () => {
              const photo = await receiptQualityApi.uploadPhoto(item.id, file);
              setItems(current => current.map(row => row.id === item.id ? { ...row, photos: [...row.photos, photo] } : row));
            });
          }} /></label>
        <form className="flex flex-wrap items-end gap-2" onSubmit={event => {
          event.preventDefault();
          const note = String(new FormData(event.currentTarget).get('note') ?? '').trim();
          if (!note) { setError('Enter a resolution note.'); return; }
          void run(async () => {
            const resolved = await receiptQualityApi.resolve(item.id, note);
            setItems(current => current.map(row => row.id === item.id ? resolved : row));
          });
        }}><label>Resolution note<Input name="note" required disabled={busy} /></label>
          <button className="secondary-button" disabled={busy}>Mark resolved</button>
        </form>
      </>}
    </article>)}
    <form className="grid gap-2 sm:grid-cols-2" onSubmit={report}>
      <label>Problem type<Select value={kind} disabled={busy} onChange={event => setKind(event.target.value as DiscrepancyType)}>
        {Object.entries(discrepancyLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </Select></label>
      <label>Item<Select name="line" defaultValue="" disabled={busy} required={kind !== 'OTHER'}>
        <option value="">Choose an item</option>
        {receipt.lines.map(line => <option key={line.id} value={line.id}>{line.item_name}</option>)}
      </Select></label>
      <label>Quantity<Input name="quantity" type="number" min={kind === 'OTHER' ? 0 : 1} step={1} defaultValue={1} required disabled={busy} /></label>
      <label className="sm:col-span-2">Description<Textarea name="description" rows={3} required disabled={busy} /></label>
      <button className="secondary-button justify-self-start" disabled={busy}>Record delivery problem</button>
    </form>
    {verified && <div className="grid gap-2 border-t border-line pt-3">
      <h4 className="font-semibold">Supplier score</h4>
      {score && <><dl className="grid gap-2 sm:grid-cols-2">{criteria.map(key =>
        <div key={key}><dt>{supplierScoreCriteria[key]}</dt><dd>{score[key]}/5</dd></div>)}</dl>
        <p>Overall: {score.overall}/5</p>{score.comment && <p>{score.comment}</p>}</>}
      {scoreLoad === 'waiting' && <p role="status">Checking for a supplier score…</p>}
      {scoreLoad === 'missing' && <form className="grid gap-2 sm:grid-cols-2" onSubmit={event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const values = Object.fromEntries(criteria.map(key => [key, Number(data.get(key))]));
        if (!Object.values(values).every(value => Number.isInteger(value) && value >= 1 && value <= 5)) {
          setError('Choose a whole score from 1 to 5 for each item.'); return;
        }
        void run(async () => {
          setScore(await receiptQualityApi.saveScore(receiptId, { ...values, comment: String(data.get('comment') ?? '').trim() } as ScoreInput));
          setScoreLoad('loaded');
        });
      }}>
        {criteria.map(key => <label key={key}>{supplierScoreCriteria[key]}<Input name={key} type="number" min={1} max={5} step={1} required disabled={busy} /></label>)}
        <label className="sm:col-span-2">Comment<Textarea name="comment" rows={3} disabled={busy} /></label>
        <button className="primary-button justify-self-start" disabled={busy}>Save supplier score</button>
      </form>}
    </div>}
  </section>;
}
