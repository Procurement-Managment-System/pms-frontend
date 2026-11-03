import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { procurementRulesApi, type ProcurementRuleRecord } from '../api/configuration/procurementRules.ts';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { suppliersApi, type ProcurementSupplier } from '../api/suppliers.ts';
import { request } from '../api/client.ts';

const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024;
const allowedDocumentTypes = ['application/pdf', 'image/jpeg', 'image/png'];
const allowedDocumentExtensions = /\.(pdf|jpe?g|png)$/i;

function requisitionId(value: string): number | null {
  const match = value.trim().match(/^(?:REQ-)?(\d+)$/i);
  if (!match) return null;
  const id = Number(match[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function localDateTimeMin() {
  const date = new Date(Date.now() + 60_000);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function requisitionValue(record: RequisitionRecord): number | null {
  if (record.estimated_total != null) {
    const value = Number(record.estimated_total);
    return Number.isFinite(value) ? value : null;
  }
  const amounts = record.items.map((item) => {
    if (item.unit_price == null || item.unit_price === '') return null;
    const value = Number(item.unit_price) * item.quantity;
    return Number.isFinite(value) ? value : null;
  });
  return amounts.length && amounts.every((amount) => amount !== null)
    ? amounts.reduce<number>((total, amount) => total + (amount ?? 0), 0)
    : null;
}

function matchingSingleSourceRule(
  record: RequisitionRecord,
  rules: ProcurementRuleRecord[],
): ProcurementRuleRecord | undefined {
  const value = requisitionValue(record);
  if (value == null) return undefined;
  return rules
    .filter((rule) => ['single_source', 'direct'].includes(rule.procurement_method))
    .filter((rule) => {
      const min = Number(rule.min_amount);
      const max = rule.max_amount == null ? null : Number(rule.max_amount);
      return value >= min && (max == null || value <= max);
    })
    .sort((a, b) => Number(b.min_amount) - Number(a.min_amount))[0];
}

function matchingMethodRule(
  record: RequisitionRecord,
  rules: ProcurementRuleRecord[],
  methods: string[],
): ProcurementRuleRecord | undefined {
  const value = requisitionValue(record);
  if (value == null) return undefined;
  return rules
    .filter((rule) => methods.includes(rule.procurement_method))
    .filter((rule) => {
      const min = Number(rule.min_amount);
      const max = rule.max_amount == null ? null : Number(rule.max_amount);
      return value >= min && (max == null || value <= max);
    })
    .sort((a, b) => Number(b.min_amount) - Number(a.min_amount))[0];
}

export function SingleSourceProcurementPage() {
  const [sourcingRoute, setSourcingRoute] = useState('open_tender');
  const [rules, setRules] = useState<ProcurementRuleRecord[]>([]);
  const [rulesLoading, setRulesLoading] = useState(true);
  const [rulesError, setRulesError] = useState('');
  const [requisition, setRequisition] = useState('');
  const [supplier, setSupplier] = useState('');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [justification, setJustification] = useState('');
  const [document, setDocument] = useState<File | null>(null);
  const [documentError, setDocumentError] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [suppliers, setSuppliers] = useState<ProcurementSupplier[]>([]);
  const [suppliersLoading, setSuppliersLoading] = useState(false);
  const [suppliersError, setSuppliersError] = useState('');
  const [solicitationType, setSolicitationType] = useState<'RFQ' | 'RFP'>('RFQ');
  const [closingAt, setClosingAt] = useState('');
  const [selectedSuppliers, setSelectedSuppliers] = useState<number[]>([]);
  const publishedSolicitationType = sourcingRoute === 'rfp' ? 'RFP' : solicitationType;

  useEffect(() => {
    const controller = new AbortController();
    void procurementRulesApi.listActive(controller.signal)
      .then((records) => setRules(records.filter((rule) => rule.is_active)))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setRulesError(error instanceof Error ? error.message : 'Procurement rules could not be loaded.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setRulesLoading(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (sourcingRoute !== 'rfq_rfp' && sourcingRoute !== 'rfp') return;
    const controller = new AbortController();
    setSuppliersLoading(true);
    setSuppliersError('');
    void suppliersApi.listActive(controller.signal)
      .then((records) => setSuppliers(records.filter((supplier) => supplier.status === 'ACTIVE')))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setSuppliersError(error instanceof Error ? error.message : 'The supplier list could not be loaded.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setSuppliersLoading(false);
      });
    return () => controller.abort();
  }, [sourcingRoute]);

  const handleDocumentChange = (file?: File) => {
    setDocument(file ?? null);
    setDocumentError('');
    setStatus('');
    if (!file) return;

    if (
      !allowedDocumentExtensions.test(file.name) ||
      (file.type !== '' && !allowedDocumentTypes.includes(file.type))
    ) {
      setDocument(null);
      setDocumentError('Choose a PDF, JPG, JPEG, or PNG file.');
    } else if (file.size > MAX_DOCUMENT_SIZE) {
      setDocument(null);
      setDocumentError('The file must be 10 MB or smaller.');
    }
  };

  const prepareAssignment = async (requireComplete: boolean) => {
    const nextErrors: Record<string, string> = {};
    const id = requisitionId(requisition);
    if (!id) nextErrors.requisition = 'Enter a requisition reference such as REQ-2418.';
    if (requireComplete && !supplier.trim()) nextErrors.supplier = 'Enter the proposed supplier.';
    if (requireComplete && (!amount || Number(amount) <= 0)) {
      nextErrors.amount = 'Enter an amount greater than zero.';
    }
    if (requireComplete && !reason) nextErrors.reason = 'Select a reason for using single-source procurement.';
    if (requireComplete && justification.trim().length < 50) {
      nextErrors.justification = 'Explain the reason in at least 50 characters.';
    }
    if (documentError) nextErrors.document = documentError;

    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return null;
    }

    if (rulesLoading) {
      setStatus('Procurement rules are still loading. Try again in a moment.');
      return null;
    }
    if (rulesError) {
      setStatus(`Procurement rules are unavailable: ${rulesError}`);
      return null;
    }

    try {
      const record = await requisitionsApi.getVisible(id!);
      if (record.status !== 'APPROVED') {
        setErrors({ requisition: 'Choose a requisition that has completed its initial approval.' });
        return null;
      }
      if (record.sourcing_status === 'PENDING_APPROVAL' || record.sourcing_status === 'APPROVED') {
        setErrors({ requisition: 'This requisition already has a submitted procurement decision.' });
        return null;
      }
      const rule = matchingSingleSourceRule(record, rules);
      if (!rule) {
        setErrors({
          requisition: 'No active single-source procurement rule matches this requisition amount.',
        });
        return null;
      }
      if (requireComplete && !document && !record.single_source_evidence_url) {
        setErrors({ document: 'Attach a supporting document before submitting.' });
        return null;
      }

      setErrors({});
      return { id: record.id, rule, record };
    } catch (error) {
      setErrors({
        requisition: error instanceof Error ? error.message : 'The requisition could not be loaded.',
      });
      return null;
    }
  };

  const saveAssignment = async (requireComplete: boolean) => {
    setStatus('');
    const assignment = await prepareAssignment(requireComplete);
    if (!assignment) return;

    setBusy(true);
    try {
      await requisitionsApi.saveProcurementMethod(assignment.id, {
        procurementRuleId: assignment.rule.id,
        proposedSupplier: supplier.trim(),
        estimatedAmount: amount,
        reasonCategory: reason,
        justification: justification.trim(),
        evidence: document,
      });
      return assignment;
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'The procurement details could not be saved.');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDraft = async () => {
    const assignment = await saveAssignment(false);
    if (assignment) {
      setStatus(`Draft saved for REQ-${assignment.id}. It is not in the approval queue yet.`);
    }
  };

  const handleContinue = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const assignment = await saveAssignment(true);
    if (!assignment) return;

    setBusy(true);
    try {
      await requisitionsApi.submitProcurementMethod(assignment.id);
      window.dispatchEvent(
        new CustomEvent('greenhill:records-changed', {
          detail: { path: '/api/requisitions/' },
        }),
      );
      setStatus(
        `REQ-${assignment.id} was sent to the configured approval route. The single-source decision skips competitive tendering.`,
      );
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'The procurement decision could not be submitted.');
    } finally {
      setBusy(false);
    }
  };

  const handlePublishSolicitation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus('');
    const nextErrors: Record<string, string> = {};
    const id = requisitionId(requisition);
    const deadline = new Date(closingAt);
    if (!id) nextErrors.rfqRequisition = 'Enter a requisition reference such as REQ-2418.';
    if (!closingAt || Number.isNaN(deadline.getTime()) || deadline <= new Date()) {
      nextErrors.closingAt = 'Choose a future closing date and time.';
    }
    if (!selectedSuppliers.length) nextErrors.suppliers = 'Select at least one active supplier.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    if (suppliersError || suppliersLoading || rulesLoading || rulesError) {
      setStatus('Supplier and procurement rule data must be available before publishing.');
      return;
    }

    setBusy(true);
    try {
      const record = await requisitionsApi.getVisible(id!);
      if (record.status !== 'APPROVED') {
        setErrors({ rfqRequisition: 'Choose a requisition that has completed its initial approval.' });
        return;
      }
      const rule = matchingMethodRule(record, rules, ['rfq']);
      if (!rule) {
        setErrors({ rfqRequisition: 'No active RFQ rule matches this requisition amount.' });
        return;
      }
      const activeSupplierIds = new Set(suppliers.map((supplier) => supplier.id));
      const invitedSupplierIds = selectedSuppliers.filter((supplierId) => activeSupplierIds.has(supplierId));
      if (!invitedSupplierIds.length) {
        setErrors({ suppliers: 'Select at least one active supplier.' });
        return;
      }

      const result = await request<{ id: number; status: string }>(
        `/api/requisitions/${record.id}/rfqs/`,
        {
          method: 'POST',
          body: JSON.stringify({
            procurement_rule: rule.id,
            solicitation_type: publishedSolicitationType,
            closing_at: deadline.toISOString(),
            invited_supplier_ids: invitedSupplierIds,
          }),
        },
      );
      window.dispatchEvent(
        new CustomEvent('greenhill:records-changed', {
          detail: { path: '/api/requisitions/' },
        }),
      );
      setStatus(`${publishedSolicitationType} ${result.id} published to ${invitedSupplierIds.length} supplier(s).`);
      setSelectedSuppliers([]);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'The RFQ/RFP could not be published.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card detail-card">
      <div className="max-w-3xl">
        <h2>Sourcing route</h2>
        <p className="mt-1">Choose how this purchase will be sourced.</p>
        <div className="mt-6 max-w-xl">
          <label
            htmlFor="sourcing-route"
            className="mb-2 block text-xs font-semibold uppercase tracking-wide text-muted"
          >
            Select option
          </label>
          <select
            id="sourcing-route"
            className="w-full rounded-lg border border-line bg-panel px-3 py-3 text-sm text-content"
            value={sourcingRoute}
            onChange={(event) => setSourcingRoute(event.target.value)}
          >
            <option value="open_tender">Open tender</option>
            <option value="restricted_tender">Restricted tender</option>
            <option value="rfq_rfp">RFQ / RFP</option>
            <option value="rfp">RFP publishing</option>
            <option value="single_source">Single-source procurement</option>
          </select>
          {(sourcingRoute === 'rfq_rfp' || sourcingRoute === 'rfp') && (
            <>
              <div className="mt-4 rounded-lg border border-line bg-surface p-4 text-sm leading-6 text-content">
                Publish an electronic request to selected suppliers. They will submit their quotes
                or proposals through the supplier portal before the closing date.
              </div>
              {suppliersLoading && <p className="mt-3 text-xs text-muted" role="status">Loading active suppliers…</p>}
              {!suppliersLoading && suppliersError && (
                <p className="mt-3 text-xs text-red-600" role="alert">Active suppliers could not be loaded: {suppliersError}</p>
              )}
              {!rulesLoading && !rulesError && !rules.some((rule) => rule.procurement_method === 'rfq') && (
                <p className="mt-3 text-xs text-amber-700" role="alert">
                  No active RFQ procurement rule is configured. Ask an administrator to configure
                  the value band before publishing.
                </p>
              )}

              <form className="mt-6 space-y-5" noValidate onSubmit={handlePublishSolicitation}>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field id="rfq-requisition" label="Requisition" error={errors.rfqRequisition}>
                    <input
                      id="rfq-requisition"
                      className={inputClassName}
                      value={requisition}
                      onChange={(event) => setRequisition(event.target.value)}
                      placeholder="e.g. REQ-2418"
                      aria-invalid={Boolean(errors.rfqRequisition)}
                      aria-describedby={errors.rfqRequisition ? 'rfq-requisition-error' : undefined}
                    />
                  </Field>
                  {sourcingRoute === 'rfq_rfp' && (
                    <Field id="rfq-type" label="Solicitation type">
                      <select
                        id="rfq-type"
                        className={inputClassName}
                        value={solicitationType}
                        onChange={(event) => setSolicitationType(event.target.value as 'RFQ' | 'RFP')}
                      >
                        <option value="RFQ">Request for quotation (RFQ)</option>
                        <option value="RFP">Request for proposal (RFP)</option>
                      </select>
                    </Field>
                  )}
                  <Field id="rfq-closing-date" label="Closing date and time" error={errors.closingAt}>
                    <input
                      id="rfq-closing-date"
                      className={inputClassName}
                      type="datetime-local"
                      min={localDateTimeMin()}
                      value={closingAt}
                      onChange={(event) => setClosingAt(event.target.value)}
                      aria-invalid={Boolean(errors.closingAt)}
                      aria-describedby={errors.closingAt ? 'rfq-closing-date-error' : undefined}
                    />
                  </Field>
                </div>

                <Field id="rfq-suppliers" label="Invite suppliers" error={errors.suppliers}>
                  <div className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-line bg-panel p-2">
                    {suppliers.map((supplier) => (
                      <label
                        key={supplier.id}
                        className="flex cursor-pointer items-start gap-3 rounded-md px-2 py-2 text-sm hover:bg-surface"
                      >
                        <input
                          type="checkbox"
                          checked={selectedSuppliers.includes(supplier.id)}
                          onChange={(event) => {
                            setSelectedSuppliers((current) => event.target.checked
                              ? [...new Set([...current, supplier.id])]
                              : current.filter((id) => id !== supplier.id));
                          }}
                        />
                        <span className="min-w-0">
                          <span className="block font-semibold text-content">{supplier.name}</span>
                          <span className="block text-xs text-muted">{supplier.email}</span>
                        </span>
                      </label>
                    ))}
                    {!suppliersLoading && !suppliersError && suppliers.length === 0 && (
                      <p className="px-2 py-3 text-xs text-muted">No active suppliers are available to invite.</p>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    Selected: {selectedSuppliers.length} supplier(s). Invitations are sent when you publish.
                  </p>
                </Field>

                <div className="flex justify-end border-t border-line pt-4">
                  <button
                    type="submit"
                    className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={busy || suppliersLoading || Boolean(suppliersError) || rulesLoading || Boolean(rulesError) || !suppliers.length || !rules.some((rule) => rule.procurement_method === 'rfq')}
                  >
                    {busy ? 'Publishing…' : `Publish ${publishedSolicitationType}`}
                  </button>
                </div>
                {status && <p className="text-sm text-content" role="status" aria-live="polite">{status}</p>}
              </form>
            </>
          )}
          {sourcingRoute === 'single_source' && (
            <>
              <div
                className="mt-4 rounded-lg border border-line bg-surface p-4 text-sm leading-6 text-content"
                role="status"
              >
                Single-source selection requires a documented justification. This request proceeds
                without an open tender and goes to approval.
              </div>

              {rulesLoading && <p className="mt-3 text-xs text-muted" role="status">Loading procurement rules…</p>}
              {!rulesLoading && rulesError && (
                <p className="mt-3 text-xs text-red-600" role="alert">
                  Procurement rules could not be loaded: {rulesError}
                </p>
              )}
              {!rulesLoading && !rulesError && !rules.some((rule) => ['single_source', 'direct'].includes(rule.procurement_method)) && (
                <p className="mt-3 text-xs text-amber-700" role="alert">
                  No active single-source procurement rule is configured. Ask an administrator to
                  configure the value band before continuing.
                </p>
              )}

              <form className="mt-6 space-y-5" noValidate onSubmit={handleContinue}>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field id="single-source-requisition" label="Requisition" error={errors.requisition}>
                    <input
                      id="single-source-requisition"
                      className={inputClassName}
                      value={requisition}
                      onChange={(event) => setRequisition(event.target.value)}
                      placeholder="e.g. REQ-2418"
                      aria-invalid={Boolean(errors.requisition)}
                      aria-describedby={errors.requisition ? 'single-source-requisition-error' : undefined}
                    />
                  </Field>
                  <Field id="single-source-supplier" label="Proposed supplier" error={errors.supplier}>
                    <input
                      id="single-source-supplier"
                      className={inputClassName}
                      value={supplier}
                      onChange={(event) => setSupplier(event.target.value)}
                      placeholder="Supplier name"
                      aria-invalid={Boolean(errors.supplier)}
                      aria-describedby={errors.supplier ? 'single-source-supplier-error' : undefined}
                    />
                  </Field>
                  <Field id="single-source-amount" label="Estimated amount (UGX)" error={errors.amount}>
                    <input
                      id="single-source-amount"
                      className={inputClassName}
                      type="number"
                      min="1"
                      step="1"
                      value={amount}
                      onChange={(event) => setAmount(event.target.value)}
                      placeholder="0"
                      aria-invalid={Boolean(errors.amount)}
                      aria-describedby={errors.amount ? 'single-source-amount-error' : undefined}
                    />
                  </Field>
                  <Field id="single-source-reason" label="Reason category" error={errors.reason}>
                    <select
                      id="single-source-reason"
                      className={inputClassName}
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      aria-invalid={Boolean(errors.reason)}
                      aria-describedby={errors.reason ? 'single-source-reason-error' : undefined}
                    >
                      <option value="">Select a reason</option>
                      <option value="urgent_need">Urgent need</option>
                      <option value="only_suitable_supplier">Only suitable supplier</option>
                      <option value="compatibility">Compatibility with existing solution</option>
                      <option value="other">Other</option>
                    </select>
                  </Field>
                </div>

                <Field id="single-source-justification" label="Justification" error={errors.justification}>
                  <textarea
                    id="single-source-justification"
                    className={`${inputClassName} min-h-32 resize-y`}
                    value={justification}
                    onChange={(event) => setJustification(event.target.value)}
                    placeholder="Explain why a competitive process is not possible and how the price was checked."
                    aria-invalid={Boolean(errors.justification)}
                    aria-describedby="justification-hint single-source-justification-error"
                  />
                  <p id="justification-hint" className="mt-1 text-xs text-muted">
                    At least 50 characters. {justification.trim().length}/50
                  </p>
                </Field>

                <Field
                  id="single-source-document"
                  label="Supporting documents"
                  error={errors.document || documentError}
                >
                  <input
                    id="single-source-document"
                    className="block w-full rounded-lg border border-dashed border-line bg-surface px-3 py-3 text-sm text-content file:mr-3 file:rounded-md file:border-0 file:bg-panel file:px-3 file:py-2 file:text-sm file:font-semibold file:text-content"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                    onChange={(event) => handleDocumentChange(event.target.files?.[0])}
                    aria-invalid={Boolean(errors.document || documentError)}
                    aria-describedby="document-hint single-source-document-error"
                  />
                  <p id="document-hint" className="mt-1 text-xs text-muted">
                    Upload a quote, supplier letter, or approval. PDF, JPG, or PNG, up to 10 MB.
                  </p>
                  {document && (
                    <p className="mt-1 text-xs text-muted" aria-live="polite">
                      Selected: {document.name}
                    </p>
                  )}
                </Field>

                <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-4">
                  <button
                    type="button"
                    className="rounded-lg border border-line px-4 py-2 text-sm font-semibold text-content hover:bg-surface disabled:opacity-50"
                    disabled={busy || rulesLoading || Boolean(rulesError)}
                    onClick={() => void handleSaveDraft()}
                  >
                    Save draft
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={busy || rulesLoading || Boolean(rulesError) || !rules.some((rule) => ['single_source', 'direct'].includes(rule.procurement_method))}
                  >
                    {busy ? 'Submitting…' : 'Continue to approval'}
                  </button>
                </div>
                {status && (
                  <p className="text-sm text-content" role="status" aria-live="polite">
                    {status}
                  </p>
                )}
              </form>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

const inputClassName =
  'w-full rounded-lg border border-line bg-panel px-3 py-3 text-sm text-content placeholder:text-muted';

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  const errorId = `${id}-error`;
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold text-content">
        {label} <span aria-hidden="true" className="text-red-600">*</span>
      </label>
      {children}
      {error && (
        <p id={errorId} className="mt-1 text-xs text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
