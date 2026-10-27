import { useRef, useState, type FormEvent } from 'react';
import { LuCheck, LuInfo } from 'react-icons/lu';
import { confirmCompletedPayment } from '../api/finance/payments.ts';
import { Card } from '../components/ui/Card.tsx';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { PaymentEvidenceField } from '../components/finance/PaymentEvidenceField.tsx';

function errorMessage(reason: unknown) {
  return reason instanceof Error ? reason.message : 'Payment confirmation could not be saved.';
}

export function PaymentConfirmationPage() {
  const formRef = useRef<HTMLFormElement>(null);
  const [evidence, setEvidence] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [resetKey, setResetKey] = useState(0);

  async function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!evidence) {
      setError('Upload payment evidence before confirming.');
      return;
    }
    setSaving(true);
    setError('');
    setSaved('');
    const payload = new FormData(event.currentTarget);
    payload.set('currency', 'UGX');
    try {
      const response = await confirmCompletedPayment(payload);
      setSaved(`Payment confirmation saved${response.id ? ` · ${response.id}` : ''}.`);
      formRef.current?.reset();
      setEvidence(null);
      setResetKey((value) => value + 1);
      window.dispatchEvent(
        new CustomEvent('greenhill:records-changed', {
          detail: { path: '/api/finance/payments/' },
        }),
      );
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  }

  return (
    <DashboardPageLayout
      eyebrow="Finance"
      title="Payment confirmation"
      description="Confirm completed payments and attach supporting evidence to the procurement record."
      className="finance-dashboard"
    >
      {error && (
        <section
          role="alert"
          className="api-error rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
        >
          {error}
        </section>
      )}
      {saved && (
        <section
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          {saved}
        </section>
      )}

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(260px,0.8fr)]">
        <Card title="Payment details" className="payment-confirmation-card">
          <form ref={formRef} className="space-y-4" onSubmit={submitPayment}>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-muted">
                <span>
                  Procurement reference <span className="text-rose-600">*</span>
                </span>
                <input
                  name="procurement_reference"
                  type="text"
                  required
                  placeholder="e.g. PO-1042 or REQ-1042"
                  className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-content"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-muted">
                <span>
                  Supplier / payee <span className="text-rose-600">*</span>
                </span>
                <input
                  name="supplier_name"
                  type="text"
                  required
                  placeholder="Supplier name"
                  className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-content"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-muted">
                <span>
                  Amount paid (UGX) <span className="text-rose-600">*</span>
                </span>
                <input
                  name="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  placeholder="0.00"
                  className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-content"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-muted">
                <span>
                  Payment date <span className="text-rose-600">*</span>
                </span>
                <input
                  name="payment_date"
                  type="date"
                  required
                  className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-content"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-muted">
                <span>
                  Payment method <span className="text-rose-600">*</span>
                </span>
                <select
                  name="payment_method"
                  required
                  defaultValue=""
                  className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-content"
                >
                  <option value="" disabled>
                    Select payment method
                  </option>
                  <option value="bank_transfer">Bank transfer</option>
                  <option value="mobile_money">Mobile money</option>
                  <option value="cheque">Cheque</option>
                  <option value="cash">Cash</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-muted">
                <span>
                  Transaction / bank reference <span className="text-rose-600">*</span>
                </span>
                <input
                  name="transaction_reference"
                  type="text"
                  required
                  placeholder="Payment reference"
                  className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-content"
                />
              </label>
            </div>

            <PaymentEvidenceField key={resetKey} resetKey={resetKey} onSelect={setEvidence} />

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-muted">
              <span>Confirmation notes</span>
              <textarea
                name="notes"
                rows={3}
                placeholder="Optional details about this payment"
                className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-content"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <p className="m-0 text-xs text-muted">
                Confirm only after the payment has completed.
              </p>
              <button
                type="submit"
                className="primary-button inline-flex items-center gap-2"
                disabled={saving}
              >
                <LuCheck size={15} aria-hidden="true" />
                {saving ? 'Saving confirmation…' : 'Confirm payment'}
              </button>
            </div>
          </form>
        </Card>

        <Card title="Confirmation checklist" className="payment-confirmation-guidance">
          <div className="space-y-3 text-sm text-muted">
            <p className="m-0">
              Confirm the transaction only after funds have been sent to the supplier.
            </p>
            <ul className="m-0 list-disc space-y-2 pl-5">
              <li>Enter the purchase order or requisition reference to link the confirmation.</li>
              <li>Record the paid amount, date, method, and transaction reference.</li>
              <li>Attach the receipt or payment advice as evidence.</li>
            </ul>
            <div className="flex gap-2 rounded-lg border border-line bg-surface p-3 text-xs">
              <LuInfo size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
              <p className="m-0">
                The confirmation and evidence are stored together against the procurement record.
              </p>
            </div>
          </div>
        </Card>
      </div>
    </DashboardPageLayout>
  );
}
