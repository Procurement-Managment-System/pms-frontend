import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useCatalogueCart } from '../procurement/CatalogueCart.tsx';
import { cartToRequisition, consumeCartSelection } from '../../utils/catalogueCart.ts';
import {
  LuArrowLeft,
  LuCalendarDays,
  LuCheck,
  LuCircleCheck,
  LuMessageCircle,
  LuPlus,
  LuSave,
  LuTriangleAlert,
  LuTrash2,
  LuZap,
} from 'react-icons/lu';
import type { RequisitionPayload } from '../../types';
import { NonCatalogueRequestForm } from '../department-head/NonCatalogueRequestForm.tsx';
import { ClarificationPanel } from './ClarificationPanel.tsx';
import { FormField, SectionCard } from './formPrimitives.tsx';
import { ItemRow } from './ItemRow.tsx';
import { CatalogueItemPicker } from './CatalogueItemPicker.tsx';
import { RequestKindSelector } from './RequestKindSelector.tsx';
import {
  PRIORITIES,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '../../config/requisitions/formConfig.ts';
import { useLookups } from '../../hooks/requisitions/useLookups.ts';
import { useRequisitionForm } from '../../hooks/requisitions/useRequisitionForm.ts';
import { requestCode } from '../../utils/recordCodes.ts';
import type { SavedRequisition } from '../../api/requisitions/RequisitionService.ts';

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
  const cart = useCatalogueCart();
  const [cartSelection, setCartSelection] = useState(() => draftId ? [] : cart.basket);
  const checkoutVersion = useRef(cart.checkoutVersion);
  const finishCartSelection = () => {
    if (!cartSelection.length) return;
    cart.setBasket((current) => consumeCartSelection(current, cartSelection));
    setCartSelection([]);
  };
  const handleDraftSaved = async (
    savedDraftId: number,
    status: SavedRequisition['status'],
  ): Promise<void> => {
    try {
      // Notify the parent component that the draft was saved.
      await onDraftSaved?.(savedDraftId, status);
      finishCartSelection();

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
    savedDocuments,
    formLoading,
    isReturned,
    submitting,
    getFieldError,
    setField,
    chooseCategory,
    chooseKind,
    addItem,
    updateItem,
    removeItem,
    addDocuments,
    removeDocument,
    saveDraft,
    validateStep,
    retryDraftLoad,
    submit,
    sendClarification,
    resetForm,
  } = useRequisitionForm({
    initialForm: cartSelection.length ? cartToRequisition(cartSelection) : undefined,
    draftId,
    onSubmitted: (requestId) => { finishCartSelection(); setSubmittedRequestId(requestId ?? 0); },
    onDraftSaved: handleDraftSaved,
    onRequestClarification,
  });
  useEffect(() => {
    if (checkoutVersion.current === cart.checkoutVersion) return;
    checkoutVersion.current = cart.checkoutVersion;
    if (draftId || !cart.basket.length) return;
    const selected = cartToRequisition(cart.basket);
    setCartSelection(cart.basket);
    setField('items', selected.items);
    setField('category', selected.category);
    setField('requestKind', selected.requestKind);
  }, [cart.checkoutVersion, cart.basket, draftId, setField]);

  const {
    campuses,
    departments,
    categories,
    catalogue,
    error: lookupError,
    loading: lookupsLoading,
  } = useLookups(form.requestKind, form.campus, form.department, form.category);
  const [showClarification, setShowClarification] = useState(false);
  const [showCataloguePicker, setShowCataloguePicker] = useState(false);
  const addItemButton = useRef<HTMLButtonElement>(null);
  const closeCataloguePicker = () => {
    setShowCataloguePicker(false);
    addItemButton.current?.focus();
  };
  const [showOtherRequestForm, setShowOtherRequestForm] = useState(false);
  const [submittedRequestId, setSubmittedRequestId] = useState<number | null>(null);
  const [step, setStep] = useState(1);
  const [furthestStep, setFurthestStep] = useState(1);
  const stepPanel = useRef<HTMLDivElement>(null);
  const steps = [
    'Basic information',
    'Items & services',
    'Justification',
    'Additional details',
    'Review & Submit',
  ];
  const goToStep = (next: number) => {
    setStep(next);
    setFurthestStep((current) => Math.max(current, next));
    requestAnimationFrame(() => stepPanel.current?.focus());
  };
  const handleStepSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (step < steps.length) {
      for (let candidate = 1; candidate <= step; candidate++) {
        if (!validateStep(candidate)) {
          goToStep(candidate);
          return;
        }
      }
      goToStep(step + 1);
      return;
    }
    for (let candidate = 1; candidate < steps.length; candidate++) {
      if (!validateStep(candidate)) {
        goToStep(candidate);
        return;
      }
    }
    void submit(event);
  };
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

  if (submittedRequestId !== null) {
    const requestReference = submittedRequestId
      ? requestCode(submittedRequestId)
      : 'Your requisition';
    return (
      <section className="flex min-h-[min(78vh,920px)] w-full flex-col justify-center rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#353C55] dark:bg-[#171B2B] sm:p-8">
        <div className="mx-auto w-full max-w-4xl space-y-5 text-center">
          <div className="mx-auto grid size-16 place-items-center rounded-full bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300">
            <LuCheck size={34} strokeWidth={3} />
          </div>
          <div>
            <h2 className="text-3xl font-bold text-slate-900 dark:text-white">
              Requisition Submitted!
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Your requisition has been sent for approval.
            </p>
          </div>
          <div className="grid gap-3 rounded-xl border border-slate-200 p-4 text-left dark:border-[#353C55] sm:grid-cols-4">
            <div>
              <small className="block text-slate-500">Reference</small>
              <strong>{requestReference}</strong>
              <span className="block text-xs">{form.title || 'Purchase request'}</span>
            </div>
            <div>
              <small className="block text-slate-500">Items</small>
              <strong>{form.items.length}</strong>
            </div>
            <div>
              <small className="block text-slate-500">Category</small>
              <strong>{form.category || 'Not selected'}</strong>
            </div>
            <div>
              <small className="block text-slate-500">Status</small>
              <strong className="text-amber-700 dark:text-amber-300">Pending Approval</strong>
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 p-5 text-left dark:border-[#353C55]">
            <h3 className="font-bold text-slate-900 dark:text-white">Approval Progress</h3>
            <p className="mt-1 text-sm text-slate-500">
              Track the approval status of your requisition.
            </p>
            <p className="mt-4 text-sm text-slate-500">
              Open the requisition to see its configured approval route and latest progress.
            </p>
          </div>
          <div className="rounded-xl bg-indigo-50 p-4 text-left text-sm text-indigo-950 dark:bg-indigo-950/40 dark:text-indigo-100">
            <strong>What happens next?</strong>
            <ul className="mt-2 list-disc pl-5">
              <li>Your requisition will follow its configured approval workflow.</li>
              <li>You will be notified of updates or decisions.</li>
            </ul>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => onSubmitted?.(submittedRequestId || undefined)}
              className={primaryButtonClass}
            >
              <LuCircleCheck size={16} /> View Requisition
            </button>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setSubmittedRequestId(null);
                setStep(1);
                setFurthestStep(1);
              }}
              className={secondaryButtonClass}
            >
              <LuPlus size={16} /> Create Another Requisition
            </button>
            <button type="button" onClick={onCancel} className={secondaryButtonClass}>
              <LuArrowLeft size={16} /> Back to Requests
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className={`flex min-h-0 min-w-0 flex-1 flex-col ${dark ? 'dark' : ''}`}>
      <section aria-label="Create purchase request" className="flex min-h-0 min-w-0 w-full flex-1 flex-col">
        <form
          onSubmit={handleStepSubmit}
          noValidate
          aria-busy={formLoading || submitting}
          className="flex min-h-0 flex-1 flex-col overflow-hidden text-sm"
        >
          <nav aria-label="Request steps" className="shrink-0 border-b-4 border-accent pt-0 pb-3">
            <ol className="grid grid-cols-5">
              {steps.map((label, index) => (
                <li key={label} className="relative min-w-0">
                  {index < steps.length - 1 && (
                    <span
                      aria-hidden="true"
                      className={`absolute left-1/2 top-[18px] h-px w-full ${index + 1 < step ? 'bg-accent' : 'bg-line'}`}
                    />
                  )}
                  <button
                    type="button"
                    aria-current={step === index + 1 ? 'step' : undefined}
                    disabled={index + 1 > furthestStep || submitting || formLoading}
                    onClick={() => {
                      if (index + 1 > step) {
                        for (let candidate = 1; candidate <= index; candidate++) {
                          if (!validateStep(candidate)) {
                            goToStep(candidate);
                            return;
                          }
                        }
                      }
                      goToStep(index + 1);
                    }}
                    className="relative flex w-full flex-col items-center gap-2 bg-transparent px-1 text-center disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${index + 1 < step ? 'bg-accent text-white' : index + 1 === step ? 'bg-accent text-white ring-4 ring-accent/20' : 'bg-table text-muted'}`}
                    >
                      {index + 1 < step ? (
                        <LuCheck size={19} aria-hidden="true" />
                      ) : index + 1 === steps.length ? (
                        <LuCircleCheck size={19} aria-hidden="true" />
                      ) : (
                        index + 1
                      )}
                    </span>
                    <span
                      className={`max-w-full whitespace-normal break-words text-xs font-semibold sm:text-sm ${index + 1 < step ? 'text-accent' : index + 1 === step ? 'text-content' : 'text-muted'}`}
                    >
                      {label}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </nav>
          <div
            ref={stepPanel}
            tabIndex={-1}
            aria-label={`Step ${step} of ${steps.length}: ${steps[step - 1]}`}
            className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain py-4 outline-none"
          >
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
            <fieldset
              disabled={formLoading || Boolean(draftLoadError)}
              className="flex flex-col gap-4 border-0 p-0"
            >
              {step === 1 && (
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

                    <FormField
                      id="department"
                      label="Department"
                      error={getFieldError('department')}
                    >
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
              )}

              {step === 2 && (
                <SectionCard
                  step={2}
                  title={kind === 'services' ? 'Services' : 'Items'}
                  description={
                    kind
                      ? `Add each ${kind === 'goods' ? 'item' : 'service'} separately.`
                      : 'Select Goods or Services to enter the relevant item details.'
                  }
                  action={
                    <button ref={addItemButton} type="button" onClick={() => setShowCataloguePicker((open) => !open)} aria-expanded={showCataloguePicker} aria-controls="requisition-catalogue-picker" className={primaryButtonClass}>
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

                  {kind && showCataloguePicker && (
                    <CatalogueItemPicker
                      items={catalogue}
                      selectedIds={new Set(form.items.flatMap((item) => item.catalogueItemId === null ? [] : [item.catalogueItemId]))}
                      loading={lookupsLoading}
                      error={lookupError}
                      onClose={closeCataloguePicker}
                      onSelect={(item) => {
                        addItem({ catalogueItemId: item.id, name: item.name, isCustom: false });
                        closeCataloguePicker();
                        requestAnimationFrame(() => stepPanel.current?.querySelector<HTMLTextAreaElement>(`[data-catalogue-item="${item.id}"] textarea`)?.focus());
                      }}
                      onCustom={() => {
                        addItem({ catalogueItemId: null, name: '', isCustom: true });
                        closeCataloguePicker();
                        setShowOtherRequestForm(true);
                      }}
                    />
                  )}

                  {kind && (
                    <div className="space-y-4">
                      {form.items.map((item, index) => (
                        <ItemRow
                          key={item.id}
                          item={item}
                          index={index}
                          kind={kind}
                          catalogue={[...catalogue, ...form.items.filter((entry) => entry.catalogueItemId !== null && !catalogue.some((option) => option.id === entry.catalogueItemId)).map((entry) => ({id: entry.catalogueItemId!, name: entry.name}))]}
                          canRemove={form.items.length > 1}
                          getError={getFieldError}
                          onChange={handleItemChange}
                          onRemove={removeItem}
                        />
                      ))}
                    </div>
                  )}


                </SectionCard>
              )}

              {step === 3 && (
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
              )}

              {step === 4 && (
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
              )}

              {step === 5 && (
                <SectionCard
                  step={5}
                  title="Review & Submit"
                  description="Check the complete request before sending it for approval."
                >
                  <div className="grid min-w-0 gap-5">
                    <section className="rounded-xl border border-line p-4">
                      <div className="mb-4 flex items-center justify-between gap-3">
                        <h4 className="font-semibold">Basic information</h4>
                        <button
                          type="button"
                          className={secondaryButtonClass}
                          onClick={() => goToStep(1)}
                        >
                          Edit basic information
                        </button>
                      </div>
                      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {[
                          ['Request title', form.title],
                          [
                            'School',
                            campuses.find(
                              (item) =>
                                String(item.id) === form.campus || item.name === form.campus,
                            )?.name || form.campus,
                          ],
                          [
                            'Department',
                            departments.find((item) => String(item.id) === form.department)?.name ||
                              form.department,
                          ],
                          ['Category', form.category],
                          [
                            'Priority',
                            PRIORITIES.find((item) => item.value === form.priority)?.label ||
                              form.priority,
                          ],
                          ['Request type', kind === 'services' ? 'Services' : 'Goods'],
                          ...(isEmergency
                            ? [['Emergency justification', form.emergencyJustification]]
                            : []),
                        ].map(([label, value]) => (
                          <div key={label} className="min-w-0">
                            <dt className="text-sm text-muted">{label}</dt>
                            <dd className="mt-1 whitespace-pre-wrap break-words font-medium">
                              {value || 'Not provided'}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </section>
                    <section className="min-w-0 rounded-xl border border-line p-4">
                      <div className="mb-4 flex items-center justify-between gap-3">
                        <h4 className="font-semibold">
                          {kind === 'services' ? 'Services' : 'Items'}
                        </h4>
                        <button
                          type="button"
                          className={secondaryButtonClass}
                          onClick={() => goToStep(2)}
                        >
                          Edit items & services
                        </button>
                      </div>
                      <ul className="grid gap-3">
                        {form.items.map((item, index) => (
                          <li key={item.id} className="min-w-0 rounded-lg bg-table p-3">
                            <strong className="break-words">
                              {index + 1}. {item.name}
                            </strong>
                            <p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted">
                              {item.specification || 'No additional specifications'}
                            </p>
                            <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                              {[
                                [
                                  kind === 'services' ? 'Duration' : 'Quantity',
                                  `${kind === 'services' ? item.duration : item.quantity} ${item.unit}`,
                                ],
                                ['Source', item.isCustom ? 'Not in catalogue' : 'Catalogue'],
                              ].map(([label, value]) => (
                                <div key={label}>
                                  <dt className="text-xs text-muted">{label}</dt>
                                  <dd className="break-words font-medium">{value}</dd>
                                </div>
                              ))}
                            </dl>
                          </li>
                        ))}
                      </ul>

                    </section>
                    <section className="rounded-xl border border-line p-4">
                      <div className="mb-4 flex items-center justify-between gap-3">
                        <h4 className="font-semibold">Justification</h4>
                        <button
                          type="button"
                          className={secondaryButtonClass}
                          onClick={() => goToStep(3)}
                        >
                          Edit justification
                        </button>
                      </div>
                      <p className="whitespace-pre-wrap break-words">{form.justification}</p>
                      {(form.clarificationRecipient || form.clarificationMessage) && (
                        <dl className="mt-3 grid gap-2">
                          <dt className="text-sm text-muted">Clarification</dt>
                          <dd className="whitespace-pre-wrap break-words">
                            {form.clarificationRecipient}: {form.clarificationMessage}
                          </dd>
                        </dl>
                      )}
                    </section>
                    <section className="rounded-xl border border-line p-4">
                      <div className="mb-4 flex items-center justify-between gap-3">
                        <h4 className="font-semibold">Additional details</h4>
                        <button
                          type="button"
                          className={secondaryButtonClass}
                          onClick={() => goToStep(4)}
                        >
                          Edit additional details
                        </button>
                      </div>
                      <dl className="grid gap-4 sm:grid-cols-2">
                        {isEmergency && (
                          <div>
                            <dt className="text-sm text-muted">Required date</dt>
                            <dd>{form.requiredDate}</dd>
                          </div>
                        )}
                        <div>
                          <dt className="text-sm text-muted">Comments</dt>
                          <dd className="whitespace-pre-wrap break-words">
                            {form.comments || 'None'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-sm text-muted">Supporting documents</dt>
                          <dd>
                            {savedDocuments.length || form.supportingDocuments.length ? (
                              <ul>
                                {savedDocuments.map((file) => (
                                  <li key={file.id} className="break-words">
                                    {file.original_name || 'Attached document'}
                                  </li>
                                ))}
                                {form.supportingDocuments.map((file, index) => (
                                  <li key={index} className="break-words">
                                    {file.name}
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              'None attached'
                            )}
                          </dd>
                        </div>
                      </dl>
                    </section>
                  </div>
                </SectionCard>
              )}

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

          <footer className="!mt-0 !flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line bg-panel py-3 !opacity-100">
            {getFieldError('form') && (
              <p
                role="alert"
                className="mr-auto basis-full text-xs text-rose-600 dark:text-rose-400"
              >
                {getFieldError('form')}
              </p>
            )}
            <button type="button" onClick={onCancel} className={secondaryButtonClass}>
              Cancel
            </button>
            <button
              type="button"
              onClick={saveDraft}
              disabled={submitting || formLoading || Boolean(draftLoadError)}
              className={secondaryButtonClass}
            >
              <LuSave size={17} />
              {submitting ? 'Saving…' : isReturned ? 'Save changes' : 'Save as Draft'}
            </button>
            <span className="mr-auto text-sm text-slate-500 dark:text-slate-400">
              Step {step} of {steps.length}
            </span>
            {step > 1 && (
              <button
                type="button"
                onClick={() => goToStep(step - 1)}
                disabled={submitting || formLoading}
                className={secondaryButtonClass}
              >
                Back
              </button>
            )}
            <button
              type="submit"
              disabled={submitting || formLoading || Boolean(draftLoadError)}
              className={primaryButtonClass}
            >
              {step === steps.length && <LuZap size={16} />}
              {step < steps.length
                ? step === steps.length - 1
                  ? 'Review request'
                  : 'Next'
                : submitting
                  ? 'Submitting...'
                  : isNonCatalogue
                    ? 'Submit to Finance'
                    : 'Submit Requisition'}
            </button>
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
