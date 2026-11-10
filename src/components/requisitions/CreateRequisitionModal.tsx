import { useState, type ChangeEvent } from 'react';
import {
  LuArrowLeft,
  LuArrowRight,
  LuCalendarDays,
  LuCheck,
  LuCircleCheck,
  LuFileText,
  LuLayers3,
  LuMessageCircle,
  LuPlus,
  LuSave,
  LuSend,
  LuTriangleAlert,
  LuTrash2,
} from 'react-icons/lu';
import type { RequisitionPayload } from '../../types';
import { NonCatalogueRequestForm } from '../department-head/NonCatalogueRequestForm.tsx';
import { ClarificationPanel } from './ClarificationPanel.tsx';
import { FormField, SectionCard } from './formPrimitives.tsx';
import { ItemRow } from './ItemRow.tsx';
import { RequestKindSelector } from './RequestKindSelector.tsx';
import {
  PRIORITIES,
  formatUGX,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '../../config/requisitions/formConfig.ts';
import { useLookups } from '../../hooks/requisitions/useLookups.ts';
import { useRequisitionForm } from '../../hooks/requisitions/useRequisitionForm.ts';
import type { SavedRequisition } from '../../api/requisitions/RequisitionService.ts';
import { requestCode } from '../../utils/recordCodes.ts';

export type { RequisitionPayload } from '../../types';

interface CreateRequisitionFormProps {
  dark?: boolean;
  onCancel: () => void;
  draftId?: number;
  onDraftSaved?: (draftId: number, status: SavedRequisition['status']) => Promise<void> | void;
  /** Called after the requisition was saved and submitted. */
  onSubmitted?: (requestId?: number) => void;
  onRequestClarification?: (
    data: Pick<RequisitionPayload, 'title' | 'clarificationRecipient' | 'clarificationMessage'>,
  ) => void;
}

export function CreateRequisitionForm({
  dark = false,
  onCancel,
  draftId,
  onDraftSaved,
  onSubmitted,
  onRequestClarification,
}: CreateRequisitionFormProps) {
  const handleDraftSaved = async (
    savedDraftId: number,
    status: SavedRequisition['status'],
  ): Promise<void> => {
    try {
      // Notify the parent component that the draft was saved.
      await onDraftSaved?.(savedDraftId, status);

      onCancel();
    } catch (error) {
      // Keep the form open if the parent callback fails.
      console.error('Failed to finish saving the draft:', error);
      throw error;
    }
  };

  const {
    form,
    notice,
    draftLoadError,
    documentError,
    formLoading,
    isReturned,
    submitting,
    grandTotal,
    getFieldError,
    validateFields,
    getItemTotal,
    setField,
    chooseCategory,
    chooseKind,
    addItem,
    updateItem,
    removeItem,
    addDocuments,
    removeDocument,
    saveDraft,
    retryDraftLoad,
    submit,
    sendClarification,
    resetForm,
  } = useRequisitionForm({
    draftId,
    onSubmitted: (requestId) => setSubmittedRequestId(requestId ?? 0),
    onDraftSaved: handleDraftSaved,
    onRequestClarification,
  });

  const {
    campuses,
    departments,
    costCenters,
    categories,
    catalogue,
    error: lookupError,
    loading: lookupsLoading,
  } = useLookups(form.requestKind, form.campus, form.department, form.category);
  const [showClarification, setShowClarification] = useState(false);
  const [showOtherRequestForm, setShowOtherRequestForm] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [submittedRequestId, setSubmittedRequestId] = useState<number | null>(null);
  const categoryOptions = [...new Set([...categories.map(({ name }) => name), 'Other'])];

  const handleItemChange = (id: string, patch: Parameters<typeof updateItem>[1]) => {
    updateItem(id, patch);
    if (patch.isCustom === true) setShowOtherRequestForm(true);
  };

  const handleDocuments = (event: ChangeEvent<HTMLInputElement>) => {
    addDocuments(Array.from(event.currentTarget.files ?? []));
    event.currentTarget.value = '';
  };

  const kind = form.requestKind;
  const isEmergency = form.priority === 'emergency';
  const isNonCatalogue = form.category === 'Other' || form.items.some((item) => item.isCustom);

  const goNext = () => {
    const fields = currentStep === 1
      ? ['title', 'campus', 'department', 'costCentre', 'category', 'requestKind', 'justification', 'requiredDate', 'emergencyJustification']
      : currentStep === 2 ? ['items']
        : currentStep === 3 ? ['title', 'campus', 'department', 'costCentre', 'category', 'requestKind', 'justification', 'requiredDate', 'emergencyJustification', 'items']
          : [];
    if (fields.length && !validateFields(fields)) {
      if (currentStep === 3) setCurrentStep(validateFields(['items']) ? 1 : 2);
      return;
    }
    setCurrentStep((step) => Math.min(4, step + 1));
  };

  if (submittedRequestId !== null) {
    const requestReference = submittedRequestId ? requestCode(submittedRequestId) : 'Your requisition';
    return <section className="flex min-h-[min(78vh,920px)] w-full flex-col justify-center rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#353C55] dark:bg-[#171B2B] sm:p-8">
      <div className="mx-auto w-full max-w-4xl space-y-5 text-center">
        <div className="mx-auto grid size-16 place-items-center rounded-full bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300"><LuCheck size={34} strokeWidth={3} /></div>
        <div><h2 className="text-3xl font-bold text-slate-900 dark:text-white">Requisition Submitted!</h2><p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Your requisition has been sent for approval.</p></div>
        <div className="grid gap-3 rounded-xl border border-slate-200 p-4 text-left dark:border-[#353C55] sm:grid-cols-4">
          <div><small className="block text-slate-500">Reference</small><strong>{requestReference}</strong><span className="block text-xs">{form.title || 'Purchase request'}</span></div>
          <div><small className="block text-slate-500">Total Amount</small><strong>{formatUGX(grandTotal)}</strong></div>
          <div><small className="block text-slate-500">Budget Line</small><strong>{form.costCentre || form.category || 'To be assigned'}</strong></div>
          <div><small className="block text-slate-500">Status</small><strong className="text-amber-700 dark:text-amber-300">Pending Approval</strong></div>
        </div>
        <div className="rounded-xl border border-slate-200 p-5 text-left dark:border-[#353C55]"><h3 className="font-bold text-slate-900 dark:text-white">Approval Progress</h3><p className="mt-1 text-sm text-slate-500">Track the approval status of your requisition.</p><div className="mt-6 grid grid-cols-4 gap-2 text-center text-xs">{['Submitted', 'Budget Holder Review', 'Procurement Review', 'Final Approval'].map((label, index) => <div key={label} className="flex flex-col items-center gap-2"><span className={`grid size-7 place-items-center rounded-full border-2 ${index === 0 ? 'border-green-700 bg-green-700 text-white' : index === 1 ? 'border-indigo-700 bg-white text-indigo-700' : 'border-slate-300 bg-white text-slate-400'}`}>{index === 0 ? <LuCheck size={15} /> : index + 1}</span><strong>{label}</strong><small className="text-slate-500">{index === 0 ? 'Submitted' : 'Pending'}</small></div>)}</div></div>
        <div className="rounded-xl bg-indigo-50 p-4 text-left text-sm text-indigo-950 dark:bg-indigo-950/40 dark:text-indigo-100"><strong>What happens next?</strong><ul className="mt-2 list-disc pl-5"><li>Your requisition is waiting for Budget Holder review and approval.</li><li>You will be notified of updates or decisions.</li></ul></div>
        <div className="flex flex-wrap justify-center gap-3"><button type="button" onClick={() => onSubmitted?.(submittedRequestId || undefined)} className={primaryButtonClass}><LuCircleCheck size={16} /> View Requisition</button><button type="button" onClick={() => { resetForm(); setSubmittedRequestId(null); setCurrentStep(1); }} className={secondaryButtonClass}><LuPlus size={16} /> Create Another Requisition</button><button type="button" onClick={onCancel} className={secondaryButtonClass}><LuArrowLeft size={16} /> Back to Requests</button></div>
      </div>
    </section>;
  }

  return (
    <div className={dark ? 'dark' : ''}>
      <section
        aria-labelledby="create-requisition-title"
        className="flex h-[min(78vh,920px)] min-h-[420px] w-full flex-col rounded-2xl border border-slate-200 bg-slate-50 shadow-sm dark:border-[#353C55] dark:bg-[#171B2B]"
      >
        <header className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-5 py-4 dark:border-[#353C55] dark:bg-[#20263A] sm:px-7">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
              <LuFileText size={23} />
            </div>
            <div>
              <h2
                id="create-requisition-title"
                className="text-lg font-bold text-slate-900 dark:text-white sm:text-xl"
              >
                Create Purchase Request
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
                Raise a request for goods or services.
              </p>
            </div>
          </div>
        </header>

        <form
          onSubmit={submit}
          noValidate
          aria-busy={formLoading || submitting}
          className="flex min-h-0 flex-1 flex-col text-sm"
        >
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain p-4 touch-pan-y sm:p-6">
            {formLoading && (
              <p
                role="status"
                className="rounded-lg bg-indigo-50 px-4 py-3 text-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-200"
              >
                Loading saved draft…
              </p>
            )}
            {draftLoadError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
              >
                <p>{draftLoadError}</p>
                <button
                  type="button"
                  onClick={retryDraftLoad}
                  className={`${secondaryButtonClass} mt-2`}
                >
                  Retry loading draft
                </button>
              </div>
            )}
            <div className="mb-5 grid grid-cols-2 gap-2 md:grid-cols-4" aria-label="Requisition steps">
              {['Request Details', 'Items', 'Budget', 'Review & Submit'].map((label, index) => {
                const step = index + 1;
                const complete = step < currentStep;
                return <div key={label} className={`flex min-w-0 items-center gap-2 rounded-xl px-3 py-2 ${step === currentStep ? 'bg-indigo-50 text-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-100' : 'text-slate-500 dark:text-slate-400'}`}>
                  <span className={`grid size-7 shrink-0 place-items-center rounded-full border text-xs font-bold ${complete ? 'border-green-700 bg-green-700 text-white' : step === currentStep ? 'border-indigo-700 bg-indigo-700 text-white' : 'border-slate-300 dark:border-slate-600'}`}>{complete ? <LuCheck size={15} /> : step}</span>
                  <span className="min-w-0"><strong className="block truncate text-xs">{label}</strong><small className="block text-[10px]">{complete ? 'Completed' : step === currentStep ? 'In progress' : step === 4 ? 'Confirm and send' : 'Continue'}</small></span>
                </div>;
              })}
            </div>
            <fieldset
              disabled={formLoading || Boolean(draftLoadError)}
              className="flex flex-col gap-4 border-0 p-0"
            >
              {currentStep === 1 && <div className="flex items-start gap-2 rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
                <LuFileText className="mt-0.5 shrink-0" size={17} />
                <p>
                  Complete the request details below. Your request will follow the approval workflow
                  configured for your role and campus.
                </p>
              </div>}

              {currentStep === 1 && <>
              <SectionCard
                step={1}
                title="Basic Information"
                description="Tell us about your request."
              >
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <FormField
                    id="title"
                    label="Requisition title"
                    error={getFieldError('title')}
                    className="md:col-span-3"
                  >
                    {(control) => (
                      <input
                        {...control}
                        value={form.title}
                        onChange={(e) => setField('title', e.target.value)}
                        placeholder="e.g. ICT equipment for the new term"
                        maxLength={150}
                      />
                    )}
                  </FormField>

                  <FormField id="campus" label="Campus" error={getFieldError('campus')}>
                    {(control) => (
                      <select
                        {...control}
                        value={form.campus}
                        disabled={lookupsLoading}
                        onChange={(e) => {
                          setField('campus', e.target.value);
                          setField('department', '');
                          setField('costCentre', '');
                        }}
                      >
                        <option value="">
                          {lookupsLoading ? 'Loading campuses…' : 'Select campus'}
                        </option>
                        {campuses.map((campus) => (
                          <option key={campus.id} value={campus.name}>
                            {campus.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </FormField>

                  <FormField id="department" label="Department" error={getFieldError('department')}>
                    {(control) => (
                      <select
                        {...control}
                        value={form.department}
                        disabled={lookupsLoading}
                        onChange={(e) => {
                          setField('department', e.target.value);
                          setField('costCentre', '');
                        }}
                      >
                        <option value="">Select department</option>
                        {departments.map((department) => (
                          <option key={department.id} value={department.id}>
                            {department.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </FormField>

                  <FormField
                    id="cost-centre"
                    label="Cost centre"
                    error={getFieldError('costCentre')}
                  >
                    {(control) => (
                      <select
                        {...control}
                        value={form.costCentre}
                        disabled={lookupsLoading}
                        onChange={(e) => setField('costCentre', e.target.value)}
                      >
                        <option value="">Select cost centre</option>
                        {costCenters.map((costCenter) => (
                          <option
                            key={costCenter.id}
                            value={costCenter.code ?? String(costCenter.id)}
                          >
                            {costCenter.name} ({costCenter.code})
                          </option>
                        ))}
                      </select>
                    )}
                  </FormField>

                  <FormField id="category" label="Category" error={getFieldError('category')}>
                    {(control) => (
                      <select
                        {...control}
                        value={form.category}
                        onChange={(e) => chooseCategory(e.target.value)}
                      >
                        <option value="">Select category</option>
                        {categoryOptions.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>
                    )}
                  </FormField>

                  <FormField id="priority" label="Priority">
                    {(control) => (
                      <select
                        {...control}
                        value={isEmergency ? 'normal' : form.priority}
                        onChange={(e) =>
                          setField('priority', e.target.value as RequisitionPayload['priority'])
                        }
                      >
                        {PRIORITIES.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    )}
                  </FormField>

                  <div className="flex flex-col justify-end">
                    <label
                      htmlFor="emergency-request"
                      className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200"
                    >
                      <input
                        id="emergency-request"
                        type="checkbox"
                        checked={isEmergency}
                        aria-describedby="emergency-request-help"
                        className="size-4 accent-amber-600"
                        onChange={(event) => {
                          setField('priority', event.target.checked ? 'emergency' : 'normal');
                          if (!event.target.checked) setField('requiredDate', '');
                        }}
                      />
                      <LuTriangleAlert size={16} aria-hidden="true" />
                      Emergency Request
                    </label>
                    <p
                      id="emergency-request-help"
                      className="mt-1 text-xs text-slate-500 dark:text-slate-400"
                    >
                      Requires a justification and uses the expedited approval route.
                    </p>
                  </div>

                  {isEmergency && (
                    <FormField
                      id="emergency-justification"
                      label="Emergency justification *"
                      error={getFieldError('emergencyJustification')}
                      className="md:col-span-2"
                    >
                      {(control) => (
                        <>
                          <textarea
                            {...control}
                            className={`${control.className} resize-y`}
                            rows={2}
                            maxLength={1000}
                            minLength={20}
                            required
                            value={form.emergencyJustification}
                            onChange={(e) => setField('emergencyJustification', e.target.value)}
                            placeholder="Explain why this cannot wait for the normal approval path"
                          />
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            Enter at least 20 characters.{' '}
                            {form.emergencyJustification.trim().length}/20 minimum.
                          </p>
                        </>
                      )}
                    </FormField>
                  )}
                </div>

                <RequestKindSelector
                  value={kind}
                  error={getFieldError('requestKind')}
                  onChange={chooseKind}
                />
              </SectionCard>
              </>}

              {currentStep === 2 && <>
              <SectionCard
                step={2}
                title={kind === 'services' ? 'Services' : 'Items'}
                description={
                  kind
                    ? `Add each ${kind === 'goods' ? 'item' : 'service'} separately.`
                    : 'Select Goods or Services to enter the relevant item details.'
                }
                action={
                  <button type="button" onClick={addItem} className={primaryButtonClass}>
                    <LuPlus size={17} />
                    Add {kind === 'services' ? 'service' : 'item'}
                  </button>
                }
              >
                {getFieldError('items') && (
                  <p role="alert" className="mb-3 text-xs text-rose-600 dark:text-rose-400">
                    {getFieldError('items')}
                  </p>
                )}
                {!kind && (
                  <p className="rounded-lg border border-dashed border-slate-300 px-4 py-5 text-center text-sm text-slate-500 dark:border-[#454D68] dark:text-slate-400">
                    Choose Goods or Services above to add the appropriate details.
                  </p>
                )}

                {kind && (
                  <div className="space-y-4">
                    {form.items.map((item, index) => (
                      <ItemRow
                        key={item.id}
                        item={item}
                        index={index}
                        kind={kind}
                        catalogue={catalogue}
                        lineTotal={getItemTotal(item)}
                        canRemove={form.items.length > 1}
                        getError={getFieldError}
                        onChange={handleItemChange}
                        onRemove={removeItem}
                      />
                    ))}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-100 p-4 dark:bg-[#282E43]">
                  <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                    Estimated total
                  </span>
                  <span className="text-xl font-bold text-indigo-700 dark:text-indigo-300">
                    {formatUGX(grandTotal)}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  Estimates are calculated from the entered quantities or durations and rates. Final
                  budget validation is performed by the backend.
                </p>
              </SectionCard>
              </>}

              {currentStep === 3 && <SectionCard step={3} title="Budget" description="Review the budget source and estimated amount for this requisition.">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg bg-slate-100 p-4 dark:bg-[#282E43]"><small className="block text-slate-500 dark:text-slate-400">Budget category</small><strong>{form.category || 'Not selected'}</strong></div>
                  <div className="rounded-lg bg-slate-100 p-4 dark:bg-[#282E43]"><small className="block text-slate-500 dark:text-slate-400">Budget line / cost centre</small><strong>{form.costCentre || 'Not selected'}</strong></div>
                  <div className="rounded-lg bg-green-50 p-4 dark:bg-green-950/30 sm:col-span-2"><small className="block text-slate-500 dark:text-slate-400">Estimated total</small><strong className="text-xl text-green-800 dark:text-green-300">{formatUGX(grandTotal)}</strong></div>
                </div>
                <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">Budget availability and final allocation are confirmed during the approval workflow.</p>
              </SectionCard>}

              {currentStep === 4 && <SectionCard step={4} title="Review Requisition" description="Please confirm the details below before submitting.">
                <div className="grid gap-3 rounded-xl bg-indigo-50 p-4 text-sm dark:bg-indigo-950/30 sm:grid-cols-4">
                  <div><small className="block text-slate-500">Requisition Title</small><strong>{form.title || '—'}</strong></div>
                  <div><small className="block text-slate-500">Department</small><strong>{departments.find((item) => String(item.id) === form.department)?.name || form.department || '—'}</strong></div>
                  <div><small className="block text-slate-500">Requester</small><strong>Signed-in user</strong></div>
                  <div><small className="block text-slate-500">Request type</small><strong>{kind === 'services' ? 'Services' : 'Goods'}</strong></div>
                </div>
                <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 dark:border-[#353C55]"><table className="w-full min-w-[560px] text-left text-sm"><thead className="bg-slate-100 dark:bg-[#282E43]"><tr>{['Item / Description', 'Quantity', 'Unit Cost (UGX)', 'Total (UGX)'].map((heading) => <th key={heading} className="px-3 py-2">{heading}</th>)}</tr></thead><tbody>{form.items.map((item) => <tr key={item.id} className="border-t border-slate-200 dark:border-[#353C55]"><td className="px-3 py-2">{item.name || 'Unnamed item'}{item.specification && <small className="block text-slate-500">{item.specification}</small>}</td><td className="px-3 py-2">{kind === 'services' ? `${item.duration} ${item.unit}` : item.quantity}</td><td className="px-3 py-2">{formatUGX(item.unitPrice)}</td><td className="px-3 py-2 font-semibold">{formatUGX(getItemTotal(item))}</td></tr>)}</tbody></table></div>
                <div className="mt-4 flex justify-end gap-3 rounded-lg bg-green-50 p-4 dark:bg-green-950/30"><strong>Estimated Total</strong><strong className="text-green-800 dark:text-green-300">{formatUGX(grandTotal)}</strong></div>
                <div className="mt-4 rounded-xl bg-green-50 p-4 dark:bg-green-950/30"><h3 className="font-bold">Budget Details</h3><div className="mt-2 grid gap-3 sm:grid-cols-3"><div><small className="block text-slate-500">Budget Category</small><strong>{form.category || '—'}</strong></div><div><small className="block text-slate-500">Budget Line / Allocation</small><strong>{form.costCentre || '—'}</strong></div><div><small className="block text-slate-500">Estimated request</small><strong>{formatUGX(grandTotal)}</strong></div></div></div>
              </SectionCard>}

              {currentStep === 1 && <>
              <SectionCard
                step={3}
                title="Justification"
                description="Explain why this request is needed."
              >
                <FormField
                  id="justification"
                  label="Business need *"
                  error={getFieldError('justification')}
                >
                  {(control) => (
                    <textarea
                      {...control}
                      className={`${control.className} resize-y`}
                      rows={3}
                      maxLength={2000}
                      value={form.justification}
                      onChange={(e) => setField('justification', e.target.value)}
                      placeholder="Explain the purpose and expected benefit of this request..."
                    />
                  )}
                </FormField>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Unsure about the correct product specification? Ask for help below.
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowClarification((open) => !open)}
                    className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 px-3 py-2 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-50 dark:border-indigo-900 dark:text-indigo-300 dark:hover:bg-indigo-950/40"
                  >
                    <LuMessageCircle size={16} />
                    {showClarification ? 'Hide clarification' : 'Request clarification'}
                  </button>
                </div>

                {showClarification && (
                  <ClarificationPanel
                    recipient={form.clarificationRecipient}
                    message={form.clarificationMessage}
                    // sending={clarificationSending}
                    onRecipientChange={(value) => setField('clarificationRecipient', value)}
                    onMessageChange={(value) => setField('clarificationMessage', value)}
                    onSend={sendClarification}
                  />
                )}
              </SectionCard>

              <SectionCard
                step={4}
                title="Additional Details"
                description="Add special instructions."
              >
                <div className="space-y-4">
                  {isEmergency && (
                    <FormField
                      id="required-date"
                      label="Required delivery / service date *"
                      error={getFieldError('requiredDate')}
                    >
                      {(control) => (
                        <span className="relative block">
                          <LuCalendarDays
                            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                            size={17}
                          />
                          <input
                            {...control}
                            className={`${control.className} pl-10`}
                            type="date"
                            required
                            value={form.requiredDate}
                            onChange={(e) => setField('requiredDate', e.target.value)}
                          />
                        </span>
                      )}
                    </FormField>
                  )}

                  <FormField
                    id="documents"
                    label="Supporting documents (optional, max 10 MB per file)"
                    error={documentError || getFieldError('supportingDocuments')}
                  >
                    {(control) => (
                      <input
                        {...control}
                        className={`${inputClass} !h-auto !min-h-12 !py-2 leading-normal file:my-0 file:mr-3 file:rounded-md file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:leading-normal file:text-indigo-700 dark:file:bg-indigo-950 dark:file:text-indigo-200`}
                        type="file"
                        multiple
                        onChange={handleDocuments}
                      />
                    )}
                  </FormField>

                  {form.supportingDocuments.length > 0 && (
                    <ul className="space-y-1">
                      {form.supportingDocuments.map((file, index) => (
                        <li
                          key={`${file.name}-${file.lastModified}-${index}`}
                          className="flex items-center justify-between gap-3 rounded-md bg-slate-100 px-3 py-2 text-xs text-slate-700 dark:bg-[#282E43] dark:text-slate-200"
                        >
                          <span className="truncate">{file.name}</span>
                          <button
                            type="button"
                            onClick={() => removeDocument(index)}
                            aria-label={`Remove ${file.name}`}
                            className="shrink-0 rounded p-1 text-rose-600 hover:bg-rose-100 dark:text-rose-400 dark:hover:bg-rose-950/40"
                          >
                            <LuTrash2 size={15} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  <FormField
                    id="comments"
                    label="Comments (optional)"
                    error={getFieldError('comments')}
                  >
                    {(control) => (
                      <>
                        <textarea
                          {...control}
                          className={`${control.className} resize-y`}
                          rows={3}
                          maxLength={1000}
                          value={form.comments}
                          onChange={(e) => setField('comments', e.target.value)}
                          placeholder="Additional notes, preferred delivery location, or special instructions..."
                        />
                        <span className="mt-1 block text-right text-xs text-slate-400">
                          {form.comments.length}/1000
                        </span>
                      </>
                    )}
                  </FormField>
                </div>
              </SectionCard>
              </>}

              {(lookupError || notice) && (
                <p
                  role="status"
                  className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-800 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200"
                >
                  {lookupError || notice}
                </p>
              )}
            </fieldset>
          </div>

          <footer className="!mt-0 !flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-4 !opacity-100 dark:border-[#353C55] dark:bg-[#20263A] sm:px-6">
            {getFieldError('form') && (
              <p
                role="alert"
                className="mr-auto basis-full text-xs text-rose-600 dark:text-rose-400"
              >
                {getFieldError('form')}
              </p>
            )}
            <button type="button" onClick={() => currentStep === 1 ? onCancel() : setCurrentStep((step) => Math.max(1, step - 1))} className={secondaryButtonClass}>
              <LuArrowLeft size={16} /> {currentStep === 1 ? 'Cancel' : 'Back'}
            </button>
            {currentStep < 4 ? <button type="button" onClick={goNext} disabled={submitting || formLoading || Boolean(draftLoadError)} className={primaryButtonClass}>
              {currentStep === 2 ? <LuLayers3 size={16} /> : null} Next: {currentStep === 1 ? 'Items' : currentStep === 2 ? 'Budget' : 'Review'} <LuArrowRight size={16} />
            </button> : <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={saveDraft} disabled={submitting || formLoading || Boolean(draftLoadError)} className={secondaryButtonClass}><LuSave size={17} />{submitting ? 'Saving…' : isReturned ? 'Save changes' : 'Save as Draft'}</button>
              <button type="submit" disabled={submitting || formLoading || Boolean(draftLoadError)} className={primaryButtonClass}><LuSend size={16} />{submitting ? 'Submitting…' : isNonCatalogue ? 'Submit to Finance' : 'Submit Requisition'}</button>
            </div>}
          </footer>
        </form>
      </section>
      {showOtherRequestForm && (
        <NonCatalogueRequestForm
          open
          dark={dark}
          onClose={() => setShowOtherRequestForm(false)}
          onSubmitted={onSubmitted}
          userName="Angella Tendo"
          userRole="Department Head"
          requestItems={form.items.map((item) => ({
            source: item.isCustom ? 'Other (not in catalogue)' : 'Catalogue',
            description: item.name,
            customDetails: item.specification,
            quantity: item.quantity,
            unitCost: item.unitPrice,
            catalogueItemId: item.catalogueItemId,
            itemType: kind === 'services' ? 'Services' : 'Goods',
          }))}
          initialValues={{
            title: form.title,
            campus: form.campus,
            department: form.department,
            costCentre: form.costCentre,
            category: 'Other',
            priority: form.priority === 'emergency' ? 'Emergency' : 'Normal',
            itemType: form.requestKind === 'services' ? 'Services' : 'Goods',
            itemName: form.items.find((item) => item.isCustom)?.name ?? '',
            details: form.items.find((item) => item.isCustom)?.specification ?? '',
            quantity: String(form.items.find((item) => item.isCustom)?.quantity ?? 1),
            unit: form.items.find((item) => item.isCustom)?.unit ?? '',
            unitCost: String(form.items.find((item) => item.isCustom)?.unitPrice ?? ''),
            businessNeed: form.justification,
            requiredBy: form.requiredDate,
          }}
        />
      )}
    </div>
  );
}
