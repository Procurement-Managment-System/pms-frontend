import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { LuSend, LuX } from 'react-icons/lu';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import { useRequesterOrganisation } from '../../hooks/requisitions/useRequesterOrganisation.ts';
import { requisitionsApi, type DraftPayload } from '../../api/requisitions/requisitions.ts';
import '../../styles/reviewer/createPurchaseRequest.css';
import '../../styles/reviewer/nonCatalogueRequest.css';
import { AttachmentPreviewList } from '../Requests/AttachmentPreview.tsx';
import { useLocalFilePreviews } from '../Requests/attachmentPreviews.ts';
import { MAX_SUPPORTING_DOCUMENT_SIZE } from '../../utils/requisitionFormUtils.ts';
import { Button, Input, PageHeader, SearchableSelect } from '../../design-system/index.ts';
import { RequisitionStepper } from '../requisitions/RequisitionStepper.tsx';
import { REQUISITION_STEPS } from '../requisitions/requisitionSteps.ts';
import { SectionCard } from '../requisitions/formPrimitives.tsx';
import { RequiredDateField } from '../requisitions/RequiredDateField.tsx';
import { requiredDateError, urgencyForDate } from '../../utils/requisitionUrgency.ts';
import { RequestKindSelector } from '../requisitions/RequestKindSelector.tsx';

type LineItemType = 'Goods' | 'Services';
type ItemType = LineItemType | 'Goods & services';
type FormValues = {
  title: string;
  campus: string;
  department: string;
  costCentre: string;
  category: string;
  priority: 'Normal' | 'Emergency';
  itemType: ItemType | '';
  itemName: string;
  details: string;
  quantity: string;
  unit: string;
  unitCost: string;
  /** How the item is used; decides which school approver it goes to. Not asked for shops. */
  use: '' | 'academic' | 'non_academic';
  businessNeed: string;
  sendTo: string;
  clarification: string;
  requiredBy: string;
  comments: string;
  delegateTechnicalSpecifications: boolean;
  delegate: string;
  delegateNote: string;
  delegationId: string;
};
type RequestItemSummary = {
  source: 'Catalogue' | 'Other (not in catalogue)';
  description: string;
  customDetails: string;
  quantity: number;
  unitCost: number;
  catalogueItemId?: number | null;
  itemType?: LineItemType;
};

type UserOption = { id: number; full_name: string; username: string; is_active: boolean };

const emptyForm: FormValues = {
  title: '',
  campus: '',
  department: '',
  costCentre: '',
  category: 'Other',
  priority: 'Normal',
  itemType: '',
  itemName: '',
  details: '',
  quantity: '1',
  unit: '',
  unitCost: '',
  use: '',
  businessNeed: '',
  sendTo: '',
  clarification: '',
  requiredBy: '',
  comments: '',
  delegateTechnicalSpecifications: false,
  delegate: '',
  delegateNote: '',
  delegationId: '',
};

interface NonCatalogueRequestFormProps {
  open: boolean;
  ownerScoped?: boolean;
  dark: boolean;
  onClose: () => void;
  onSubmitted?: (requestId?: number) => void;
  initialValues?: Partial<FormValues>;
  requestItems?: RequestItemSummary[];
  userName?: string;
  userRole?: string;
}

export function NonCatalogueRequestForm(props: NonCatalogueRequestFormProps) {
  return props.open ? <OpenNonCatalogueRequestForm {...props} /> : null;
}

function OpenNonCatalogueRequestForm({
  open,
  ownerScoped = false,
  dark,
  onClose,
  onSubmitted,
  initialValues,
  requestItems = [],
}: NonCatalogueRequestFormProps) {
  const [formValues, setValues] = useState<FormValues>(() => ({ ...emptyForm, ...initialValues }));
  const [step, setStep] = useState(1);
  const [furthestStep, setFurthestStep] = useState(1);
  const stepPanel = useRef<HTMLDivElement>(null);
  const [submissionState, setSubmissionState] = useState<
    'idle' | 'submitting' | 'submitted' | 'error'
  >('idle');
  const [savingDraft, setSavingDraft] = useState(false);
  const inFlight = useRef(false);
  const [savedDraftId, setSavedDraftId] = useState<number | null>(null);
  const [delegationStatus, setDelegationStatus] = useState('Not requested');
  const [files, setFiles] = useState<File[]>([]);
  const [savedDocuments, setSavedDocuments] = useState<{ id: number; original_name: string }[]>([]);
  const filePreviews = useLocalFilePreviews(files);
  const [notice, setNotice] = useState('');
  const [noticeKind, setNoticeKind] = useState<'success' | 'error' | 'info'>('success');
  const [clarificationSent, setClarificationSent] = useState(false);
  const [clarificationNotice, setClarificationNotice] = useState('');
  const [delegateError, setDelegateError] = useState('');
  const { organisation, error: organisationError, assignments = [], selectedIndex, selectAssignment } = useRequesterOrganisation(open, 'catalogue');
  // Every requisition goes through the catalogue workflow: it belongs to a school or shop.
  const destinationName = organisation?.shop ? organisation.shop_name ?? '' : organisation?.campus ?? '';
  const hasDestination = Boolean(organisation?.school || organisation?.shop);
  const forShop = Boolean(organisation?.shop);
  const values: FormValues = {
    ...formValues,
    campus: destinationName || formValues.campus,
    priority: urgencyForDate(formValues.requiredBy) === 'emergency' ? 'Emergency' : 'Normal',
  };
  const users = useApiCollection<UserOption>('/api/requisition-lookups/people/', open);
  const userOptions = users.records.filter((user) => user.is_active);
  const customItemIndex = requestItems.findIndex(
    (item) => item.source === 'Other (not in catalogue)',
  );
  const hasUnsavedChanges =
    JSON.stringify(values) !== JSON.stringify({ ...emptyForm, ...initialValues }) ||
    files.length > 0;

  function requestClose() {
    if (submissionState === 'submitting') return;
    if (
      submissionState !== 'submitted' &&
      hasUnsavedChanges &&
      !window.confirm('Discard your unsaved requisition changes?')
    )
      return;
    onClose();
  }

  const closeOnEscape = useEffectEvent(() => requestClose());

  useEffect(() => {
    if (!open) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeOnEscape();
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [open]);

  if (!open) return null;

  function update<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setNotice('');
  }

  function buildPayload(): DraftPayload {
    const mixed = values.itemType === 'Goods & services';
    // A Goods & services request sends each line's own type (see docs/goods-and-services-request-api-contract.md).
    const lineType = (item?: RequestItemSummary) =>
      mixed ? { item_type: item?.itemType === 'Services' ? ('services' as const) : ('goods' as const) } : {};
    const items = requestItems.length
      ? requestItems
          .map((item, index) => {
            const isCustom = item.source === 'Other (not in catalogue)';
            return isCustom
              ? {
                  ...lineType(item),
                  custom_name:
                    index === customItemIndex
                      ? values.itemName.trim() || item.description
                      : item.description,
                  custom_details: index === customItemIndex ? values.details : item.customDetails,
                  quantity:
                    index === customItemIndex
                      ? Number(values.quantity) || item.quantity
                      : item.quantity,
                  unit: index === customItemIndex ? values.unit : '',
                  ...(forShop || !values.use ? {} : { requested_classification: values.use }),
                  unit_price:
                    (index === customItemIndex
                      ? Number(values.unitCost) || item.unitCost
                      : item.unitCost) || null,
                  notes: values.comments,
                }
              : {
                  ...lineType(item),
                  catalogue_item: item.catalogueItemId,
                  quantity: item.quantity,
                  unit_price: item.unitCost || null,
                  notes: item.customDetails,
                };
          })
          .filter((item) =>
            'catalogue_item' in item
              ? item.catalogue_item != null
              : Boolean(item.custom_name?.trim()),
          )
      : values.itemName.trim()
        ? [
            {
              ...lineType(),
              custom_name: values.itemName.trim(),
              custom_details: values.details,
              quantity: Number(values.quantity) || 1,
              unit: values.unit,
              ...(forShop || !values.use ? {} : { requested_classification: values.use }),
              unit_price: Number(values.unitCost) || null,
              notes: values.comments,
            },
          ]
        : [];
    const requestType =
      values.itemType === 'Services' ? 'services' : mixed ? 'mixed' : 'goods';
    return {
      title: values.title.trim(),
      routing_mode: 'catalogue',
      school: organisation?.shop ? null : organisation?.school ?? null,
      shop: organisation?.shop ?? null,
      section: organisation?.section ?? null,
      category: 'Other',
      justification: values.businessNeed,
      comments: values.comments,
      required_date: values.requiredBy || null,
      request_type: requestType,
      is_emergency: values.priority === 'Emergency',
      emergency_justification: values.businessNeed,
      is_non_catalogue: true,
      items,
    };
  }

  async function uploadSelectedDocuments(requestId: number) {
    for (const file of files) {
      const attachment = await requisitionsApi.uploadAttachment(requestId, file);
      setSavedDocuments((current) => [
        ...current,
        { id: attachment.id, original_name: attachment.original_name || file.name },
      ]);
      setFiles((current) => current.filter((queued) => queued !== file));
    }
  }

  async function saveDraft() {
    if (inFlight.current) return;
    inFlight.current = true;
    setSavingDraft(true);
    try {
      if (!values.title.trim()) {
        setNotice('Enter a requisition title before saving the draft.');
        setNoticeKind('error');
        return;
      }
      const payload = buildPayload();
      const saved = savedDraftId
        ? await requisitionsApi.updateDraft(savedDraftId, payload, false, ownerScoped)
        : await requisitionsApi.createDraft(payload, false, ownerScoped);
      setSavedDraftId(saved.id);
      await uploadSelectedDocuments(saved.id);
      setNotice(`Draft REQ-${saved.id} saved to your requisitions.`);
      setNoticeKind('success');
    } catch (reason) {
      setNotice(
        reason instanceof Error
          ? reason.message
          : 'The draft could not be saved. Please try again.',
      );
      setNoticeKind('error');
    } finally {
      inFlight.current = false;
      setSavingDraft(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || submissionState === 'submitted') return;
    for (let candidate = 1; candidate <= 4; candidate++) {
      if (!validateStep(candidate)) {
        setStep(candidate);
        return;
      }
    }
    const delegate = userOptions.find((user) => String(user.id) === values.delegate);
    if (values.delegateTechnicalSpecifications && !delegate) {
      setDelegateError('Select a delegate from the list before submitting.');
      return;
    }
    setDelegateError('');
    inFlight.current = true;
    setSubmissionState('submitting');
    setNotice('Submitting requisition for review');
    setNoticeKind('info');
    try {
      if (
        !values.title.trim() ||
        !hasDestination ||
        !values.itemType ||
        (!forShop && !values.use) ||
        (values.priority === 'Emergency' && !values.businessNeed.trim())
      ) {
        setNotice(
          values.priority === 'Emergency'
            ? 'Complete the title, school or shop, request type, how the item is used, and business need before submitting.'
            : 'Complete the title, school or shop, request type, and how the item is used before submitting.',
        );
        setNoticeKind('error');
        setSubmissionState('error');
        return;
      }
      const payload = buildPayload();
      const saved = savedDraftId
        ? await requisitionsApi.updateDraft(savedDraftId, payload, false, ownerScoped)
        : await requisitionsApi.createDraft(payload, false, ownerScoped);
      setSavedDraftId(saved.id);
      await uploadSelectedDocuments(saved.id);
      if (values.delegateTechnicalSpecifications && delegate) {
        await requisitionsApi.delegateDraft(saved.id, delegate.id, values.delegateNote.trim());
        setDelegationStatus('Awaiting specifications');
        setNotice(
          `Draft REQ-${saved.id} saved. It will be sent for review after the delegate returns specifications.`,
        );
        setNoticeKind('success');
        setSubmissionState('idle');
        return;
      }
      await requisitionsApi.submitDraft(saved.id, false, ownerScoped);
      window.dispatchEvent(
        new CustomEvent('greenhill:records-changed', {
          detail: { path: '/api/requisitions/' },
        }),
      );
      setNotice(`Request REQ-${saved.id} was submitted. A reviewer checks it, then it goes to the ${forShop ? 'shop' : 'school'} approver.`);
      setNoticeKind('success');
      setSubmissionState('submitted');
    } catch (reason) {
      setNotice(
        reason instanceof Error
          ? reason.message
          : 'The request could not be saved. Please try again.',
      );
      setNoticeKind('error');
      setSubmissionState('error');
    } finally {
      inFlight.current = false;
    }
  }

  function addFiles(selected: FileList | null) {
    const next = Array.from(selected ?? []);
    const oversized = next.find((file) => file.size > MAX_SUPPORTING_DOCUMENT_SIZE);
    if (oversized) {
      setNotice(`${oversized.name} is larger than the 5 MB limit.`);
      setNoticeKind('error');
      return;
    }
    if (
      ownerScoped &&
      next.some((file) => !['application/pdf', 'image/jpeg', 'image/png'].includes(file.type))
    ) {
      setNotice('Choose PDF, JPG or PNG documents.');
      setNoticeKind('error');
      return;
    }
    setFiles((current) => [...current, ...next]);
  }

  function validateStep(candidate: number) {
    let message = '';
    if (
      candidate === 1 &&
      (!values.title.trim() ||
        !hasDestination ||
        !values.category ||
        !values.itemType)
    )
      message = 'Complete the title, school or shop, category and request type.';
    if (
      candidate === 2 &&
      (!values.itemName.trim() ||
        !values.details.trim() ||
        !values.unit.trim() ||
        !Number.isFinite(Number(values.quantity)) ||
        Number(values.quantity) <= 0)
    )
      message = 'Enter the item name, specifications, a quantity greater than zero and its unit.';
    else if (candidate === 2 && !forShop && !values.use)
      message = 'Choose whether the item is for academic or non-academic use.';
    if (
      // Business need is optional, except as the justification for an emergency request.
      candidate === 3 &&
      values.priority === 'Emergency' &&
      values.businessNeed.trim().length < 20
    )
      message = 'Explain the urgent business need in at least 20 characters.';
    if (
      candidate === 3 &&
      values.delegateTechnicalSpecifications &&
      !userOptions.some((user) => String(user.id) === values.delegate)
    )
      message = 'Select a delegate from the list before continuing.';
    if (candidate === 1 && !message) message = requiredDateError(values.requiredBy) || '';
    if (message) {
      setNotice(message);
      setNoticeKind('error');
      return false;
    }
    return true;
  }

  function changeStep(next: number) {
    if (next > step) {
      for (let candidate = 1; candidate < next; candidate++) {
        if (!validateStep(candidate)) {
          setStep(candidate);
          return;
        }
      }
    }
    setNotice('');
    setStep(next);
    setFurthestStep((current) => Math.max(current, next));
    requestAnimationFrame(() => stepPanel.current?.focus());
  }

  function handleStepSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    for (let candidate = 1; candidate <= Math.min(step, 4); candidate++) {
      if (!validateStep(candidate)) {
        setStep(candidate);
        return;
      }
    }
    if (step < 5) changeStep(step + 1);
    else void submit(event);
  }

  return createPortal(
    <div
      className="non-catalogue-modal-backdrop requisition-dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <section
        className={`requisition-workflow requisition-dialog ${dark ? 'theme-dark dark' : 'theme-light'}`}
        data-theme={dark ? 'dark' : 'light'}
        role="dialog"
        aria-modal="true"
        aria-label="Create a non-catalogue requisition"
      >
        <div className="requisition-dialog-heading">
          <PageHeader
            title="Create requisition"
            description="Item not in the catalogue · reviewed, then approved by your school or shop"
            className="requisition-page-heading"
          />
          <Button variant="ghost" size="sm" aria-label="Close form" onClick={requestClose}>
            <LuX size={20} />
          </Button>
        </div>
        <RequisitionStepper
          step={step}
          furthestStep={furthestStep}
          disabled={
            savingDraft || submissionState === 'submitting' || submissionState === 'submitted'
          }
          onStepChange={changeStep}
        />
        <form
          className="requisition-form-card"
          onSubmit={handleStepSubmit}
          noValidate
          aria-busy={savingDraft || submissionState === 'submitting'}
        >
          <div
            className="requisition-form-content"
            ref={stepPanel}
            tabIndex={-1}
            aria-label={`Step ${step} of 5: ${REQUISITION_STEPS[step - 1]}`}
          >
            <fieldset
              className="requisition-fields"
              disabled={
                savingDraft || submissionState === 'submitting' || submissionState === 'submitted'
              }
            >
              <SectionCard
                step={1}
                title="Basic information"
                description="Tell us about your request."
                hidden={step !== 1}
              >
                <div className="non-catalogue-fields">
                  <label className="purchase-field non-catalogue-field-wide">
                    <span>
                      Requisition title <b>*</b>
                    </span>
                    <input
                      data-ds=""
                      required
                      value={values.title}
                      onChange={(e) => update('title', e.target.value)}
                      placeholder="e.g. ICT equipment for the new term"
                    />
                  </label>
                  {assignments.length > 1 && (
                    <label className="purchase-field">
                      Organisation assignment
                      <SearchableSelect
                        enableSearch={false}
                        data-ds=""
                        value={selectedIndex ?? 0}
                        onChange={(event) => selectAssignment?.(Number(event.target.value))}
                      >
                        {assignments.map((entry, index) => (
                          <option key={index} value={index}>
                            {[entry.shop_name ? `${entry.shop_name} (shop)` : entry.campus, entry.section_name]
                              .filter(Boolean)
                              .join(' / ')}
                          </option>
                        ))}
                      </SearchableSelect>
                    </label>
                  )}
                  <label className="purchase-field">
                    <span>
                      {forShop ? 'Shop' : 'School'} <b>*</b>
                    </span>
                    <input
                      data-ds=""
                      required
                      readOnly
                      value={values.campus}
                      placeholder={organisation ? 'Not assigned' : 'Loading your school…'}
                    />
                    {organisationError && (
                      <small className="non-catalogue-error" role="alert">
                        {organisationError}
                      </small>
                    )}
                  </label>

                  {organisation?.section_name && (
                    <label className="purchase-field">
                      <span>Section</span>
                      <Input readOnly value={organisation.section_name} />
                    </label>
                  )}
                  {organisation?.shop_name && (
                    <label className="purchase-field">
                      Shop
                      <Input readOnly value={organisation.shop_name} />
                    </label>
                  )}

                  <label className="purchase-field">
                    <span>
                      Category <b>*</b>
                    </span>
                    <input
                      data-ds=""
                      required
                      value={values.category}
                      onChange={(e) => update('category', e.target.value)}
                    />
                  </label>
                  <RequiredDateField
                    value={values.requiredBy}
                    onChange={(value) => update('requiredBy', value)}
                  />
                </div>
                <RequestKindSelector
                  value={
                    values.itemType === 'Goods'
                      ? 'goods'
                      : values.itemType === 'Services'
                        ? 'services'
                        : values.itemType === 'Goods & services'
                          ? 'mixed'
                          : ''
                  }
                  kinds={
                    initialValues?.itemType === 'Goods & services'
                      ? ['goods', 'services', 'mixed']
                      : ['goods', 'services']
                  }
                  onChange={(kind) =>
                    update(
                      'itemType',
                      kind === 'goods' ? 'Goods' : kind === 'mixed' ? 'Goods & services' : 'Services',
                    )
                  }
                />
              </SectionCard>
              <SectionCard
                step={2}
                title="Items & services"
                description="Enter the non-catalogue item or service details."
                hidden={step !== 2}
              >
                <div className="non-catalogue-fields">
                  <label className="purchase-field">
                    <span>
                      Item or service name <b>*</b>
                    </span>
                    <input
                      data-ds=""
                      required
                      value={values.itemName}
                      onChange={(e) => update('itemName', e.target.value)}
                      placeholder="Enter item name"
                    />
                  </label>
                  <label className="purchase-field">
                    <span>
                      Quantity <b>*</b>
                    </span>
                    <input
                      data-ds=""
                      required
                      type="number"
                      min="1"
                      step="1"
                      value={values.quantity}
                      onChange={(e) => update('quantity', e.target.value)}
                    />
                  </label>
                  <label className="purchase-field non-catalogue-field-wide">
                    <span>
                      Custom details / specifications <b>*</b>
                    </span>
                    <textarea
                      data-ds=""
                      required
                      rows={3}
                      value={values.details}
                      onChange={(e) => update('details', e.target.value)}
                      placeholder="Describe the item, required specifications, or service scope"
                    />
                  </label>
                  <label className="purchase-field">
                    <span>
                      Unit of measure <b>*</b>
                    </span>
                    <input
                      data-ds=""
                      required
                      value={values.unit}
                      onChange={(e) => update('unit', e.target.value)}
                      placeholder="e.g. pieces, boxes, hours"
                    />
                  </label>
                  {!forShop && (
                    <label className="purchase-field">
                      <span>
                        How is it used? <b>*</b>
                      </span>
                      <SearchableSelect
                        enableSearch={false}
                        data-ds=""
                        required
                        value={values.use}
                        onChange={(event) => update('use', event.target.value as FormValues['use'])}
                      >
                        <option value="">Choose academic or non-academic</option>
                        <option value="academic">Academic (teaching and learning)</option>
                        <option value="non_academic">Non-academic (administration and operations)</option>
                      </SearchableSelect>
                    </label>
                  )}
                  <label className="purchase-field">
                    <span>Estimated unit cost (UGX)</span>
                    <input
                      data-ds=""
                      type="number"
                      min="0"
                      step="0.01"
                      value={values.unitCost}
                      onChange={(e) => update('unitCost', e.target.value)}
                      placeholder="Optional"
                    />
                  </label>
                </div>
                {requestItems.length > 0 && (
                  <div
                    className="non-catalogue-request-items"
                    aria-label="All items included in this request"
                  >
                    <strong>Items included in this request</strong>
                    <ul>
                      {requestItems.map((item, index) => {
                        const isCustomItem =
                          item.source === 'Other (not in catalogue)' && index === customItemIndex;
                        const name = isCustomItem ? values.itemName : item.description;
                        const quantity = isCustomItem ? Number(values.quantity) : item.quantity;
                        return (
                          <li key={`${item.source}-${index}`}>
                            <span>
                              {name || (isCustomItem ? 'Custom item' : 'Catalogue item')}{' '}
                              {isCustomItem && <small>Non-catalogue</small>}
                            </span>
                            <span>Qty {quantity}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </SectionCard>
              <SectionCard
                step={3}
                title="Justification"
                description="Explain why this request is needed."
                hidden={step !== 3}
              >
                <label className="purchase-field">
                  <span>
                    Business need {values.priority === 'Emergency' ? <b>*</b> : <small>Optional</small>}
                  </span>
                  <textarea
                    data-ds=""
                    required={values.priority === 'Emergency'}
                    rows={3}
                    value={values.businessNeed}
                    onChange={(e) => update('businessNeed', e.target.value)}
                    placeholder="Explain the purpose and expected benefit of this request"
                  />
                </label>
                <div className="non-catalogue-spec-help">
                  <div>
                    <h3>
                      Request specification help <small>Optional</small>
                    </h3>
                    <p>
                      Ask a responsible team member to clarify the technical requirements. You can
                      save this requisition as a draft while waiting.
                    </p>
                  </div>
                  <div className="non-catalogue-fields">
                    <label className="purchase-field">
                      <span>Send to</span>
                      <input
                        data-ds=""
                        value={values.sendTo}
                        onChange={(e) => update('sendTo', e.target.value)}
                        placeholder="Select a team or person"
                      />
                    </label>
                    <label className="purchase-field">
                      <span>Clarification note</span>
                      <textarea
                        data-ds=""
                        rows={2}
                        value={values.clarification}
                        onChange={(e) => update('clarification', e.target.value)}
                        placeholder="What do you need clarified?"
                      />
                    </label>
                  </div>
                  <div className="non-catalogue-clarification-action">
                    <button
                      className="purchase-button non-catalogue-send-clarification"
                      type="button"
                      onClick={() => {
                        if (!values.sendTo.trim() || !values.clarification.trim()) {
                          setClarificationNotice(
                            'Choose a team or person and enter a clarification note first.',
                          );
                          setClarificationSent(false);
                          return;
                        }
                        setClarificationSent(false);
                        setClarificationNotice(
                          'Clarification requests are not available here yet. No message was sent.',
                        );
                      }}
                    >
                      <LuSend size={15} />{' '}
                      {clarificationSent ? 'Clarification sent' : 'Send clarification'}
                    </button>
                    {clarificationNotice && (
                      <small
                        className={`non-catalogue-clarification-status${clarificationSent ? ' is-success' : ''}`}
                        role="status"
                      >
                        {clarificationNotice}
                      </small>
                    )}
                  </div>
                </div>
                <label className="non-catalogue-delegation-toggle">
                  <input
                    data-ds=""
                    type="checkbox"
                    checked={values.delegateTechnicalSpecifications}
                    onChange={(e) => {
                      update('delegateTechnicalSpecifications', e.target.checked);
                      if (!e.target.checked) setDelegateError('');
                    }}
                  />
                  <span>
                    <strong>Delegate technical specifications</strong>
                    <small>Assign a technical colleague to complete the item details.</small>
                  </span>
                </label>
                {values.delegateTechnicalSpecifications && (
                  <div className="non-catalogue-delegation-fields">
                    <label className="purchase-field">
                      <span>
                        Delegate <b>*</b>
                      </span>
                      <SearchableSelect
                        data-ds=""
                        required
                        value={values.delegate}
                        onChange={(e) => {
                          update('delegate', e.target.value);
                          setDelegateError('');
                        }}
                        aria-invalid={Boolean(delegateError)}
                        disabled={users.loading}
                      >
                        <option value="">
                          {users.loading ? 'Loading users…' : 'Select a colleague'}
                        </option>
                        {userOptions.map((user) => (
                          <option key={user.id} value={String(user.id)}>
                            {user.full_name || user.username}
                          </option>
                        ))}
                      </SearchableSelect>
                      {users.error && (
                        <small className="non-catalogue-error" role="alert">
                          Couldn't load users: {users.error}
                        </small>
                      )}
                      {delegateError && (
                        <small className="non-catalogue-error" role="alert">
                          {delegateError}
                        </small>
                      )}
                    </label>
                    <label className="purchase-field">
                      <span>
                        Note to delegate <small>Optional</small>
                      </span>
                      <textarea
                        data-ds=""
                        rows={2}
                        value={values.delegateNote}
                        onChange={(e) => update('delegateNote', e.target.value)}
                        placeholder="Add context or guidance for the delegate"
                      />
                    </label>
                    <div className="non-catalogue-delegation-status">
                      <span>Delegation status</span>
                      <b>{delegationStatus}</b>
                    </div>
                  </div>
                )}
              </SectionCard>
              <SectionCard
                step={4}
                title="Additional details"
                description="Add timing and any special instructions."
                hidden={step !== 4}
              >
                <div className="non-catalogue-fields">
                  <label className="purchase-field non-catalogue-field-wide">
                    <span>
                      Supporting documents{' '}
                      <small>
                        {ownerScoped
                          ? 'PDF, JPG or PNG. Up to 5 MB per file.'
                          : 'Optional: PDF, image, Word or Excel, max 5 MB per file'}
                      </small>
                    </span>
                    <input
                      data-ds=""
                      type="file"
                      multiple
                      accept={
                        ownerScoped
                          ? '.pdf,.png,.jpg,.jpeg'
                          : '.pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx'
                      }
                      onChange={(e) => {
                        addFiles(e.currentTarget.files);
                        e.currentTarget.value = '';
                      }}
                    />
                  </label>
                  {savedDocuments.length > 0 && (
                    <ul
                      className="non-catalogue-field-wide requisition-saved-files"
                      aria-label="Saved supporting documents"
                    >
                      {savedDocuments.map((file, index) => (
                        <li key={`${file.id}-${index}`}>{file.original_name}</li>
                      ))}
                    </ul>
                  )}
                  {files.length > 0 && (
                    <div className="non-catalogue-field-wide">
                      <AttachmentPreviewList
                        files={filePreviews}
                        onRemove={(index) =>
                          setFiles((current) => current.filter((_, i) => i !== index))
                        }
                      />
                    </div>
                  )}
                  <label className="purchase-field non-catalogue-field-wide">
                    <span>
                      Comments <small>Optional</small>
                    </span>
                    <textarea
                      data-ds=""
                      rows={3}
                      maxLength={1000}
                      value={values.comments}
                      onChange={(e) => update('comments', e.target.value)}
                      placeholder="Additional notes, preferred delivery location, or special instructions"
                    />
                    <small className="non-catalogue-character-count">
                      {values.comments.length}/1000
                    </small>
                  </label>
                </div>
              </SectionCard>
              <SectionCard
                step={5}
                title="Review & Submit"
                description="Check the request before sending it for review."
                hidden={step !== 5}
              >
                {[
                  {
                    title: 'Basic information',
                    target: 1,
                    entries: [
                      ['Title', values.title],
                      [forShop ? 'Shop' : 'School', values.campus],
                      ...(organisation?.section_name ? [['Section', organisation.section_name]] : []),
                      ['Category', values.category],
                      ['Priority', values.priority],
                      ['Request type', values.itemType],
                    ],
                  },
                  {
                    title: 'Items & services',
                    target: 2,
                    entries: [
                      ['Item or service', values.itemName],
                      ['Specifications', values.details],
                      ['Quantity', `${values.quantity} ${values.unit}`],
                      ...(forShop ? [] : [['Use', values.use === 'academic' ? 'Academic' : values.use === 'non_academic' ? 'Non-academic' : 'Not chosen']]),
                      ...(values.unitCost ? [['Estimated unit cost', `UGX ${values.unitCost}`]] : []),
                    ],
                  },
                  {
                    title: 'Justification',
                    target: 3,
                    entries: [
                      ['Business need', values.businessNeed],
                      ...(values.delegateTechnicalSpecifications
                        ? [
                            [
                              'Delegate',
                              userOptions.find((user) => String(user.id) === values.delegate)
                                ?.full_name || values.delegate,
                            ],
                            ['Delegation note', values.delegateNote],
                          ]
                        : []),
                    ],
                  },
                  {
                    title: 'Additional details',
                    target: 4,
                    entries: [
                      ['Required date', values.requiredBy || 'Not specified'],
                      ['Comments', values.comments || 'None'],
                      [
                        'Documents',
                        [
                          ...savedDocuments.map((file) => file.original_name),
                          ...files.map((file) => file.name),
                        ].join(', ') || 'None attached',
                      ],
                    ],
                  },
                ].map(({ title, target, entries }) => (
                  <section className="requisition-review-block" key={title}>
                    <div className="requisition-review-heading">
                      <h3>{title}</h3>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => changeStep(target)}
                        disabled={submissionState === 'submitted'}
                      >
                        Edit {title.toLowerCase()}
                      </Button>
                    </div>
                    <dl className="requisition-grid">
                      {entries.map(([label, value]) => (
                        <div key={label}>
                          <dt>{label}</dt>
                          <dd>{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                ))}
                {requestItems.length > 1 && (
                  <div className="requisition-review-block">
                    <h3>All requested items</h3>
                    <ul>
                      {requestItems.map((item, index) => (
                        <li key={index}>
                          {index === customItemIndex ? values.itemName : item.description} ·{' '}
                          {index === customItemIndex ? values.quantity : item.quantity}{' '}
                          {item.itemType}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </SectionCard>
            </fieldset>
            {notice && (
              <p
                className={`requisition-notice ${noticeKind}`}
                role={noticeKind === 'error' ? 'alert' : 'status'}
              >
                {notice}
              </p>
            )}
          </div>
          <footer className="requisition-form-actions">
            <Button variant="outline" className="requisition-cancel" onClick={requestClose}>
              Cancel
            </Button>
            <div className="requisition-action-buttons">
              <Button
                variant="outline"
                onClick={saveDraft}
                disabled={
                  savingDraft ||
                  submissionState === 'submitting' ||
                  submissionState === 'submitted' ||
                  !hasDestination ||
                  Boolean(organisationError)
                }
              >
                {savingDraft ? 'Saving…' : 'Save draft'}
              </Button>
              {step > 1 && submissionState !== 'submitted' && (
                <Button
                  variant="outline"
                  onClick={() => changeStep(step - 1)}
                  disabled={savingDraft || submissionState === 'submitting'}
                >
                  Back
                </Button>
              )}
              {submissionState === 'submitted' ? (
                <Button onClick={() => onSubmitted?.(savedDraftId ?? undefined)}>
                  View request
                </Button>
              ) : (
                <Button
                  type="submit"
                  disabled={
                    savingDraft ||
                    submissionState === 'submitting' ||
                    !hasDestination ||
                    Boolean(organisationError)
                  }
                >
                  {submissionState === 'submitting'
                    ? 'Submitting…'
                    : step < 5
                      ? step === 4
                        ? 'Review request'
                        : 'Next'
                      : values.delegateTechnicalSpecifications
                        ? 'Save and delegate'
                        : 'Submit for review'}
                </Button>
              )}
            </div>
          </footer>
        </form>
      </section>
    </div>,
    document.body,
  );
}
