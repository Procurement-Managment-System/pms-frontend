import { useEffect, useState, type FormEvent } from 'react';
import { LuX } from 'react-icons/lu';

export interface PurchaseOrderRecord {
  id: string;
  supplier: string;
  department: string;
  status: string;
  amount: number;
  issued: string;
  due: string;
  request: string;
  costCentre: string;
  available: number;
  attachments: number;
}

export type PurchaseOrderDialog = 'view' | 'message' | null;

function money(amount: number) {
  return `UGX ${new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 }).format(amount)}`;
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div className="bho-dialog-detail"><dt>{label}</dt><dd>{value}</dd></div>;
}

export function PurchaseOrderActionDialogs({
  order,
  dialog,
  onClose,
}: {
  order: PurchaseOrderRecord | null;
  dialog: PurchaseOrderDialog;
  onClose: () => void;
}) {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [validation, setValidation] = useState('');
  const [reminderNotice, setReminderNotice] = useState('');

  useEffect(() => {
    setReminderNotice('');
    if (dialog === 'message') {
      setSubject('');
      setMessage('');
      setValidation('');
    }
  }, [dialog, order?.id]);

  if (!order || !dialog) return null;

  function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!subject.trim() || !message.trim()) {
      setValidation('Enter both a subject and a message.');
      return;
    }
    setValidation('Messaging is unavailable because the backend has no purchase order messaging endpoint. Nothing was sent.');
  }

  const title = dialog === 'view' ? `Purchase order ${order.id}` : `Message about ${order.id}`;

  return <div
    className="bho-dialog-backdrop"
    role="presentation"
    onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
  >
    <section
      className="bho-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bho-dialog-title"
      onKeyDown={(event) => { if (event.key === 'Escape') onClose(); }}
    >
      <header className="bho-dialog-header">
        <div><p>{dialog === 'view' ? 'ORDER DETAILS' : 'INTERNAL MESSAGE'}</p><h2 id="bho-dialog-title">{title}</h2></div>
        <button className="bho-dialog-close" type="button" aria-label="Close dialog" onClick={onClose}><LuX size={17} /></button>
      </header>

      {dialog === 'view' ? <>
        <div className="bho-dialog-scroll">
          <p className="bho-dialog-info" role="status">Preview record. Purchase order data is not connected to the backend.</p>
          <section className="bho-dialog-section">
            <h3>Purchase Order Information</h3>
            <dl className="bho-dialog-grid">
              <Detail label="Purchase Order ID" value={order.id} />
              <Detail label="Supplier" value={order.supplier} />
              <Detail label="Department" value={order.department} />
              <Detail label="Order status" value={order.status} />
              <Detail label="Total order amount" value={money(order.amount)} />
              <Detail label="Date issued" value={order.issued} />
              <Detail label="Expected delivery" value={order.due} />
              <Detail label="Actual delivery" value="Unavailable" />
            </dl>
          </section>

          <section className="bho-dialog-section">
            <h3>Linked Requisition</h3>
            <dl className="bho-dialog-grid">
              <Detail label="Requisition reference" value={order.request} />
              <Detail label="Request title and description" value="Unavailable from the current order record" />
              <Detail label="Requester" value="Unavailable" />
              <Detail label="Department" value={order.department} />
              <Detail label="Approved budget" value="Unavailable" />
              <Detail label="Cost centre" value={order.costCentre} />
              <Detail label="Supporting documents" value={`${order.attachments} listed; files are not available here`} />
            </dl>
          </section>

          <section className="bho-dialog-section">
            <h3>Order Items</h3>
            <div className="bho-dialog-empty">Item names, descriptions, quantities and prices are not included in the current order data.</div>
          </section>
        </div>
        <footer className="bho-dialog-footer bho-dialog-footer-split">
          <div>
            <p>Reminders cannot be sent until Django provides a purchase order reminder action.</p>
            {reminderNotice && <p className="bho-dialog-validation" role="status">{reminderNotice}</p>}
          </div>
          <div><button className="bho-dialog-secondary" type="button" onClick={onClose}>Close</button><button className="bho-dialog-primary" type="button" onClick={() => setReminderNotice('No reminder was sent because the backend reminder action is unavailable.')}>Send Reminder</button></div>
        </footer>
      </> : <>
        <form onSubmit={submitMessage} noValidate>
          <div className="bho-dialog-scroll">
            <p className="bho-dialog-info" role="status">The recipient and message delivery service are not available from the current backend.</p>
            <section className="bho-dialog-section">
              <h3>Recipient</h3>
              <dl className="bho-dialog-grid">
                <Detail label="Procurement Officer" value="Not provided by the backend" />
                <Detail label="Role" value="Procurement Officer · recipient not assigned" />
              </dl>
            </section>
            <section className="bho-dialog-section">
              <h3>Purchase Order</h3>
              <dl className="bho-dialog-grid">
                <Detail label="Reference" value={order.id} />
                <Detail label="Supplier" value={order.supplier} />
                <Detail label="Department" value={order.department} />
              </dl>
            </section>
            <section className="bho-dialog-section">
              <h3>Message</h3>
              <label className="bho-dialog-field">Subject<input value={subject} onChange={(event) => { setSubject(event.target.value); setValidation(''); }} required maxLength={255} placeholder="Subject" /></label>
              <label className="bho-dialog-field">Message<textarea value={message} onChange={(event) => { setMessage(event.target.value); setValidation(''); }} required rows={5} placeholder="Write your message to the Procurement Officer..." /></label>
              {validation && <p className="bho-dialog-validation" role="alert">{validation}</p>}
              <div className="bho-dialog-send-row"><span>Sending is unavailable until Django supports purchase order messaging.</span><button className="bho-dialog-primary" type="submit">Send Message</button></div>
            </section>
          </div>
          <footer className="bho-dialog-footer bho-dialog-footer-split">
            <p>The backend does not support order messaging yet. Submitting this form will not send a message.</p>
            <div><button className="bho-dialog-secondary" type="button" onClick={onClose}>Cancel</button></div>
          </footer>
        </form>
      </>}
    </section>
  </div>;
}
