import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { LuCalendarDays, LuFileText, LuPaperclip, LuSend, LuX } from 'react-icons/lu';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import { requisitionsApi, type DraftPayload } from '../../api/requisitions/requisitions.ts';
import '../../styles/department-head/createPurchaseRequest.css';
import '../../styles/department-head/nonCatalogueRequest.css';

type ItemType = 'Goods' | 'Services';
type FormValues = {
  title: string;
  campus: string;
  department: string;
  costCentre: string;
  category: string;
  priority: 'Normal' | 'High' | 'Emergency';
  itemType: ItemType | '';
  itemName: string;
  details: string;
  quantity: string;
  unit: string;
  unitCost: string;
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
  itemType?: ItemType;
};

type UserOption = { id: number; full_name: string; username: string; is_active: boolean };

const emptyForm: FormValues = {
  title: '', campus: '', department: '', costCentre: '', category: 'Other', priority: 'Normal',
  itemType: '', itemName: '', details: '', quantity: '1', unit: '', unitCost: '', businessNeed: '',
  sendTo: '', clarification: '', requiredBy: '', comments: '',
  delegateTechnicalSpecifications: false, delegate: '', delegateNote: '', delegationId: '',
};

interface NonCatalogueRequestFormProps {
  open: boolean;
  dark: boolean;
  onClose: () => void;
  onSubmitted?: (requestId?: number) => void;
  initialValues?: Partial<FormValues>;
  requestItems?: RequestItemSummary[];
  userName?: string;
  userRole?: string;
}

export function NonCatalogueRequestForm({ open, dark, onClose, onSubmitted, initialValues, requestItems = [], userName = 'General User', userRole = 'Requester' }: NonCatalogueRequestFormProps) {
  const [values, setValues] = useState<FormValues>(() => ({ ...emptyForm, ...initialValues }));
  const [submissionState, setSubmissionState] = useState<'idle' | 'submitting' | 'submitted' | 'error'>('idle');
  const [savedDraftId, setSavedDraftId] = useState<number | null>(null);
  const [delegationStatus, setDelegationStatus] = useState('Not requested');
  const [files, setFiles] = useState<File[]>([]);
  const [notice, setNotice] = useState('');
  const [noticeKind, setNoticeKind] = useState<'success' | 'error' | 'info'>('success');
  const [clarificationSent, setClarificationSent] = useState(false);
  const [clarificationNotice, setClarificationNotice] = useState('');
  const [delegateError, setDelegateError] = useState('');
  const campuses = useApiCollection<{ id: number; name: string; is_active: boolean }>('/api/campuses/', true, true);
  const departments = useApiCollection<{ id: number; name: string; campus: string; is_active: boolean }>('/api/departments/', true, true);
  const users = useApiCollection<UserOption>('/api/users/?is_active=true', true, true);
  const campusOptions = campuses.records.filter((campus) => campus.is_active);
  const departmentOptions = departments.records.filter(
    (department) => department.is_active && (!values.campus || department.campus === values.campus),
  );
  const userOptions = users.records.filter((user) => user.is_active);
  const customItemIndex = requestItems.findIndex((item) => item.source === 'Other (not in catalogue)');
  const hasUnsavedChanges = JSON.stringify(values) !== JSON.stringify({ ...emptyForm, ...initialValues }) || files.length > 0;

  function requestClose() {
    if (submissionState === 'submitting') return;
    if (submissionState !== 'submitted' && hasUnsavedChanges && !window.confirm('Discard your unsaved requisition changes?')) return;
    onClose();
  }

  useEffect(() => {
    if (open) {
      setValues({ ...emptyForm, ...initialValues });
      setSubmissionState('idle');
      setSavedDraftId(null);
      setNotice('');
      setFiles([]);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        requestClose();
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [open, values, files, initialValues, submissionState, onClose]);

  if (!open) return null;

  function update<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setNotice('');
  }

  function buildPayload(): DraftPayload {
    const items = requestItems.length
      ? requestItems.map((item, index) => {
          const isCustom = item.source === 'Other (not in catalogue)';
          return isCustom
            ? {
                custom_name: index === customItemIndex ? values.itemName.trim() || item.description : item.description,
                custom_details: index === customItemIndex ? values.details : item.customDetails,
                quantity: index === customItemIndex ? Number(values.quantity) || item.quantity : item.quantity,
                unit: index === customItemIndex ? values.unit : '',
                unit_price: index === customItemIndex ? Number(values.unitCost) || item.unitCost : item.unitCost,
                notes: values.comments,
              }
            : {
                catalogue_item: item.catalogueItemId,
                quantity: item.quantity,
                unit_price: item.unitCost,
                notes: item.customDetails,
              };
        }).filter((item) =>
          'catalogue_item' in item
            ? item.catalogue_item != null
            : Boolean(item.custom_name?.trim()),
        )
      : values.itemName.trim()
        ? [{
            custom_name: values.itemName.trim(),
            custom_details: values.details,
            quantity: Number(values.quantity) || 1,
            unit: values.unit,
            unit_price: Number(values.unitCost) || null,
            notes: values.comments,
          }]
        : [];
    const department = departmentOptions.find(
      (entry) => entry.name === values.department || String(entry.id) === values.department,
    );
    const requestType = values.itemType === 'Services' ? 'services' : 'goods';
    return {
      title: values.title.trim(),
      campus: values.campus,
      department: department?.id ?? null,
      cost_centre: values.costCentre,
      category: 'Other',
      justification: values.businessNeed,
      comments: values.comments,
      required_date: values.requiredBy || null,
      request_type: requestType,
      is_emergency: values.priority === 'Emergency',
      emergency_justification: values.priority === 'Emergency' ? values.businessNeed : '',
      is_non_catalogue: true,
      items,
    };
  }

  async function saveDraft() {
    try {
      if (!values.title.trim()) {
        setNotice('Enter a requisition title before saving the draft.');
        setNoticeKind('error');
        return;
      }
      const payload = buildPayload();
      const saved = savedDraftId
        ? await requisitionsApi.updateDraft(savedDraftId, payload, true)
        : await requisitionsApi.createDraft(payload, true);
      setSavedDraftId(saved.id);
      setNotice(`Draft REQ-${saved.id} saved to your requisitions.`);
      setNoticeKind('success');
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : 'The draft could not be saved. Please try again.');
      setNoticeKind('error');
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submissionState === 'submitting' || submissionState === 'submitted') return;
    const delegate = userOptions.find((user) => String(user.id) === values.delegate);
    if (values.delegateTechnicalSpecifications && !delegate) {
      setDelegateError('Select a delegate from the list before submitting.');
      return;
    }
    setDelegateError('');
    setSubmissionState('submitting');
    setNotice('Submitting requisition to Finance');
    setNoticeKind('info');
    try {
      if (!values.title.trim() || !values.department || !values.campus || !values.itemType || !values.businessNeed.trim()) {
        setNotice('Complete the title, campus, department, request type, and business need before submitting.');
        setNoticeKind('error');
        setSubmissionState('error');
        return;
      }
      const payload = buildPayload();
      const saved = savedDraftId
        ? await requisitionsApi.updateDraft(savedDraftId, payload, true)
        : await requisitionsApi.createDraft(payload, true);
      setSavedDraftId(saved.id);
      if (values.delegateTechnicalSpecifications && delegate) {
        await requisitionsApi.delegateDraft(saved.id, delegate.id, values.delegateNote.trim(), true);
        setDelegationStatus('Awaiting specifications');
        setNotice(`Draft REQ-${saved.id} saved. It will be sent to Finance after the delegate returns specifications.`);
        setNoticeKind('success');
        setSubmissionState('idle');
        return;
      }
      await requisitionsApi.submitDraft(saved.id, true);
      window.dispatchEvent(
        new CustomEvent('greenhill:records-changed', {
          detail: { path: '/api/requisitions/' },
        }),
      );
      setNotice(`Request REQ-${saved.id} was submitted to Finance for catalogue review.`);
      setNoticeKind('success');
      setSubmissionState('submitted');
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : 'The request could not be saved. Please try again.');
      setNoticeKind('error');
      setSubmissionState('error');
    }
  }

  function addFiles(selected: FileList | null) {
    const next = Array.from(selected ?? []);
    const oversized = next.find((file) => file.size > 10 * 1024 * 1024);
    if (oversized) {
      setNotice(`${oversized.name} is larger than the 10 MB limit.`);
      setNoticeKind('error');
      return;
    }
    setFiles((current) => [...current, ...next]);
  }

  return createPortal((
    <div className="non-catalogue-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) requestClose(); }}>
      <section className={`purchase-screen department-head-screen non-catalogue-dialog ${dark ? 'theme-dark' : 'theme-light'}`} role="dialog" aria-modal="true" aria-labelledby="non-catalogue-title">
        <header className="non-catalogue-dialog-header">
          <span className="non-catalogue-dialog-icon"><LuFileText size={20} /></span>
          <div><h1 id="non-catalogue-title">Create Requisition</h1><p>Request a non-catalogue good or service for Finance approval.</p></div>
          <div className="non-catalogue-dialog-user"><strong>{userName}</strong><small>{userRole}</small></div>
          <button type="button" className="non-catalogue-close" aria-label="Close form" onClick={requestClose}><LuX size={20} /></button>
        </header>

        <form className="non-catalogue-dialog-form" onSubmit={submit}>
          <div className="non-catalogue-dialog-scroll">
            <p className="non-catalogue-form-hint"><LuFileText size={15} /> Complete the request details below. This request will be routed to Finance for review.</p>

            <section className="non-catalogue-step-card">
              <div className="non-catalogue-step-heading"><span>1</span><div><h2>Basic information</h2><p>Tell us about your request.</p></div></div>
              <div className="non-catalogue-fields">
                <label className="purchase-field non-catalogue-field-wide"><span>Requisition title <b>*</b></span><input required value={values.title} onChange={(e) => update('title', e.target.value)} placeholder="e.g. ICT equipment for the new term" /></label>
                <label className="purchase-field"><span>Campus <b>*</b></span><select required value={values.campus} onChange={(e) => { update('campus', e.target.value); update('department', ''); }} disabled={campuses.loading}><option value="">{campuses.loading ? 'Loading campuses…' : 'Select campus'}</option>{campusOptions.map((campus) => <option key={campus.id} value={campus.name}>{campus.name}</option>)}</select>{campuses.error && <small className="non-catalogue-error" role="alert">Couldn't load campuses: {campuses.error}</small>}</label>
                <label className="purchase-field"><span>Department <b>*</b></span><select required value={departmentOptions.find((entry) => entry.name === values.department || String(entry.id) === values.department)?.name ?? ''} onChange={(e) => update('department', e.target.value)} disabled={!values.campus || departments.loading}><option value="">{!values.campus ? 'Select a campus first' : 'Select department'}</option>{departmentOptions.map((department) => <option key={department.id} value={department.name}>{department.name}</option>)}</select>{departments.error && <small className="non-catalogue-error" role="alert">Couldn't load departments: {departments.error}</small>}</label>
                <label className="purchase-field"><span>Cost centre</span><input value={values.costCentre} onChange={(e) => update('costCentre', e.target.value)} placeholder="Enter cost centre code or name" /></label>
                <label className="purchase-field"><span>Category <b>*</b></span><input required value={values.category} onChange={(e) => update('category', e.target.value)} /></label>
                <label className="purchase-field"><span>Priority</span><select value={values.priority} onChange={(e) => update('priority', e.target.value as FormValues['priority'])}><option>Normal</option><option>High</option><option>Emergency</option></select></label>
                <label className="non-catalogue-emergency"><input type="checkbox" checked={values.priority === 'Emergency'} onChange={(e) => update('priority', e.target.checked ? 'Emergency' : 'Normal')} /><span><strong>Emergency request</strong><small>Requires urgent review</small></span></label>
              </div>
            </section>

            <section className="non-catalogue-step-card">
              <div className="non-catalogue-step-heading"><span>2</span><div><h2>Request type &amp; items</h2><p>Choose goods or services and enter the custom item details.</p></div></div>
              <fieldset className="non-catalogue-request-types"><legend>Request type <b>*</b></legend>
                {(['Goods', 'Services'] as const).map((type) => <label className={`non-catalogue-type-option${values.itemType === type ? ' is-selected' : ''}`} key={type}><input type="radio" name="itemType" required checked={values.itemType === type} onChange={() => update('itemType', type)} /><span><strong>{type}</strong><small>{type === 'Goods' ? 'Equipment, supplies and materials' : 'Repairs, maintenance and expertise'}</small></span></label>)}
              </fieldset>
              <div className="non-catalogue-fields">
                <label className="purchase-field"><span>Item or service name <b>*</b></span><input required value={values.itemName} onChange={(e) => update('itemName', e.target.value)} placeholder="Enter item name" /></label>
                <label className="purchase-field"><span>Quantity <b>*</b></span><input required type="number" min="1" step="1" value={values.quantity} onChange={(e) => update('quantity', e.target.value)} /></label>
                <label className="purchase-field non-catalogue-field-wide"><span>Custom details / specifications <b>*</b></span><textarea required rows={3} value={values.details} onChange={(e) => update('details', e.target.value)} placeholder="Describe the item, required specifications, or service scope" /></label>
                <label className="purchase-field"><span>Unit of measure <b>*</b></span><input required value={values.unit} onChange={(e) => update('unit', e.target.value)} placeholder="e.g. pieces, boxes, hours" /></label>
                <label className="purchase-field"><span>Estimated unit cost (UGX) <b>*</b></span><input required type="number" min="1" step="1" value={values.unitCost} onChange={(e) => update('unitCost', e.target.value)} placeholder="Enter estimated cost" /></label>
              </div>
              {requestItems.length > 0 && <div className="non-catalogue-request-items" aria-label="All items included in this request">
                <strong>Items included in this request</strong>
                <ul>{requestItems.map((item, index) => {
                  const isCustomItem = item.source === 'Other (not in catalogue)' && index === customItemIndex;
                  const name = isCustomItem ? values.itemName : item.description;
                  const quantity = isCustomItem ? Number(values.quantity) : item.quantity;
                  const cost = isCustomItem ? Number(values.unitCost) : item.unitCost;
                  return <li key={`${item.source}-${index}`}><span>{name || (isCustomItem ? 'Custom item' : 'Catalogue item')} {isCustomItem && <small>Non-catalogue</small>}</span><span>Qty {quantity} · UGX {(cost * quantity).toLocaleString('en-UG')}</span></li>;
                })}</ul>
              </div>}
              <div className="non-catalogue-estimated-total"><strong>Estimated total</strong><strong>UGX {(Number(values.quantity || 0) * Number(values.unitCost || 0)).toLocaleString('en-UG')}</strong></div>
              <small className="non-catalogue-muted">The final budget validation is completed during the approval workflow.</small>
            </section>

            <section className="non-catalogue-step-card">
              <div className="non-catalogue-step-heading"><span>3</span><div><h2>Justification</h2><p>Explain why this request is needed.</p></div></div>
              <label className="purchase-field"><span>Business need <b>*</b></span><textarea required rows={3} value={values.businessNeed} onChange={(e) => update('businessNeed', e.target.value)} placeholder="Explain the purpose and expected benefit of this request" /></label>
              <div className="non-catalogue-spec-help">
                <div><h3>Request specification help <small>Optional</small></h3><p>Ask a responsible team member to clarify the technical requirements. You can save this requisition as a draft while waiting.</p></div>
                <div className="non-catalogue-fields">
                  <label className="purchase-field"><span>Send to</span><input value={values.sendTo} onChange={(e) => update('sendTo', e.target.value)} placeholder="Select a team or person" /></label>
                  <label className="purchase-field"><span>Clarification note</span><textarea rows={2} value={values.clarification} onChange={(e) => update('clarification', e.target.value)} placeholder="What do you need clarified?" /></label>
                </div>
                <div className="non-catalogue-clarification-action">
                  <button className="purchase-button non-catalogue-send-clarification" type="button" onClick={() => {
                    if (!values.sendTo.trim() || !values.clarification.trim()) {
                      setClarificationNotice('Choose a team or person and enter a clarification note first.');
                      setClarificationSent(false);
                      return;
                    }
                    setClarificationSent(false);
                    setClarificationNotice('Clarification requests cannot be sent because the backend endpoint is unavailable.');
                  }}><LuSend size={15} /> {clarificationSent ? 'Clarification sent' : 'Send clarification'}</button>
                  {clarificationNotice && <small className={`non-catalogue-clarification-status${clarificationSent ? ' is-success' : ''}`} role="status">{clarificationNotice}</small>}
                </div>
              </div>
              <label className="non-catalogue-delegation-toggle">
                <input type="checkbox" checked={values.delegateTechnicalSpecifications} onChange={(e) => {
                  update('delegateTechnicalSpecifications', e.target.checked);
                  if (!e.target.checked) setDelegateError('');
                }} />
                <span><strong>Delegate technical specifications</strong><small>Assign a technical colleague to complete the item details.</small></span>
              </label>
              {values.delegateTechnicalSpecifications && <div className="non-catalogue-delegation-fields">
                <label className="purchase-field"><span>Delegate <b>*</b></span><select required value={values.delegate} onChange={(e) => { update('delegate', e.target.value); setDelegateError(''); }} aria-invalid={Boolean(delegateError)} disabled={users.loading}><option value="">{users.loading ? 'Loading users…' : 'Select a colleague'}</option>{userOptions.map((user) => <option key={user.id} value={String(user.id)}>{user.full_name || user.username}</option>)}</select>{users.error && <small className="non-catalogue-error" role="alert">Couldn't load users: {users.error}</small>}{delegateError && <small className="non-catalogue-error" role="alert">{delegateError}</small>}</label>
                <label className="purchase-field"><span>Note to delegate <small>Optional</small></span><textarea rows={2} value={values.delegateNote} onChange={(e) => update('delegateNote', e.target.value)} placeholder="Add context or guidance for the delegate" /></label>
                <div className="non-catalogue-delegation-status"><span>Delegation status</span><b>{delegationStatus}</b></div>
              </div>}
            </section>

            <section className="non-catalogue-step-card">
              <div className="non-catalogue-step-heading"><span>4</span><div><h2>Additional details</h2><p>Add timing and any special instructions.</p></div></div>
              <div className="non-catalogue-fields">
                {values.priority === 'Emergency' && <label className="purchase-field non-catalogue-field-wide"><span>Required delivery / service date <b>*</b></span><input required type="date" value={values.requiredBy} onChange={(e) => update('requiredBy', e.target.value)} /><LuCalendarDays className="non-catalogue-date-icon" size={15} /></label>}
                <label className="purchase-field non-catalogue-field-wide"><span>Supporting documents <small>Optional, max 10 MB per file</small></span><input type="file" multiple onChange={(e) => addFiles(e.currentTarget.files)} />{files.length > 0 && <ul className="non-catalogue-file-list">{files.map((file, index) => <li key={`${file.name}-${index}`}><LuPaperclip size={13} /> {file.name} <button type="button" aria-label={`Remove ${file.name}`} onClick={() => setFiles((current) => current.filter((_, i) => i !== index))}><LuX size={13} /></button></li>)}</ul>}</label>
                <label className="purchase-field non-catalogue-field-wide"><span>Comments <small>Optional</small></span><textarea rows={3} maxLength={1000} value={values.comments} onChange={(e) => update('comments', e.target.value)} placeholder="Additional notes, preferred delivery location, or special instructions" /><small className="non-catalogue-character-count">{values.comments.length}/1000</small></label>
              </div>
            </section>
            {notice && <p className={`non-catalogue-notice ${noticeKind}`} role={noticeKind === 'error' ? 'alert' : 'status'}>{notice}</p>}
          </div>
          <footer className="non-catalogue-dialog-actions">
            <button className="purchase-button purchase-button-outline" type="button" onClick={requestClose}>Cancel</button>
            <button className="purchase-button purchase-button-outline" type="button" onClick={saveDraft}>Save as Draft</button>
            {submissionState === 'submitted' ? (
              <button className="purchase-button purchase-button-primary" type="button" onClick={() => onSubmitted?.(savedDraftId ?? undefined)}>View Request</button>
            ) : (
              <button className="purchase-button purchase-button-primary" type="submit" disabled={submissionState === 'submitting'}>
                <LuSend size={14} /> {submissionState === 'submitting' ? 'Submitting' : submissionState === 'error' ? 'Try again' : 'Submit for Finance approval'}
              </button>
            )}
          </footer>
        </form>
      </section>
    </div>
  ), document.body);
}
