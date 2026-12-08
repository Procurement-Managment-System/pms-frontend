import { PaymentReadinessLookup } from '../components/finance/PaymentReadinessLookup.tsx';
import { useEffect, useRef, useState, type FormEvent, type InputEvent } from 'react';
import { LuCheck, LuFileText } from 'react-icons/lu';
import {
  confirmCompletedPayment,
  paymentInvoiceMessages,
  downloadPaymentEvidence,
  getConfirmedPayment,
  listConfirmedPayments,
  type PaymentRecord,
} from '../api/finance/payments.ts';
import { loadFinanceBudgetDashboard, type FinanceBudgetDashboard } from '../api/budgets/financeDashboard.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { PaymentEvidenceField } from '../components/finance/PaymentEvidenceField.tsx';
import { FinanceAlert } from '../components/finance/FinanceAlert.tsx';
import { FinanceRequiredIndicator } from '../components/finance/FinanceRequiredIndicator.tsx';
import { FinanceStatusBadge } from '../components/finance/FinanceStatusBadge.tsx';
import { formatDateTime, formatMoney } from '../lib/format/index.ts';
import { useCurrentSessionUser } from '../access/CurrentSessionContext.ts';
import { accountDraftKeys, clearAccountDraft, readAccountDraft, writeAccountDraft } from '../services/accountDraftStorage.ts';
import { SearchableSelect } from '../design-system/ui/index.ts';

const draftKey = accountDraftKeys.payment;
const requiredPaymentFields = ['procurement_reference', 'supplier_name', 'amount', 'payment_date', 'payment_method', 'transaction_reference'];

function errorMessage(reason: unknown) {
  return reason instanceof Error ? reason.message : 'Payment confirmation could not be saved.';
}

function draftText(owner: number | undefined, field: string) {
  try {
    const raw = readAccountDraft(draftKey, owner);
    const values = raw ? JSON.parse(raw) as Record<string, unknown> : {};
    return typeof values[field] === 'string' ? values[field] as string : '';
  } catch {
    return '';
  }
}

export function PaymentConfirmationPage() {
  const sessionOwner = useCurrentSessionUser()?.id;
  const owner = sessionOwner == null ? undefined : Number(sessionOwner);
  const formRef = useRef<HTMLFormElement>(null);
  const [evidence, setEvidence] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [invoiceCheck, setInvoiceCheck] = useState<Awaited<ReturnType<typeof confirmCompletedPayment>>['invoice_check'] | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [completedFields, setCompletedFields] = useState(0);
  const [reference, setReference] = useState(() => draftText(owner, 'procurement_reference'));
  const [payee, setPayee] = useState(() => draftText(owner, 'supplier_name'));
  const [budgetData, setBudgetData] = useState<FinanceBudgetDashboard | null>(null);
  const [budgetError, setBudgetError] = useState('');
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [paymentsLoading, setPaymentsLoading] = useState(true);
  const [paymentsError, setPaymentsError] = useState('');
  const [paymentsRevision, setPaymentsRevision] = useState(0);
  const [selectedPayment, setSelectedPayment] = useState<PaymentRecord | null>(null);
  const [paymentDetailLoading, setPaymentDetailLoading] = useState(false);
  const [paymentDetailError, setPaymentDetailError] = useState('');
  const [evidenceLoadingId, setEvidenceLoadingId] = useState<string | null>(null);

  function updateCompletion(form: HTMLFormElement) {
    const filled = requiredPaymentFields.filter((name) => {
      const field = form.elements.namedItem(name);
      return field instanceof HTMLInputElement || field instanceof HTMLSelectElement
        ? field.value.trim().length > 0
        : false;
    }).length;
    setCompletedFields(filled);
  }

  useEffect(() => {
    const controller = new AbortController();
    void loadFinanceBudgetDashboard({}, controller.signal)
      .then((data) => { if (!controller.signal.aborted) setBudgetData(data); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setBudgetError(errorMessage(reason)); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void listConfirmedPayments(controller.signal)
      .then((records) => { if (!controller.signal.aborted) setPayments(records); })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setPaymentsError(errorMessage(reason));
      })
      .finally(() => { if (!controller.signal.aborted) setPaymentsLoading(false); });
    return () => controller.abort();
  }, [paymentsRevision]);

  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    try {
      const rawDraft = readAccountDraft(draftKey, owner);
      if (!rawDraft) return;
      const draft = JSON.parse(rawDraft) as Record<string, string>;
      for (const field of Array.from(form.elements)) {
        if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement) {
          if (field.name && typeof draft[field.name] === 'string') field.value = draft[field.name];
        }
      }
      updateCompletion(form);
      setSaved('Your saved payment draft was restored. Reattach any payment evidence.');
    } catch {
      clearAccountDraft(draftKey, owner);
    }
  }, [owner]);

  function handleInput(event: InputEvent<HTMLFormElement>) {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.name === 'procurement_reference') setReference(target.value);
    if (target instanceof HTMLInputElement && target.name === 'supplier_name') setPayee(target.value);
    updateCompletion(event.currentTarget);
  }

  function saveDraft() {
    const form = formRef.current;
    if (!form) return;
    const values: Record<string, string> = {};
    for (const [key, value] of new FormData(form).entries()) {
      if (typeof value === 'string') values[key] = value;
    }
    try {
      writeAccountDraft(draftKey, owner, JSON.stringify(values));
      setSaved('Draft saved on this device. Attach the payment evidence again when you return.');
      setError('');
    } catch {
      setError('This browser could not save the payment draft.');
    }
  }

  async function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (!evidence) {
      setError('Upload payment evidence before recording the payment.');
      return;
    }
    setSaving(true);
    setError('');
    setSaved('');
    setInvoiceCheck(null);
    const payload = new FormData(event.currentTarget);
    payload.set('currency', 'UGX');
    try {
      const response = await confirmCompletedPayment(payload);
      setInvoiceCheck(response.invoice_check ?? null);
      setSaved(`Payment confirmation saved${response.id ? ` · ${response.id}` : ''}.`);
      setPaymentsLoading(true);
      setPaymentsError('');
      setPaymentsRevision((revision) => revision + 1);
      clearAccountDraft(draftKey, owner);
      formRef.current?.reset();
      setEvidence(null);
      setReference('');
      setPayee('');
      setCompletedFields(0);
      setResetKey((value) => value + 1);
      window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path: '/api/finance/payments/' } }));
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  }

  async function openPaymentDetail(payment: PaymentRecord) {
    const controller = new AbortController();
    setPaymentDetailLoading(true);
    setPaymentDetailError('');
    try {
      const detail = await getConfirmedPayment(payment.id, controller.signal);
      setSelectedPayment(detail);
    } catch (reason) {
      setPaymentDetailError(errorMessage(reason));
    } finally {
      setPaymentDetailLoading(false);
    }
  }

  async function downloadEvidence(payment: PaymentRecord) {
    setEvidenceLoadingId(String(payment.id));
    setPaymentsError('');
    try {
      await downloadPaymentEvidence(payment.id, payment.evidence_original_name || `payment-${payment.id}-evidence`);
    } catch (reason) {
      setPaymentsError(errorMessage(reason));
    } finally {
      setEvidenceLoadingId(null);
    }
  }

  const budget = budgetData?.summary;
  const readiness = Math.round(((completedFields + (evidence ? 1 : 0)) / (requiredPaymentFields.length + 1)) * 100);

  return (
    <DashboardPageLayout
      eyebrow="Home / Payments"
      title="Payment processing"
      description="Record completed payments against approved requisitions and review payment evidence."
      className="finance-dashboard payment-processing-page"
    >
      <section className="payment-summary-grid" aria-label="Payment overview">
        <article className="payment-summary-card">
          <h2>Form progress</h2>
          <div className="payment-readiness">
            <div className="payment-readiness-donut" style={{ background: `conic-gradient(#4f7996 0 ${readiness}%, #e9edf1 ${readiness}% 100%)` }} role="img" aria-label={`${readiness}% of required payment information completed`}>
              <span>{readiness}%</span>
            </div>
            <div className="payment-readiness-list">
              <span><i className={completedFields === requiredPaymentFields.length ? 'is-done' : ''} />Payment details <b>{completedFields}/{requiredPaymentFields.length}</b></span>
              <span><i className={evidence ? 'is-done' : ''} />Evidence <b>{evidence ? 'Attached' : 'Required'}</b></span>
              <span><i className={readiness === 100 ? 'is-done' : ''} />Record payment <b>{readiness === 100 ? 'Ready' : 'Pending'}</b></span>
            </div>
          </div>
        </article>
        <article className="payment-summary-card payment-budget-summary">
          <div><h2>Available budget</h2><strong>{budget ? formatMoney(Number(budget.remaining) || 0) : '—'}</strong><p>{budgetError ? 'Budget balance unavailable' : `Remaining balance${budgetData?.financial_years.find((year) => year.is_current)?.name ? ` · ${budgetData.financial_years.find((year) => year.is_current)?.name}` : ''}`}</p></div>
          <div className="payment-budget-bars" aria-hidden="true"><i /><i /><i /><i /><i /></div>
        </article>
        <article className="payment-summary-card payment-budget-checks">
          <div><h2>Form checklist</h2><p>{readiness === 100 ? 'Payment details and evidence ready' : `${requiredPaymentFields.length - completedFields} required details · ${evidence ? 'evidence attached' : 'evidence required'}`}</p></div>
          <div className="payment-check-gauge"><div className="payment-gauge-ticks" aria-hidden="true">{Array.from({ length: 15 }, (_, index) => <i className={index < Math.round(readiness / 100 * 15) ? 'is-active' : ''} key={index} />)}</div><strong>{readiness}%</strong><small>complete</small></div>
          <span className={`payment-active-pill ${readiness === 100 ? 'is-ready' : ''}`}>{readiness === 100 ? 'READY' : 'IN PROGRESS'}</span>
        </article>
      </section>

      <PaymentReadinessLookup />
      {invoiceCheck && <FinanceAlert tone={invoiceCheck.status === 'OK' ? 'success' : 'warning'}>
        {paymentInvoiceMessages[invoiceCheck.status]} Verified invoices: {formatMoney(invoiceCheck.verified_invoice_total)}.
        Total paid: {formatMoney(invoiceCheck.paid_total_after)}.
      </FinanceAlert>}
      <div className="payment-main-grid">
        <section className="payment-form-card">
          {error && <FinanceAlert tone="error" className="mb-3">{error}</FinanceAlert>}
          {saved && <FinanceAlert tone="success" className="mb-3">{saved}</FinanceAlert>}
          <div className="payment-section-heading"><h2>Make payment</h2><p>Record a completed payment against an approved purchase request reference (REQ-####).</p></div>
          <form ref={formRef} className="payment-form" onSubmit={submitPayment} onInput={handleInput}>
            <div className="payment-fields-grid">
              <label><span>Approved purchase request reference<FinanceRequiredIndicator/></span><input name="procurement_reference" type="text" required placeholder="REQ-0001" /></label>
              <label><span>Payee<FinanceRequiredIndicator/></span><input name="supplier_name" type="text" required placeholder="Supplier / payee name" /></label>
              <label><span>Payment amount<FinanceRequiredIndicator/></span><input name="amount" type="number" min="0.01" step="0.01" required placeholder="UGX 0" /></label>
              <label><span>Payment date<FinanceRequiredIndicator/></span><input name="payment_date" type="date" required /></label>
              <label><span>Payment method<FinanceRequiredIndicator/></span><SearchableSelect name="payment_method" required defaultValue=""><option value="" disabled>Select payment method</option><option value="bank_transfer">Bank transfer</option><option value="mobile_money">Mobile money</option><option value="cheque">Cheque</option><option value="cash">Cash</option><option value="other">Other</option></SearchableSelect></label>
              <label><span>Payment reference<FinanceRequiredIndicator/></span><input name="transaction_reference" type="text" required placeholder="Enter transaction reference" /></label>
            </div>
            <label className="payment-notes-field"><span>Notes</span><textarea name="notes" rows={2} placeholder="Optional payment notes" /></label>
            <div className="payment-evidence-block"><strong>Supporting documents</strong><PaymentEvidenceField key={resetKey} resetKey={resetKey} onSelect={setEvidence} /></div>
            <p className="payment-form-hint">Confirm only after the payment has completed and attach payment evidence.</p>
            <div className="payment-form-actions">
              <button type="button" className="payment-save-button" disabled={!owner || saving} onClick={saveDraft}>Save draft</button>
              <button type="submit" className="payment-submit-button" disabled={saving}><LuCheck size={14} aria-hidden="true" />{saving ? 'Recording payment…' : 'Record payment'}</button>
            </div>
          </form>
        </section>

        <aside className="payment-workflow-card" aria-label="Workflow and related items">
          <h2>Workflow &amp; related items</h2>
          <FinanceStatusBadge status={readiness === 100 ? 'Approved' : 'In Progress'}>{readiness === 100 ? 'Form complete' : 'Form in progress'}</FinanceStatusBadge>
          <dl>
            <dt>Owner</dt><dd>Finance</dd>
            <dt>Current step</dt><dd>Payments</dd>
            <dt>Reference</dt><dd>{reference || 'Enter an approved REQ reference'}</dd>
            <dt>Payee</dt><dd>{payee || 'Enter supplier / payee'}</dd>
            <dt>Budget status</dt><dd>{budget ? `Remaining balance · ${formatMoney(Number(budget.remaining) || 0)}` : budgetError ? 'Unavailable' : 'Loading balance…'}</dd>
            <dt>Next action</dt><dd>{readiness === 100 ? 'Record payment' : 'Complete payment details and attach evidence'}</dd>
          </dl>
          <div className="payment-audit-note"><strong>Payment evidence</strong><p>{evidence ? evidence.name : 'A receipt or payment advice is required to record this payment.'}</p><span><LuFileText size={12} aria-hidden="true" /> Linked to payment confirmation</span></div>
        </aside>
      </div>

      <section className="payment-related-card" aria-label="Related records">
        <div className="payment-section-heading"><h2>Related records</h2><p>Details currently entered for this payment.</p></div>
        <div className="payment-related-grid">
          <div><strong>{reference || 'Approved requisition'}</strong><span>Procurement reference</span><small className={reference ? 'is-linked' : ''}>{reference ? 'Entered' : 'Required'}</small></div>
          <div><strong>{payee || 'Supplier / payee'}</strong><span>Payment recipient</span><small className={payee ? 'is-linked' : ''}>{payee ? 'Entered' : 'Required'}</small></div>
          <div><strong>{budget ? formatMoney(Number(budget.allocated) || 0) : 'Budget allocation'}</strong><span>Finance budget</span><small className={budget ? 'is-linked' : ''}>{budget ? 'Available' : 'Unavailable'}</small></div>
          <div><strong>{evidence ? 'Evidence attached' : 'Payment evidence'}</strong><span>Supporting document</span><small className={evidence ? 'is-linked' : ''}>{evidence ? 'Attached' : 'Required'}</small></div>
        </div>
      </section>

      <section className="payment-related-card payment-history-card" aria-label="Confirmed payments">
        <div className="payment-section-heading"><h2>Confirmed payments</h2><p>Payment records and their private supporting evidence.</p></div>
        {paymentsError && <FinanceAlert tone="error">Payment records could not be loaded. {paymentsError}</FinanceAlert>}
        {paymentsLoading ? <FinanceAlert tone="info">Loading confirmed payments…</FinanceAlert>
          : payments.length === 0 && !paymentsError ? <FinanceAlert tone="info">No confirmed payments have been recorded.</FinanceAlert>
            : payments.length > 0 && <div className="payment-history-table-wrap"><table className="payment-history-table"><thead><tr><th>Reference</th><th>Payee</th><th>Amount</th><th>Payment date</th><th>Transaction ref.</th><th>Status</th><th>Actions</th></tr></thead><tbody>{payments.map((payment) => <tr key={payment.id}><td>{payment.procurement_reference}</td><td>{payment.supplier_name}</td><td>{formatMoney(Number(payment.amount))}</td><td>{payment.payment_date}</td><td>{payment.transaction_reference}</td><td><FinanceStatusBadge status={payment.payment_status || payment.status}/></td><td><div className="payment-history-actions"><button type="button" onClick={() => void openPaymentDetail(payment)}>View</button><button type="button" disabled={evidenceLoadingId === String(payment.id)} onClick={() => void downloadEvidence(payment)}>{evidenceLoadingId === String(payment.id) ? 'Downloading…' : 'Evidence'}</button></div></td></tr>)}</tbody></table></div>}
        {paymentDetailLoading && <FinanceAlert tone="info">Loading payment details…</FinanceAlert>}
        {paymentDetailError && <FinanceAlert tone="error">Payment details could not be loaded. {paymentDetailError}</FinanceAlert>}
        {selectedPayment && <article className="payment-history-detail"><div className="payment-history-detail-heading"><h3>Payment {selectedPayment.id}</h3><button type="button" onClick={() => setSelectedPayment(null)}>Close</button></div><dl><div><dt>Approved requisition</dt><dd>{selectedPayment.procurement_reference}</dd></div><div><dt>Payee</dt><dd>{selectedPayment.supplier_name}</dd></div><div><dt>Amount</dt><dd>{formatMoney(Number(selectedPayment.amount))}</dd></div><div><dt>Method</dt><dd>{selectedPayment.payment_method.replaceAll('_', ' ')}</dd></div><div><dt>Transaction reference</dt><dd>{selectedPayment.transaction_reference}</dd></div><div><dt>Confirmed</dt><dd>{formatDateTime(selectedPayment.confirmed_at)}</dd></div><div><dt>Evidence file</dt><dd>{selectedPayment.evidence_original_name || 'Unavailable'}</dd></div><div><dt>Notes</dt><dd>{selectedPayment.notes || '—'}</dd></div></dl></article>}
      </section>
    </DashboardPageLayout>
  );
}
