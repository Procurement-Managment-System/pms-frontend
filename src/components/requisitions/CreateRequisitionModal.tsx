import { useCurrentSessionUser } from '../../access/CurrentSessionContext.ts';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { AttachmentPreviewList, useLocalFilePreviews } from '../Requests/AttachmentPreview.tsx';
import { useCatalogueCart } from '../procurement/CatalogueCart.tsx';
import { cartToRequisition, consumeCartSelection } from '../../utils/catalogueCart.ts';
import { LuCircleCheck, LuMessageCircle, LuPlus, LuTriangleAlert } from 'react-icons/lu';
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
  secondaryButtonClass,
} from '../../config/requisitions/formConfig.ts';
import { useLookups } from '../../hooks/requisitions/useLookups.ts';
import { useRequisitionForm } from '../../hooks/requisitions/useRequisitionForm.ts';
import { useRequesterOrganisation } from '../../hooks/requisitions/useRequesterOrganisation.ts';
import { requestCode } from '../../utils/recordCodes.ts';
import {
  myRequisitionService,
  type SavedRequisition,
} from '../../api/requisitions/RequisitionService.ts';
import { Button, PageHeader, SearchableSelect } from '../../design-system/index.ts';
import { RequisitionStepper, REQUISITION_STEPS } from './RequisitionStepper.tsx';

export type { RequisitionPayload } from '../../types';

interface CreateRequisitionFormProps {
  ownerScoped?: boolean;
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
  ownerScoped = false,
  dark = false,
  onCancel,
  draftId,
  onDraftSaved,
  onSubmitted,
  onRequestClarification,
}: CreateRequisitionFormProps) {
  const sessionUser = useCurrentSessionUser();
  const cart = useCatalogueCart();
  const [cartSelection, setCartSelection] = useState(() => (draftId ? [] : cart.basket));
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
    actionError,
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
    service: ownerScoped ? myRequisitionService : undefined,
    initialForm: cartSelection.length ? cartToRequisition(cartSelection) : undefined,
    draftId,
    onSubmitted: (requestId) => {
      finishCartSelection();
      setSubmittedRequestId(requestId ?? 0);
    },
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
  const { organisation, error: organisationError } = useRequesterOrganisation();
  useEffect(() => {
    if (!organisation || formLoading || draftLoadError) return;
    if (form.campus !== organisation.campus) setField('campus', organisation.campus);
    if (form.department !== organisation.department) {
      setField('department', organisation.department);
      setField('costCentre', '');
    }
  }, [organisation, formLoading, draftLoadError, form.campus, form.department, setField]);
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
  const steps = REQUISITION_STEPS;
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

  const documentPreviews = useLocalFilePreviews(form.supportingDocuments);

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
      <div
        className={`requisition-workflow ${dark ? 'theme-dark dark' : 'theme-light'}`}
        data-theme={dark ? 'dark' : 'light'}
      >
        <PageHeader title="Requisition submitted" className="requisition-page-heading" />
        <section
          className="requisition-form-card requisition-success"
          aria-label="Submission confirmation"
        >
          <LuCircleCheck className="requisition-success-icon" size={40} aria-hidden="true" />
          <h2>{requestReference}</h2>
          <p>
            Your requisition has been sent for approval. You’ll be notified when its status changes.
          </p>
          <dl className="requisition-grid requisition-review-summary">
            <div>
              <dt>Title</dt>
              <dd>{form.title}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>Pending approval</dd>
            </div>
            <div>
              <dt>Items</dt>
              <dd>{form.items.length}</dd>
            </div>
            <div>
              <dt>Category</dt>
              <dd>{form.category}</dd>
            </div>
          </dl>
          <div className="requisition-action-buttons">
            <Button onClick={() => onSubmitted?.(submittedRequestId || undefined)}>
              View requisition
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                resetForm();
                setSubmittedRequestId(null);
                setStep(1);
                setFurthestStep(1);
              }}
            >
              Create another
            </Button>
            <Button variant="outline" onClick={onCancel}>
              Back to requests
            </Button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div
      className={`requisition-workflow ${dark ? 'theme-dark dark' : 'theme-light'}`}
      data-theme={dark ? 'dark' : 'light'}
    >
      <section aria-label="Create requisition">
        <PageHeader title="Create requisition" className="requisition-page-heading" />
        <RequisitionStepper
          step={step}
          furthestStep={furthestStep}
          disabled={submitting || formLoading}
          onStepChange={(next) => {
            if (next > step) {
              for (let candidate = 1; candidate < next; candidate++) {
                if (!validateStep(candidate)) {
                  goToStep(candidate);
                  return;
                }
              }
            }
            goToStep(next);
          }}
        />
        <form
          onSubmit={handleStepSubmit}
          noValidate
          aria-busy={formLoading || submitting}
          className="requisition-form-card"
        >
          <div
            ref={stepPanel}
            tabIndex={-1}
            aria-label={`Step ${step} of ${steps.length}: ${steps[step - 1]}`}
            className="requisition-form-content"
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
              className="requisition-fields"
            >
              {step === 1 && (
                <SectionCard
                  step={1}
                  title="Basic information"
                  description="Tell us about your request."
                  className="requisition-basics"
                >
                  <div className="requisition-grid">
                    <FormField
                      id="title"
                      label="Requisition title"
                      error={getFieldError('title')}
                      className="requisition-field-wide"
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

                    <FormField
                      id="campus"
                      label="School"
                      error={getFieldError('campus') || organisationError}
                    >
                      {(control) => (
                        <input
                          {...control}
                          value={form.campus}
                          readOnly
                          placeholder={organisation ? 'Not assigned' : 'Loading your school…'}
                        />
                      )}
                    </FormField>

                    <FormField
                      id="department"
                      label="Department"
                      error={getFieldError('department')}
                    >
                      {(control) => (
                        <input
                          {...control}
                          value={organisation?.department_name || ''}
                          readOnly
                          placeholder={organisation ? 'Not assigned' : 'Loading your department…'}
                        />
                      )}
                    </FormField>

                    <FormField id="category" label="Category" error={getFieldError('category')}>
                      {(control) => (
                        <SearchableSelect
                          {...control}
                          value={form.category}
                          onChange={(e) => chooseCategory(e.target.value)}
                        >
                          <option value="">Select category</option>
                          {categoryOptions.map((name) => (
                            <option
                              key={name}
                              value={name}
                              data-pinned={name === 'Other' ? '' : undefined}
                            >
                              {name}
                            </option>
                          ))}
                        </SearchableSelect>
                      )}
                    </FormField>

                    <FormField id="priority" label="Priority">
                      {(control) => (
                        <SearchableSelect
                          {...control}
                          value={form.priority}
                          onChange={(e) =>
                            setField('priority', e.target.value as RequisitionPayload['priority'])
                          }
                        >
                          {PRIORITIES.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </SearchableSelect>
                      )}
                    </FormField>

                    <div className="requisition-emergency requisition-field-wide">
                      <label htmlFor="emergency-request">
                        <input
                          id="emergency-request"
                          type="checkbox"
                          checked={isEmergency}
                          aria-describedby="emergency-request-help"
                          onChange={(event) =>
                            setField('priority', event.target.checked ? 'emergency' : 'normal')
                          }
                        />
                        <LuTriangleAlert size={18} aria-hidden="true" />
                        <span>
                          <strong>Emergency request</strong>
                          <small id="emergency-request-help">
                            Requires a justification and uses the expedited approval route.
                          </small>
                        </span>
                      </label>
                    </div>
                    {(isEmergency || form.emergencyJustification.trim()) && (
                      <FormField
                        id="emergency-justification"
                        label={
                          isEmergency
                            ? 'Emergency justification *'
                            : 'Urgency justification (if needed)'
                        }
                        error={getFieldError('emergencyJustification')}
                        className="requisition-field-wide"
                      >
                        {(control) => (
                          <>
                            <textarea
                              {...control}
                              className={`${control.className} resize-y`}
                              rows={2}
                              maxLength={1000}
                              minLength={isEmergency ? 20 : undefined}
                              required={isEmergency}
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
                  title="Items & services"
                  description={
                    kind
                      ? `Add each ${kind === 'goods' ? 'item' : 'service'} separately.`
                      : 'Select Goods or Services to enter the relevant item details.'
                  }
                  action={
                    <button
                      ref={addItemButton}
                      type="button"
                      onClick={() => setShowCataloguePicker((open) => !open)}
                      aria-expanded={showCataloguePicker}
                      aria-controls="requisition-catalogue-picker"
                      className={secondaryButtonClass}
                    >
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
                      selectedIds={
                        new Set(
                          form.items.flatMap((item) =>
                            item.catalogueItemId === null ? [] : [item.catalogueItemId],
                          ),
                        )
                      }
                      loading={lookupsLoading}
                      error={lookupError}
                      onClose={closeCataloguePicker}
                      onSelect={(item) => {
                        addItem({
                          catalogueItemId: item.id,
                          name: item.name,
                          unit: item.unit ?? '',
                          isCustom: false,
                        });
                        closeCataloguePicker();
                        requestAnimationFrame(() =>
                          stepPanel.current
                            ?.querySelector<HTMLTextAreaElement>(
                              `[data-catalogue-item="${item.id}"] textarea`,
                            )
                            ?.focus(),
                        );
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
                          catalogue={[
                            ...catalogue,
                            ...form.items
                              .filter(
                                (entry) =>
                                  entry.catalogueItemId !== null &&
                                  !catalogue.some((option) => option.id === entry.catalogueItemId),
                              )
                              .map((entry) => ({ id: entry.catalogueItemId!, name: entry.name })),
                          ]}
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
                    <button
                      type="button"
                      onClick={() => setShowClarification((open) => !open)}
                      className={secondaryButtonClass}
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
                  title="Additional details"
                  description="Add special instructions."
                >
                  <div className="space-y-4">
                    <FormField
                      id="required-date"
                      label="Required delivery / service date"
                      error={getFieldError('requiredDate')}
                    >
                      {(control) => (
                        <input
                          {...control}
                          className={control.className}
                          type="date"
                          required={isEmergency}
                          value={form.requiredDate}
                          onChange={(e) => setField('requiredDate', e.target.value)}
                        />
                      )}
                    </FormField>

                    <FormField
                      id="documents"
                      label="Supporting documents"
                      hint="Optional · PDF, images, Word or Excel. Up to 5 MB per file."
                      error={documentError || getFieldError('supportingDocuments')}
                    >
                      {(control) => (
                        <input
                          {...control}
                          className={inputClass}
                          type="file"
                          multiple
                          accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx"
                          onChange={handleDocuments}
                        />
                      )}
                    </FormField>

                    <AttachmentPreviewList files={documentPreviews} onRemove={removeDocument} />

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
                      <div className="requisition-review-heading">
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
                      <div className="requisition-review-heading">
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
                      <div className="requisition-review-heading">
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
                      <div className="requisition-review-heading">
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
                        {form.requiredDate && (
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
                            {documentPreviews.length > 0 && (
                              <AttachmentPreviewList className="mt-2" files={documentPreviews} />
                            )}
                            {savedDocuments.length || form.supportingDocuments.length ? (
                              <ul>
                                {savedDocuments.map((file) => (
                                  <li key={file.id} className="break-words">
                                    {file.original_name || 'Attached document'}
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

          <footer className="requisition-form-actions">
            {(actionError || getFieldError('form')) && (
              <p role="alert" className="requisition-action-error">
                {actionError || getFieldError('form')}
              </p>
            )}
            <Button variant="outline" onClick={onCancel} className="requisition-cancel">
              Cancel
            </Button>
            <div className="requisition-action-buttons">
              <Button
                variant="outline"
                onClick={saveDraft}
                disabled={
                  submitting ||
                  formLoading ||
                  Boolean(draftLoadError) ||
                  !organisation?.department ||
                  Boolean(organisationError)
                }
              >
                {submitting ? 'Saving…' : isReturned ? 'Save changes' : 'Save draft'}
              </Button>
              {step > 1 && (
                <Button
                  variant="outline"
                  onClick={() => goToStep(step - 1)}
                  disabled={submitting || formLoading}
                >
                  Back
                </Button>
              )}
              <Button
                type="submit"
                disabled={
                  submitting ||
                  formLoading ||
                  Boolean(draftLoadError) ||
                  !organisation?.department ||
                  Boolean(organisationError)
                }
              >
                {step < steps.length
                  ? step === steps.length - 1
                    ? 'Review request'
                    : 'Next'
                  : submitting
                    ? 'Submitting…'
                    : isNonCatalogue
                      ? 'Submit to Finance'
                      : 'Submit requisition'}
              </Button>
            </div>
          </footer>
        </form>
      </section>
      {showOtherRequestForm && (
        <NonCatalogueRequestForm
          open
          dark={dark}
          onClose={() => setShowOtherRequestForm(false)}
          onSubmitted={onSubmitted}
          ownerScoped={ownerScoped}
          userName={sessionUser?.name}
          userRole={ownerScoped ? 'Department Head' : undefined}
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
