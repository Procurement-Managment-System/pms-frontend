import { useState } from 'react';
import { Button, Dialog, FormField, Input, Textarea } from '../../design-system/index.ts';
import type { QuotationFileInput } from '../../api/procurement/quotationFiles.ts';

type Props = {
  itemIds: number[];
  defaultTitle: string;
  defaultDelivery: string;
  busy: boolean;
  error: string;
  onCancel: () => void;
  onSubmit: (data: QuotationFileInput) => void;
};

export function PrepareRfqDialog({ itemIds, defaultTitle, defaultDelivery, busy, error, onCancel, onSubmit }: Props) {
  const [title, setTitle] = useState(defaultTitle);
  const [delivery, setDelivery] = useState(defaultDelivery);
  const [deliveryPlace, setDeliveryPlace] = useState('');
  const [contact, setContact] = useState('');
  const [contactDetails, setContactDetails] = useState('');
  const [instructions, setInstructions] = useState('');

  const submit = () => {
    onSubmit({
      title: title.trim(),
      kind: 'RFQ',
      items: itemIds,
      ...(contact.trim() && { contact_name: contact.trim() }),
      ...(contactDetails.trim() && { contact_details: contactDetails.trim() }),
      required_delivery_date: delivery || null,
      delivery_place: deliveryPlace.trim(),
      instructions: instructions.trim(),
    });
  };

  return (
    <Dialog
      open
      onClose={() => { if (!busy) onCancel(); }}
      title="Prepare RFQ"
      description={`Request for quotation · ${itemIds.length} items · Suppliers provide prices, validity and payment terms.`}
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
        </div>
        <FormField label="Instructions (optional)"><Textarea value={instructions} maxLength={5000} onChange={(event) => setInstructions(event.target.value)} /></FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Procurement contact"><Input maxLength={150} value={contact} onChange={(event) => setContact(event.target.value)} /></FormField>
          <FormField label="Email or telephone"><Input maxLength={200} value={contactDetails} onChange={(event) => setContactDetails(event.target.value)} /></FormField>
        </div>
        {error && <p role="alert" className="m-0 text-danger">{error}</p>}
      </div>
    </Dialog>
  );
}
