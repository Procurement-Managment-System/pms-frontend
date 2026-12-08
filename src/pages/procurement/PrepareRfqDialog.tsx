import { useState } from 'react';
import { Button, Dialog, FormField, Input, NumberInput, Textarea } from '../../design-system/index.ts';
import type { QuotationFileInput } from '../../api/procurement/quotationFiles.ts';
import { rfqTermsLines, withInstructions } from './sourcingDocumentText.ts';

type Props = {
  itemIds: number[];
  defaultTitle: string;
  defaultDelivery: string;
  busy: boolean;
  error: string;
  onCancel: () => void;
  onSubmit: (data: QuotationFileInput) => void;
};

/** Prepare RFQ: a price request for a group of approved items, with the terms suppliers price against. */
export function PrepareRfqDialog({ itemIds, defaultTitle, defaultDelivery, busy, error, onCancel, onSubmit }: Props) {
  const [title, setTitle] = useState(defaultTitle);
  const [delivery, setDelivery] = useState(defaultDelivery);
  const [deliveryPlace, setDeliveryPlace] = useState('');
  const [validDays, setValidDays] = useState<number | null>(30);
  const [paymentTerms, setPaymentTerms] = useState('');
  const [instructions, setInstructions] = useState('');

  const submit = () => {
    const terms = { delivery_place: deliveryPlace.trim(), price_valid_days: validDays, payment_terms: paymentTerms.trim() };
    onSubmit({
      title: title.trim(),
      kind: 'RFQ',
      items: itemIds,
      required_delivery_date: delivery || null,
      instructions: withInstructions(rfqTermsLines(terms), instructions),
      ...terms,
    });
  };

  return (
    <Dialog
      open
      onClose={() => { if (!busy) onCancel(); }}
      title="Prepare RFQ"
      description={`Request for quotation · ${itemIds.length} items · Supplier prices stay blank.`}
      footer={<>
        <Button variant="ghost" disabled={busy} onClick={onCancel}>Cancel</Button>
        <Button loading={busy} disabled={!title.trim() || !itemIds.length} onClick={submit}>Generate RFQ</Button>
      </>}
    >
      <div className="grid gap-4">
        <p className="m-0 text-sm text-muted">The RFQ will be saved under Prepared documents. You can download it later.</p>
        <FormField label="Title" required><Input value={title} maxLength={150} onChange={(event) => setTitle(event.target.value)} /></FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Required delivery date"><Input type="date" value={delivery} onChange={(event) => setDelivery(event.target.value)} /></FormField>
          <FormField label="Deliver to" hint="For example: Buwaate main store"><Input value={deliveryPlace} maxLength={200} onChange={(event) => setDeliveryPlace(event.target.value)} /></FormField>
          <FormField label="Prices valid for (days)"><NumberInput value={validDays} min={1} max={365} onValueChange={setValidDays} /></FormField>
          <FormField label="Payment terms" hint="For example: 30 days after delivery"><Input value={paymentTerms} maxLength={200} onChange={(event) => setPaymentTerms(event.target.value)} /></FormField>
        </div>
        <FormField label="Instructions (optional)"><Textarea value={instructions} maxLength={5000} onChange={(event) => setInstructions(event.target.value)} /></FormField>
        {error && <p role="alert" className="m-0 text-danger">{error}</p>}
      </div>
    </Dialog>
  );
}
