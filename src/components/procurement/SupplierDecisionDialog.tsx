import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import {
  LuArrowLeft,
  LuBuilding2,
  LuCalendarDays,
  LuCheck,
  LuFileCheck2,
  LuHash,
  LuPhone,
  LuTriangleAlert,
  LuUserRound,
  LuX,
} from 'react-icons/lu';
import { ApiError } from '../../api/client.ts';
import type { StaffSupplier, StaffSupplierDocument } from '../../api/suppliers.ts';
import { Textarea } from '../../design-system/ui/index.ts';
import { formatDate } from '../../lib/format/index.ts';
import { supplierAccountStatus, supplierDocumentReviewStatus } from '../../lib/status/index.ts';
import { StatusBadge } from '../status/StatusBadge.tsx';
import { supplierDocumentTypeLabel } from '../supplier/supplierDocumentTypes.ts';

export const supplierCode = (id: number) => `SUP-${String(id).padStart(4, '0')}`;

/** Shortest reason accepted when rejecting a supplier or a document. */
export const SUPPLIER_REASON_MIN_LENGTH = 10;
const REASON_MAX_LENGTH = 1000;
const COMMENT_MAX_LENGTH = 500;

const secondary =
  'inline-flex min-w-24 items-center justify-center gap-2 rounded-lg border border-line bg-panel px-5 py-2.5 text-sm font-semibold text-content hover:bg-surface disabled:opacity-50';
const green =
  'inline-flex min-w-30 items-center justify-center gap-2 rounded-lg bg-success-strong px-5 py-2.5 text-sm font-semibold text-white hover:bg-success-strong-hover disabled:cursor-not-allowed disabled:opacity-50';
const red =
  'inline-flex min-w-30 items-center justify-center gap-2 rounded-lg bg-danger px-5 py-2.5 text-sm font-semibold text-white hover:bg-danger-hover disabled:cursor-not-allowed disabled:opacity-50';

type Fact = { label: string; icon: ReactNode; value: string };

/** The card at the top of every supplier dialog, laid out like the purchase-request summary. */
function SummaryCard({ icon, title, subtitle, status, facts, className = 'mt-5' }: {
  icon: ReactNode; title: string; subtitle: string; status: ReactNode; facts: Fact[]; className?: string;
}) {
  const edge = (index: number) =>
    index === 0 ? 'sm:pr-4' : index < facts.length - 1 ? 'sm:border-l sm:border-line sm:px-4' : 'sm:border-l sm:border-line sm:pl-4';
  return (
    <section className={`${className} rounded-xl border border-line px-4`} aria-label={`${title} summary`}>
      <div className="flex flex-wrap items-center gap-4 py-4">
        <span className="grid h-12 w-12 flex-none place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-200">{icon}</span>
        <div className="min-w-0 flex-[1_1_10rem]">
          <p className="m-0 truncate text-base font-bold text-content">{title}</p>
          <p className="mb-0 mt-1 truncate text-xs text-muted">{subtitle}</p>
        </div>
        <span className="flex-none self-start">{status}</span>
      </div>
      <dl className="mb-0 grid grid-cols-1 gap-3 border-t border-line py-4 text-sm sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-0">
        {facts.map((fact, index) => (
          <div key={fact.label} className={`min-w-0 ${edge(index)}`}>
            <dt className="text-xs text-muted">{fact.label}</dt>
            <dd className="mb-0 mt-1.5 flex min-w-0 items-center gap-2 font-semibold">
              <span className="flex-none text-muted" aria-hidden="true">{fact.icon}</span>
              <span className="min-w-0 break-words">{fact.value}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function SupplierSummaryCard({ supplier, className }: { supplier: StaffSupplier; className?: string }) {
  return (
    <SummaryCard
      className={className}
      icon={<LuBuilding2 size={22} aria-hidden="true" />}
      title={supplier.name}
      subtitle={`${supplierCode(supplier.id)} · ${supplier.email}`}
      status={<StatusBadge status={supplierAccountStatus(supplier.status)} />}
      facts={[
        { label: 'Contact person', icon: <LuUserRound size={16} />, value: supplier.contact_person || '—' },
        { label: 'Phone', icon: <LuPhone size={16} />, value: supplier.phone || '—' },
        { label: 'Registration no.', icon: <LuHash size={16} />, value: supplier.registration_number || '—' },
      ]}
    />
  );
}

function SupplierDocumentCard({ document, supplier }: { document: StaffSupplierDocument; supplier: StaffSupplier }) {
  return (
    <SummaryCard
      icon={<LuFileCheck2 size={22} aria-hidden="true" />}
      title={supplierDocumentTypeLabel(document.document_type)}
      subtitle={document.original_name}
      status={<StatusBadge status={supplierDocumentReviewStatus(document.effective_status)} />}
      facts={[
        { label: 'Supplier', icon: <LuBuilding2 size={16} />, value: supplier.name },
        { label: 'Uploaded', icon: <LuCalendarDays size={16} />, value: formatDate(document.uploaded_at) },
        { label: 'Expires', icon: <LuCalendarDays size={16} />, value: document.expiry_date ? formatDate(document.expiry_date) : 'No expiry' },
      ]}
    />
  );
}

export type SupplierReview =
  | { action: 'approve' | 'reject' }
  | { action: 'verify' | 'reject'; document: StaffSupplierDocument };

/**
 * Approve Supplier, Reject Supplier (two steps), Verify Document and Reject Document (two steps).
 * The same look as the purchase-request dialogs. It is a native modal <dialog>, so it sits above
 * the Manage supplier dialog that opens it. onConfirm saves; on failure the error shows and the
 * dialog stays open, on success it closes.
 */
export function SupplierDecisionDialog({ review, supplier, verifiedRequired, requiredCount, onClose, onConfirm }: {
  review: SupplierReview;
  supplier: StaffSupplier;
  verifiedRequired: number;
  requiredCount: number;
  onClose: () => void;
  onConfirm: (text: string) => Promise<unknown>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const submitting = useRef(false);
  const titleId = useId();
  const descriptionId = useId();
  const fieldId = useId();
  const [text, setText] = useState('');
  const [step, setStep] = useState<'reason' | 'confirm'>('reason');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);

  const document = 'document' in review ? review.document : null;
  const rejecting = review.action === 'reject';
  const trimmed = text.trim();
  const tooShort = trimmed.length < SUPPLIER_REASON_MIN_LENGTH;
  const documentLabel = document ? supplierDocumentTypeLabel(document.document_type) : '';
  const allVerified = verifiedRequired >= requiredCount;

  async function confirm() {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError('');
    let saved = false;
    try {
      await onConfirm(trimmed);
      saved = true;
    } catch (cause) {
      const reasonErrors = cause instanceof ApiError ? cause.fieldErrors.reason ?? cause.fieldErrors.comment : undefined;
      setError(reasonErrors?.length
        ? reasonErrors.join(' ')
        : cause instanceof Error && cause.message ? cause.message : 'Could not save this decision. Try again.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
    if (saved) onClose();
  }
  const cancel = () => { if (!submitting.current) onClose(); };

  const card = document ? <SupplierDocumentCard document={document} supplier={supplier} /> : <SupplierSummaryCard supplier={supplier} />;
  let title: string;
  let description: string;
  let body: ReactNode;
  let actions: ReactNode;

  if (!rejecting) {
    title = document ? 'Verify Document' : 'Approve Supplier';
    description = document
      ? 'Confirm this document is valid, readable and up to date.'
      : 'Confirm this supplier registration. The supplier can then sign in and respond to requests.';
    body = <>
      {card}
      {!document && (
        <p className={`mb-0 mt-3 flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold ${allVerified ? 'border-line' : 'border-warning-border bg-warning-bg text-warning-text'}`}>
          {allVerified ? <LuFileCheck2 size={16} className="flex-none text-success-text" aria-hidden="true" /> : <LuTriangleAlert size={16} className="flex-none" aria-hidden="true" />}
          {verifiedRequired} of {requiredCount} required documents verified
        </p>
      )}
      {document && (
        <label className="mt-5 block text-sm font-semibold" htmlFor={fieldId}>
          Comments (optional)
          <Textarea id={fieldId} rows={3} maxLength={COMMENT_MAX_LENGTH} value={text} disabled={busy} onChange={(event) => setText(event.target.value)}
            placeholder="Add a comment (e.g., checked against the issuing authority)" className="mt-2 min-h-21 w-full resize-none font-normal" />
        </label>
      )}
    </>;
    actions = <>
      <button type="button" className={secondary} disabled={busy} onClick={cancel}>Cancel</button>
      <button type="button" className={green} disabled={busy} onClick={() => void confirm()}>
        <LuCheck size={16} aria-hidden="true" />
        {busy ? (document ? 'Verifying…' : 'Approving…') : document ? 'Verify document' : 'Approve supplier'}
      </button>
    </>;
  } else if (step === 'reason') {
    title = document ? 'Reject Document' : 'Reject Supplier';
    description = document
      ? 'Explain what is wrong with this document. The supplier will see this reason and can upload a new one.'
      : 'Explain why this registration cannot be approved. The supplier will see this reason.';
    body = <>
      {card}
      <div className="mt-5">
        <label className="block text-sm font-semibold" htmlFor={fieldId}>Reason for rejecting</label>
        <Textarea id={fieldId} aria-describedby={`${fieldId}-help`} autoFocus rows={4} maxLength={REASON_MAX_LENGTH} value={text}
          onChange={(event) => setText(event.target.value)} placeholder={document ? 'For example: the scan is unreadable.' : 'For example: the tax clearance certificate has expired.'}
          className="mt-2 min-h-24 w-full resize-y" />
        <p id={`${fieldId}-help`} className="mb-0 mt-1.5 flex justify-between gap-3 text-xs text-muted">
          <span>{tooShort ? `At least ${SUPPLIER_REASON_MIN_LENGTH} characters.` : 'Looks good.'}</span>
          <span>{text.length} / {REASON_MAX_LENGTH}</span>
        </p>
      </div>
    </>;
    actions = <>
      <button type="button" className={secondary} disabled={busy} onClick={cancel}>Cancel</button>
      <button type="button" className={red} disabled={tooShort} onClick={() => setStep('confirm')}>Continue</button>
    </>;
  } else {
    title = document ? `Reject ${documentLabel}?` : `Reject ${supplier.name}?`;
    description = document
      ? 'The supplier will be notified, will see your reason and can upload a new document.'
      : `This can't be undone. ${supplier.contact_person || 'The supplier'} will be notified and will see your reason.`;
    body = <>
      {card}
      <section className="mt-5 rounded-xl border border-danger-border bg-danger-bg p-4" aria-label="Reason for rejecting">
        <p className="m-0 flex items-center gap-2 text-sm font-semibold text-danger-text">
          <LuTriangleAlert size={16} aria-hidden="true" />Reason the supplier will see
        </p>
        <p className="mb-0 mt-2 whitespace-pre-wrap break-words text-sm text-content">{trimmed}</p>
      </section>
    </>;
    actions = <>
      <button type="button" className={secondary} disabled={busy} onClick={() => setStep('reason')}>
        <LuArrowLeft size={15} aria-hidden="true" />Back
      </button>
      <button type="button" className={red} disabled={busy || tooShort} onClick={() => void confirm()}>
        <LuX size={16} aria-hidden="true" />
        {busy ? 'Rejecting…' : document ? 'Reject document' : 'Reject supplier'}
      </button>
    </>;
  }

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => { event.preventDefault(); cancel(); }}
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto border-0 bg-transparent p-0 text-content backdrop:bg-slate-950/55"
    >
      <div className="grid min-h-full place-items-center p-4">
        {/* rounded-[1rem] (= rounded-2xl): page-level card rules restyle .bg-panel.rounded-2xl sections inside .uniform-page, which would override this padding. */}
        <section className="w-full max-w-150 rounded-[1rem] border border-line bg-panel p-5 text-content shadow-2xl sm:p-6">
          <header className="flex items-start justify-between gap-3">
            <div>
              <h3 className="m-0 text-xl font-bold" id={titleId}>{title}</h3>
              <p className="mb-0 mt-1 text-sm text-muted" id={descriptionId}>{description}</p>
            </div>
            <button type="button" aria-label="Close" disabled={busy} onClick={cancel} className="rounded-md p-1 text-muted hover:bg-surface disabled:opacity-50">
              <LuX size={16} aria-hidden="true" />
            </button>
          </header>
          {body}
          {error && (!rejecting || step === 'confirm') && <p className="mt-3 text-sm text-rose-600 dark:text-rose-300" role="alert">{error}</p>}
          <div className="mt-6 flex flex-wrap justify-end gap-3">{actions}</div>
        </section>
      </div>
    </dialog>
  );
}
