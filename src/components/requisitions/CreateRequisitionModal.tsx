import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useCurrentSessionUser } from '../../access/CurrentSessionContext.ts';
import { AttachmentPreviewList } from '../Requests/AttachmentPreview.tsx';
import { useLocalFilePreviews } from '../Requests/attachmentPreviews.ts';
import { useCatalogueCart } from '../procurement/useCatalogueCart.ts';
import { cartToRequisition, consumeCartSelection } from '../../utils/catalogueCart.ts';
import { LuMessageCircle, LuPlus } from 'react-icons/lu';
import type { LineKind } from '../../types';
import { lineKind } from '../../utils/requisitionFormUtils.ts';
import { requestKindLabel } from '../../types/requisition.ts';
import { NonCatalogueRequestForm } from '../reviewer/NonCatalogueRequestForm.tsx';
import { CatalogueSuggestionForm } from './CatalogueSuggestionForm.tsx';
import { ClarificationPanel } from './ClarificationPanel.tsx';
import { ClarificationMessages } from '../Requests/ClarificationThread.tsx';
import { FormField, SectionCard } from './formPrimitives.tsx';
import { ItemRow } from './ItemRow.tsx';
import { CatalogueLineDetails } from './CatalogueLineDetails.tsx';
import { CatalogueRoutingSummary } from './CatalogueRoutingSummary.tsx';
import { catalogueRoutingFields } from '../../utils/catalogueRouting.ts';
import { catalogueCategories } from '../../utils/catalogueCategories.ts';
import { CatalogueItemPicker } from './CatalogueItemPicker.tsx';
import { RequiredDateField } from './RequiredDateField.tsx';
import { RequestKindSelector } from './RequestKindSelector.tsx';
import {
  PRIORITIES,
  inputClass,
  secondaryButtonClass,
} from '../../config/requisitions/formConfig.ts';
import { useLookups } from '../../hooks/requisitions/useLookups.ts';
import { useRequisitionForm } from '../../hooks/requisitions/useRequisitionForm.ts';
import { useRequesterOrganisation } from '../../hooks/requisitions/useRequesterOrganisation.ts';
import { RequisitionSubmissionConfirmation } from './RequisitionSubmissionConfirmation.tsx';
import {
  myRequisitionService,
  type SavedRequisition,
} from '../../api/requisitions/RequisitionService.ts';
import { Button, Input, PageHeader, SearchableSelect } from '../../design-system/index.ts';
import { RequisitionStepper } from './RequisitionStepper.tsx';
import { REQUISITION_STEPS } from './requisitionSteps.ts';

export type { RequisitionPayload } from '../../types';

interface CreateRequisitionFormProps {
  ownerScoped?: boolean;
  dark?: boolean;
  onCancel: () => void;
  /** Success returns to requests even if Cancel would return to the draft list. */
  onBackToRequests?: () => void;
  confirmationBackLabel?: string;
  draftId?: number;
  /** Draft-list Submit opens the saved record for review; validation still runs on submission. */
  startAtReview?: boolean;
  onDraftSaved?: (draftId: number, status: SavedRequisition['status']) => Promise<void> | void;
  /** Called after the requisition was saved and submitted. */
  onSubmitted?: (requestId?: number) => void;
}

export function CreateRequisitionForm({
  ownerScoped = false,
  dark = false,
  onCancel,
  onBackToRequests,
  confirmationBackLabel,
  draftId,
  startAtReview = false,
  onDraftSaved,
  onSubmitted,
}: CreateRequisitionFormProps) {
  const sessionUser = useCurrentSessionUser();
  const cart = useCatalogueCart();
  const [cartSelection, setCartSelection] = useState(() => (draftId ? [] : cart.basket));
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
    clarifications,
    resetForm,
  } = useRequisitionForm({
    service: ownerScoped ? myRequisitionService : undefined,
    initialForm: cartSelection.length ? cartToRequisition(cartSelection) : undefined,
    draftId,
    onSubmitted: (requestId) => {
      finishCartSelection();
      window.dispatchEvent(
        new CustomEvent('greenhill:records-changed', { detail: { path: '/api/requisitions/' } }),
      );
      setSubmittedRequestId(requestId ?? 0);
    },
    onDraftSaved: handleDraftSaved,
  });
  useEffect(() => {
    const applyCheckout = (event: Event) => {
      if (draftId) return;
      const basket = (event as CustomEvent<typeof cart.basket>).detail;
      if (!basket?.length) return;
      const selected = cartToRequisition(basket);
      setCartSelection(basket);
      setField('items', selected.items);
      setField('category', selected.category);
      setField('requestKind', selected.requestKind);
    };
    window.addEventListener('greenhill:catalogue-cart-checkout', applyCheckout);
    return () => window.removeEventListener('greenhill:catalogue-cart-checkout', applyCheckout);
  }, [draftId, setField]);

  const {
    campuses,
    departments,
    categories,
    catalogue,
    error: lookupError,
    loading: lookupsLoading,
  } = useLookups(form.requestKind, form.campus, form.department, form.category, undefined,
    form.routingMode === 'catalogue' ? { school: form.school, shop: form.shop } : {});
  // Saved drafts do not yet include routing display fields. Refresh their
  // catalogue facts even when opening directly on the review step.
  useEffect(() => {
    let changed = false;
    const items = form.items.map((item) => {
      if (item.isCustom || item.catalogueItemId == null) return item;
      const option = catalogue.find((entry) => String(entry.id) === String(item.catalogueItemId));
      if (!option) return item;
      const details = catalogueRoutingFields(option);
      if (JSON.stringify(details) === JSON.stringify(item.catalogue)) return item;
      changed = true;
      return { ...item, catalogue: details };
    });
    if (changed) setField('items', items);
  }, [catalogue, form.items, setField]);
  const { organisation, error: organisationError, assignments = [], selectedIndex, selectAssignment } = useRequesterOrganisation(true, draftId && form.routingMode !== 'catalogue' ? 'legacy' : 'catalogue');
  const [changedAssignment, setChangedAssignment] = useState(false);
  const useDraftAssignment = Boolean(draftId && !changedAssignment && (form.school || form.shop || form.campus));
  const draftAssignment = useDraftAssignment ? assignments.find((entry) =>
    entry.campus === form.campus && (form.routingMode === 'catalogue' || entry.department === form.department) && (entry.school ?? null) === (form.school ?? null) && (entry.section ?? null) === (form.section ?? null) && (entry.shop ?? null) === (form.shop ?? null),
  ) : null;
  // Each school or shop the requester belongs to, once; sections of the same
  // school are then chosen in the assignment field below.
  const destinationKey = (entry: { school?: number | null; shop?: number | null }) =>
    entry.shop ? `shop:${entry.shop}` : entry.school ? `school:${entry.school}` : '';
  const currentAssignment = useDraftAssignment ? draftAssignment : assignments[selectedIndex ?? 0];
  const currentDestination = currentAssignment ? destinationKey(currentAssignment) : '';
  const destinations = assignments.reduce<{ key: string; label: string; index: number }[]>((list, entry, index) => {
    const key = destinationKey(entry);
    if (key && !list.some((item) => item.key === key)) {
      list.push({ key, index, label: entry.shop ? `${entry.shop_name} (shop)` : entry.campus });
    }
    return list;
  }, []);
  const destinationAssignments = assignments
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => destinationKey(entry) === currentDestination);
  const sectionName = useDraftAssignment
    ? draftAssignment?.section_name ?? (form.section ? String(form.section) : '')
    : organisation?.section_name;
  useEffect(() => {
    if (!organisation || formLoading || draftLoadError || useDraftAssignment) return;
    if (!draftId && organisation.routing_mode && form.routingMode !== organisation.routing_mode) setField('routingMode', organisation.routing_mode);
    const shop = organisation.shop ?? (assignments.length ? null : undefined);
    if (form.shop !== shop) setField('shop', shop);
    const section = organisation.section ?? (assignments.length ? null : undefined);
    if (form.section !== section) setField('section', section);
    const school = organisation.school ?? (assignments.length ? null : undefined);
    if (form.school !== school) setField('school', school);
    if (form.campus !== organisation.campus) setField('campus', organisation.campus);
    const department = form.routingMode === 'catalogue' || (!draftId && organisation.routing_mode === 'catalogue') ? '' : organisation.department;
    if (form.department !== department) {
      setField('department', department);
      setField('costCentre', '');
    }
  }, [organisation, assignments.length, useDraftAssignment, formLoading, draftLoadError,
    form.campus, form.department, form.school, form.section, form.shop, form.routingMode, draftId, setField]);
  const [showClarification, setShowClarification] = useState(false);
  const [showCataloguePicker, setShowCataloguePicker] = useState(false);
  const [showOtherRequestForm, setShowOtherRequestForm] = useState(false);
  // On a Goods & services request the picker opens for whichever button was used.
  const [pickerKind, setPickerKind] = useState<LineKind>('goods');
  const addItemButton = useRef<HTMLButtonElement | null>(null);
  const toggleCataloguePicker = (button: HTMLButtonElement, nextKind: LineKind) => {
    addItemButton.current = button;
    const sameKind = pickerKind === nextKind;
    setPickerKind(nextKind);
    setShowCataloguePicker((open) => !(open && sameKind));
  };
  const closeCataloguePicker = () => {
    setShowCataloguePicker(false);
    addItemButton.current?.focus();
  };
  const [showCatalogueSuggestion, setShowCatalogueSuggestion] = useState(false);
  const [submittedRequestId, setSubmittedRequestId] = useState<number | null>(null);
  const [step, setStep] = useState(() => (draftId && startAtReview ? REQUISITION_STEPS.length : 1));
  const [furthestStep, setFurthestStep] = useState(step);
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

  const openOtherItemFlow = () => {
    if (ownerScoped) setShowOtherRequestForm(true);
    else setShowCatalogueSuggestion(true);
  };

  const handleItemChange = (id: string, patch: Parameters<typeof updateItem>[1]) => {
    updateItem(id, patch);
    if (patch.isCustom === true) openOtherItemFlow();
  };
  const closeCatalogueSuggestion = () => {
    setShowCatalogueSuggestion(false);
    setField('items', form.items.filter((item) => !item.isCustom));
    if (form.category === 'Other') setField('category', '');
  };

  const documentPreviews = useLocalFilePreviews(form.supportingDocuments);

  const handleDocuments = (event: ChangeEvent<HTMLInputElement>) => {
    addDocuments(Array.from(event.currentTarget.files ?? []));
    event.currentTarget.value = '';
  };

  const kind = form.requestKind;
  /** The catalogue for one line kind on a Goods & services request; the whole list otherwise. */
  const catalogueFor = (only: LineKind | null) =>
    only ? catalogue.filter((option) => option.kind === only) : catalogue;
  const goodsLines = form.items.filter((item) => lineKind(item, kind) === 'goods').length;
  const serviceLines = form.items.length - goodsLines;
  const mixedSummary = `${goodsLines} goods ${goodsLines === 1 ? 'line' : 'lines'}, ${serviceLines} service ${serviceLines === 1 ? 'line' : 'lines'}`;
  const isEmergency = form.priority === 'emergency';
  const isNonCatalogue = form.items.some((item) => item.isCustom);

  if (submittedRequestId !== null) {
    return (
      <div
        className={`requisition-workflow ${dark ? 'theme-dark dark' : 'theme-light'}`}
        data-theme={dark ? 'dark' : 'light'}
      >
        <RequisitionSubmissionConfirmation
          requestId={submittedRequestId}
          title={form.title}
          itemCount={form.items.length}
          category={form.category}
          items={form.items.map((item) => ({
            name: item.name,
            amount: lineKind(item, kind) === 'services' ? item.duration : item.quantity,
            unit: item.unit,
          }))}
          requiredDate={form.requiredDate}
          emergency={isEmergency}
          onView={onSubmitted ? () => onSubmitted(submittedRequestId || undefined) : undefined}
          backLabel={confirmationBackLabel}
          onBack={onBackToRequests ?? onCancel}
          onCreateAnother={() => {
            resetForm();
            setSubmittedRequestId(null);
            setStep(1);
            setFurthestStep(1);
          }}
        />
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
                className="rounded-lg bg-brand-blue-50 px-4 py-3 text-brand-blue-800 dark:bg-brand-blue-950/40 dark:text-brand-blue-200"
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

                    {destinationAssignments.length > 1 && (
                      <FormField id="organisation-assignment" label="Organisation assignment" className="requisition-field-wide">
                        {(control) => (
                          <SearchableSelect
                            {...control}
                            value={useDraftAssignment ? (draftAssignment ? String(assignments.indexOf(draftAssignment)) : '') : String(selectedIndex ?? 0)}
                            onChange={(event) => {
                              if (event.target.value === '') return;
                              setChangedAssignment(true);
                              selectAssignment?.(Number(event.target.value));
                            }}
                          >
                            {useDraftAssignment && !draftAssignment && <option value="">Choose an assignment</option>}
                            {destinationAssignments.map(({ entry, index }) => <option key={index} value={index}>
                              {[entry.shop_name, entry.campus, entry.section_name || (entry.school && !entry.shop ? 'Whole school' : ''), entry.department_name].filter(Boolean).join(' / ')}
                            </option>)}
                          </SearchableSelect>
                        )}
                      </FormField>
                    )}
                    <FormField
                      id="campus"
                      label={!destinations.length && form.routingMode === 'catalogue' && form.shop ? 'Campus' : 'School'}
                      error={getFieldError('school') || getFieldError('campus') || organisationError}
                    >
                      {(control) => destinations.length > 0 ? (
                        <SearchableSelect
                          {...control}
                          value={currentDestination}
                          onChange={(event) => {
                            const destination = destinations.find((item) => item.key === event.target.value);
                            if (!destination) return;
                            setChangedAssignment(true);
                            selectAssignment?.(destination.index);
                          }}
                        >
                          {!currentDestination && <option value="">Choose your school</option>}
                          {destinations.map((item) => (
                            <option key={item.key} value={item.key}>{item.label}</option>
                          ))}
                        </SearchableSelect>
                      ) : (
                        <input
                          {...control}
                          value={form.routingMode === 'catalogue' && form.shop ? (draftAssignment?.physical_campus_name || organisation?.physical_campus_name || '') : form.campus}
                          readOnly
                          placeholder={organisation ? 'Not assigned' : 'Loading your school…'}
                        />
                      )}
                    </FormField>

                    {form.routingMode !== 'catalogue' && <FormField
                      id="department"
                      label="Department"
                      error={getFieldError('department')}
                    >
                      {(control) => (
                        <input
                          {...control}
                          value={draftAssignment?.department_name || departments.find((entry) => String(entry.id) === form.department)?.name || organisation?.department_name || ''}
                          readOnly
                          placeholder={organisation ? 'Not assigned' : 'Loading your department…'}
                        />
                      )}
                    </FormField>}

                    {sectionName && (
                      <FormField id="request-section" label="Section">
                        {(control) => <Input {...control} readOnly value={sectionName} />}
                      </FormField>
                    )}
                    {(draftAssignment?.shop_name || organisation?.shop_name) && (
                      <FormField id="shop" label="Shop">
                        {(control) => <Input {...control} readOnly value={draftAssignment?.shop_name || organisation?.shop_name || ''} />}
                      </FormField>
                    )}

                    <FormField id="category" label="Category" error={getFieldError('category')}>
                      {(control) => (
                        <SearchableSelect
                          {...control}
                          value={form.category}
                          onChange={(e) => {
                            if (e.target.value === 'Other') {
                              chooseCategory('');
                              setShowCatalogueSuggestion(true);
                            } else {
                              chooseCategory(e.target.value);
                            }
                          }}
                        >
                          <option value="">All categories</option>
                          {categoryOptions.map((name) => (
                            <option
                              key={name}
                              value={name}
                              data-pinned={name === 'Other' ? '' : undefined}
                            >
                              {name === 'Other' ? 'Suggest a catalogue item' : name}
                            </option>
                          ))}
                        </SearchableSelect>
                      )}
                    </FormField>

                    <p className="requisition-field-wide m-0 text-sm text-muted">
                      Category filters help you find items. One request can contain items from several categories.
                    </p>

                    <RequiredDateField
                      value={form.requiredDate}
                      onChange={(value) => setField('requiredDate', value)}
                      error={getFieldError('requiredDate')}
                    />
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
                            <p className="mt-1 text-xs text-content dark:text-content">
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
                    kind === 'mixed'
                      ? `Add goods and services as separate lines: ${mixedSummary}. Goods go to a purchase order and services to a contract.`
                      : kind
                        ? `Add each ${kind === 'goods' ? 'item' : 'service'} separately.`
                        : 'Select a request type to enter the relevant item details.'
                  }
                  action={
                    <div className="flex flex-wrap gap-2">
                      {(kind === 'mixed' ? (['goods', 'services'] as const) : [kind === 'services' ? 'services' : 'goods'] as const).map(
                        (buttonKind) => (
                          <button
                            key={buttonKind}
                            type="button"
                            onClick={(event) =>
                              toggleCataloguePicker(event.currentTarget, buttonKind)
                            }
                            aria-expanded={showCataloguePicker && pickerKind === buttonKind}
                            aria-controls="requisition-catalogue-picker"
                            className={secondaryButtonClass}
                          >
                            <LuPlus size={17} />
                            Add {buttonKind === 'services' ? 'service' : 'item'}
                          </button>
                        ),
                      )}
                    </div>
                  }
                >
                  {getFieldError('items') && (
                    <p role="alert" className="mb-3 text-xs text-rose-600 dark:text-rose-400">
                      {getFieldError('items')}
                    </p>
                  )}
                  {!kind && (
                    <p className="rounded-lg border border-dashed border-slate-300 px-4 py-5 text-center text-sm text-content dark:border-[#454D68] dark:text-content">
                      Choose a request type above to add the appropriate details.
                    </p>
                  )}

                  {kind && showCataloguePicker && (
                    <CatalogueItemPicker
                      items={catalogueFor(kind === 'mixed' ? pickerKind : null)}
                      category={form.category}
                      onCategory={chooseCategory}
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
                        addItem(
                          {
                            catalogueItemId: item.id,
                            name: item.name,
                            unit: item.unit ?? '',
                            isCustom: false,
                            catalogue: catalogueRoutingFields(item),
                          },
                          pickerKind,
                        );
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
                        addItem({ catalogueItemId: null, name: '', isCustom: true }, pickerKind);
                        closeCataloguePicker();
                        openOtherItemFlow();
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
                          kind={lineKind(item, kind)}
                          catalogue={[
                            ...catalogueFor(kind === 'mixed' ? lineKind(item, kind) : null),
                            ...form.items
                              .filter(
                                (entry) =>
                                  entry.catalogueItemId !== null &&
                                  !catalogue.some((option) => option.id === entry.catalogueItemId),
                              )
                              .filter((entry) => kind !== 'mixed' || lineKind(entry, kind) === lineKind(item, kind))
                              .map((entry) => ({
                                ...entry.catalogue,
                                id: entry.catalogueItemId!, name: entry.name, unit: entry.unit,
                              })),
                          ]}
                          canRemove={form.items.length > 1}
                          catalogueWorkflow={form.routingMode === 'catalogue'}
                          destination={form.shop ? 'shop' : 'school'}
                          unavailable={
                            form.routingMode === 'catalogue' && !lookupsLoading && !lookupError &&
                            item.catalogueItemId !== null && !catalogue.some((option) => option.id === item.catalogueItemId)
                              ? `${item.name || 'This item'} is not available for ${destinations.find((entry) => entry.key === currentDestination)?.label || 'the selected school or shop'}. Replace or remove it, or choose another school.`
                              : undefined
                          }
                          getError={getFieldError}
                          onChange={handleItemChange}
                          onRemove={removeItem}
                        />
                      ))}
                    </div>
                  )}
                  {clarifications.length > 0 && (
                    <section className="mt-4" aria-label="Clarification requests">
                      <h4 className="mb-2 text-sm font-semibold">Clarification requests</h4>
                      <div className="grid gap-4">
                        {clarifications.map((thread) => (
                          <ClarificationMessages key={thread.id} thread={thread} />
                        ))}
                      </div>
                    </section>
                  )}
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
                      sending={submitting}
                      onRecipientChange={(value) => setField('clarificationRecipient', value)}
                      onMessageChange={(value) => setField('clarificationMessage', value)}
                      onSend={() => void sendClarification()}
                    />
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
                    label="Business need (optional)"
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
                          <span className="mt-1 block text-right text-xs text-content">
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
                          ...(form.routingMode !== 'catalogue' ? [[
                            'Department',
                            departments.find((item) => String(item.id) === form.department)?.name ||
                              form.department,
                          ]] : []),
                          ...(form.shop ? [['Shop', draftAssignment?.shop_name || organisation?.shop_name || String(form.shop)]] : []),
                          ...(sectionName ? [['Section', sectionName]] : []),
                          ['Categories', [...new Set(form.items.flatMap((item) =>
                            catalogueCategories(item.catalogue ?? catalogue.find((option) => option.id === item.catalogueItemId) ?? {}),
                          ))].join(', ') || form.category || 'Not supplied'],
                          [
                            'Priority',
                            PRIORITIES.find((item) => item.value === form.priority)?.label ||
                              form.priority,
                          ],
                          ['Request type', requestKindLabel(kind, 'Goods')],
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
                          {kind === 'mixed' ? 'Items & services' : kind === 'services' ? 'Services' : 'Items'}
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
                            {!item.isCustom && <CatalogueLineDetails details={item.catalogue} />}
                            {item.purpose && <p className="mt-2 text-sm"><strong>Intended use: </strong>{item.purpose}</p>}
                            {item.requestedClassification && <p className="mt-1 text-sm"><strong>Classification for this use: </strong>{item.requestedClassification.replaceAll('_', ' ')}</p>}
                            <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                              {[
                                ...(kind === 'mixed'
                                  ? [['Type', lineKind(item, kind) === 'services' ? 'Service' : 'Goods']]
                                  : []),
                                [
                                  lineKind(item, kind) === 'services' ? 'Duration' : 'Quantity',
                                  `${lineKind(item, kind) === 'services' ? item.duration : item.quantity} ${item.unit}`,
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
                    {form.routingMode === 'catalogue' && (
                      <CatalogueRoutingSummary items={form.items} />
                    )}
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
                      <p className="whitespace-pre-wrap break-words">{form.justification.trim() || 'No justification provided.'}</p>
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
                  className="rounded-lg border border-brand-blue-200 bg-brand-blue-50 px-4 py-3 text-sm text-brand-blue-800 dark:border-brand-blue-900 dark:bg-brand-blue-950/40 dark:text-brand-blue-200"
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
                  (form.routingMode === 'catalogue' ? (!form.school && !form.shop) : !organisation?.department) ||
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
                  (form.routingMode === 'catalogue' ? (!form.school && !form.shop) : !organisation?.department) ||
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
      {showCatalogueSuggestion && (
        <CatalogueSuggestionForm
          open
          dark={dark}
          initialItems={form.items.filter((item) => item.isCustom).map((item) => ({
            name: item.name,
            description: item.specification,
            unit: item.unit,
            type: lineKind(item, kind) === 'services' ? 'services' as const : 'goods' as const,
          }))}
          onClose={closeCatalogueSuggestion}
          onSubmitted={() => {
            setField('items', form.items.filter((item) => !item.isCustom));
            if (form.category === 'Other') setField('category', '');
          }}
        />
      )}
      {showOtherRequestForm && (
        <NonCatalogueRequestForm
          open
          dark={dark}
          onClose={() => setShowOtherRequestForm(false)}
          onSubmitted={onSubmitted}
          ownerScoped={ownerScoped}
          userName={sessionUser?.name}
          userRole={ownerScoped ? 'Reviewer' : undefined}
          requestItems={form.items.map((item) => ({
            source: item.isCustom ? 'Other (not in catalogue)' : 'Catalogue',
            description: item.name,
            customDetails: item.specification,
            quantity: lineKind(item, kind) === 'services' ? item.duration : item.quantity,
            unitCost: item.unitPrice,
            catalogueItemId: item.catalogueItemId,
            itemType: lineKind(item, kind) === 'services' ? 'Services' : 'Goods',
          }))}
          initialValues={{
            title: form.title,
            campus: form.campus,
            department: form.department,
            costCentre: form.costCentre,
            category: 'Other',
            priority: form.priority === 'emergency' ? 'Emergency' : 'Normal',
            itemType:
              kind === 'mixed' ? 'Goods & services' : kind === 'services' ? 'Services' : 'Goods',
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
