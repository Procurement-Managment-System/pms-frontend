import { useState, type FormEvent } from 'react';
import { useApiCollection } from '../../hooks/useApiCollection';
import {
  LuArrowLeft,
  LuBell,
  LuCalendarDays,
  LuCircleCheck,
  LuClipboardList,
  LuFileText,
  LuLayoutDashboard,
  LuSend,
  LuShoppingCart,
  LuX,
} from 'react-icons/lu';
import logo from '../../assets/greenhill-mark.svg';
import brandMark from '../../assets/logo.png';
import '../../styles/createPurchaseRequest.css';
import '../../styles/nonCatalogueRequest.css';

type CatalogueChoice = '' | 'catalogue' | 'other';
type RequestFields = {
  itemType: CatalogueChoice;
  itemName: string;
  itemCategory: '' | 'Goods' | 'Service';
  details: string;
  brandModel: string;
  department: string;
  quantity: string;
  unitOfMeasure: string;
  unitCost: string;
  requiredBy: string;
  deliveryLocation: string;
  supplierSuggestion: string;
  businessNeed: string;
};
type CatalogueItem = { id: string; name: string; description: string; category: string; type: 'Goods' | 'Service'; status: string; code: string };
type RequestErrors = Partial<Record<keyof RequestFields | 'catalogueItems', string>>;
type SubmissionStatus = 'idle' | 'loading' | 'error' | 'submitted' | 'pendingFinance';

const initialFields: RequestFields = {
  itemType: '', itemName: '', itemCategory: '', details: '', brandModel: '', department: '', quantity: '', unitOfMeasure: '', unitCost: '', requiredBy: '', deliveryLocation: '', supplierSuggestion: '', businessNeed: '',
};
const departments = ['Clinical services', 'Finance', 'Information technology', 'Administration'];

function formatUGX(value: number) {
  return new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 }).format(value);
}

function validate(fields: RequestFields, catalogueQuantities: Record<string, string>): RequestErrors {
  const errors: RequestErrors = {};
  if (!fields.itemType) {
    errors.itemType = 'Choose catalogue or non-catalogue.';
    return errors;
  }
  if (fields.itemType === 'catalogue') return errors;
  if (!fields.itemName.trim()) errors.itemName = 'Enter the item or service name.';
  if (!fields.itemCategory) errors.itemCategory = 'Choose whether this request is for goods or a service.';
  if (!fields.details.trim()) errors.details = 'Enter the custom item details or specifications.';
  if (!fields.department) errors.department = 'Select a department.';
  if (!fields.quantity || !Number.isInteger(Number(fields.quantity)) || Number(fields.quantity) <= 0) errors.quantity = 'Enter a whole quantity greater than zero.';
  if (!fields.unitOfMeasure.trim()) errors.unitOfMeasure = 'Enter the unit of measure.';
  if (!fields.unitCost || !Number.isFinite(Number(fields.unitCost)) || Number(fields.unitCost) <= 0) errors.unitCost = 'Enter a valid estimated unit cost greater than zero.';
  if (!fields.requiredBy) errors.requiredBy = 'Select when the item is required.';
  if (!fields.businessNeed.trim()) errors.businessNeed = 'Explain why this item or service is needed.';
  if (Object.entries(catalogueQuantities).some(([, quantity]) => !Number.isInteger(Number(quantity)) || Number(quantity) <= 0)) {
    errors.catalogueItems = 'Each selected catalogue item must have a whole quantity greater than zero.';
  }
  return errors;
}

interface NonCatalogueRequestPageProps {
  userName?: string;
  userRole?: string;
  homePath?: string;
  createRequestPath?: string;
}

export function NonCatalogueRequestPage({
  userName = 'General User',
  userRole = 'Requester',
  homePath = '/department-head',
  createRequestPath = '/department-head?view=create',
}: NonCatalogueRequestPageProps = {}) {
  const catalogueApi = useApiCollection<CatalogueItem>('/api/frontend/catalogue/');
  const catalogueItems = catalogueApi.records.filter((item) => item.status === 'Approved');
  const [dark, setDark] = useState(() => window.localStorage.getItem('greenhill.pms.theme') !== 'light');
  const [fields, setFields] = useState<RequestFields>(initialFields);
  const [catalogueQuantities, setCatalogueQuantities] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<RequestErrors>({});
  const [attempted, setAttempted] = useState(false);
  const [notice, setNotice] = useState('');
  const [status, setStatus] = useState<SubmissionStatus>('idle');
  const selectedCatalogueItems = catalogueItems.filter((item) => catalogueQuantities[item.id] !== undefined);
  const total = Number(fields.quantity || 0) * Number(fields.unitCost || 0);

  function change<K extends keyof RequestFields>(key: K, value: RequestFields[K]) {
    const next = { ...fields, [key]: value };
    setFields(next);
    setNotice('');
    if (status === 'submitted' || status === 'pendingFinance') setStatus('idle');
    if (attempted) setErrors(validate(next, catalogueQuantities));
  }

  function toggleTheme() {
    setDark((current) => {
      const next = !current;
      window.localStorage.setItem('greenhill.pms.theme', next ? 'dark' : 'light');
      return next;
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttempted(true);
    const nextErrors = validate(fields, catalogueQuantities);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      setStatus('error');
      setNotice('Complete the required fields before submitting.');
      return;
    }
    setStatus('loading');
    setNotice('Submitting request…');
    const request = {
      id: `NCR-${Date.now().toString().slice(-6)}`,
      ...fields,
      catalogueItems: selectedCatalogueItems.map((item) => ({
        id: item.id,
        code: item.code,
        name: item.name,
        quantity: Number(catalogueQuantities[item.id]),
      })),
      total,
      status: 'Pending Finance Approval',
      submittedAt: new Date().toISOString(),
    };
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 0));
      const storageKey = 'greenhill.non-catalogue-requests';
      const stored = JSON.parse(window.localStorage.getItem(storageKey) || '[]') as unknown;
      const saved = Array.isArray(stored) ? stored : [];
      window.localStorage.setItem(storageKey, JSON.stringify([request, ...saved]));
      setStatus('submitted');
      setNotice(`Request ${request.id} was submitted in this preview and is pending Finance approval.`);
      window.setTimeout(() => setStatus((current) => current === 'submitted' ? 'pendingFinance' : current), 900);
    } catch {
      setStatus('error');
      setNotice('The request could not be saved in this browser. Please try again.');
    }
  }

  function changeCatalogueQuantity(id: string, quantity: string) {
    const next = { ...catalogueQuantities };
    if (quantity === '') delete next[id];
    else next[id] = quantity;
    setCatalogueQuantities(next);
    if (attempted) setErrors(validate(fields, next));
    setNotice('');
    setStatus('idle');
  }

  function fieldError(key: keyof RequestFields) {
    return errors[key] ? <small className="non-catalogue-error" id={`${key}-error`}>{errors[key]}</small> : null;
  }

  return (
    <div className={`purchase-screen department-head-screen non-catalogue-screen ${dark ? 'theme-dark' : 'theme-light'}`}>
      <aside className="purchase-sidebar">
        <button className="purchase-brand" type="button" onClick={() => { window.location.href = homePath; }}>
          <img src={logo} alt="" /><span><strong>GreenHill PMS</strong><small>Smarter Procurement.</small></span>
        </button>
        <nav aria-label="Requester navigation">
          <div className="purchase-nav-group">
            <p className="purchase-nav-label">MAIN</p>
            <button className="purchase-nav-item" type="button" onClick={() => { window.location.href = homePath; }}><LuLayoutDashboard size={16} aria-hidden="true" /><span>Overview</span></button>
            <button className="purchase-nav-item" type="button" onClick={() => { window.location.href = homePath; }}><LuClipboardList size={16} aria-hidden="true" /><span>Purchase Requests</span></button>
            <button className="purchase-nav-item is-current" type="button" aria-current="page"><LuFileText size={16} aria-hidden="true" /><span>Non-Catalogue Request</span></button>
            <button className="purchase-nav-item" type="button"><LuShoppingCart size={16} aria-hidden="true" /><span>Purchase Orders</span></button>
          </div>
          <div className="purchase-nav-group">
            <p className="purchase-nav-label">WORKSPACE</p>
            <button className="purchase-nav-item" type="button"><LuCalendarDays size={16} aria-hidden="true" /><span>Budgets</span></button>
            <button className="purchase-theme-setting" type="button" aria-label={`Dark Mode. Switch to ${dark ? 'light' : 'dark'} mode`} aria-pressed={dark} onClick={toggleTheme}>
              <span>{dark ? 'Dark Mode' : 'Light Mode'}</span><span className={`purchase-mode-switch${dark ? ' is-on' : ''}`} aria-hidden="true"><i /></span>
            </button>
          </div>
        </nav>
        <div className="purchase-sidebar-footer"><div className="purchase-profile"><span className="purchase-avatar">{userName.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</span><span><strong>{userName}</strong><small>{userRole}</small></span></div></div>
      </aside>

      <div className="purchase-content">
        <header className="purchase-topbar">
          <div className="non-catalogue-top-context">GreenHill Procurement <span>•</span> New request</div>
          <button className="purchase-bell" type="button" aria-label="Notifications"><LuBell size={18} /><i /></button>
          <div className="purchase-top-profile"><span className="purchase-avatar purchase-avatar-brand"><img src={brandMark} alt="" /></span><span><strong>{userName}</strong><small>{userRole}</small></span></div>
        </header>

        <main className="purchase-main non-catalogue-main">
          <div className="purchase-heading">
            <div>
              <div className="non-catalogue-heading-actions">
                <button className="purchase-back-link" type="button" onClick={() => { window.location.href = createRequestPath; }}><LuArrowLeft size={14} aria-hidden="true" /> Back to Create Purchase Request</button>
                <button className="purchase-button purchase-button-outline" type="button" onClick={() => { window.location.href = homePath; }}><LuX size={14} aria-hidden="true" /> Exit form</button>
              </div>
              <h1>Non-Catalogue Item Request</h1>
              <p>Request a custom item or service that is not available in the catalogue.</p>
            </div>
          </div>

          {notice && <p className={`purchase-notice ${status === 'submitted' || status === 'pendingFinance' ? 'success' : status === 'loading' ? 'info' : 'error'}`} role={status === 'error' ? 'alert' : 'status'}>{status === 'submitted' || status === 'pendingFinance' ? <LuCircleCheck size={16} aria-hidden="true" /> : null}{notice}</p>}

          <form className="non-catalogue-layout" noValidate onSubmit={submit}>
            <div className="non-catalogue-form-column">
              <section className="purchase-card">
                <div className="purchase-card-heading"><h2>Item selection</h2><p>Choose “Other” when the item or service is not in the catalogue.</p></div>
                <div className="purchase-card-body">
                  <label className="purchase-field">
                    <span>What are you requesting? <b>*</b></span>
                    <div className="non-catalogue-choice-list" role="radiogroup" aria-label="Request catalogue type" aria-describedby={errors.itemType ? 'itemType-error' : undefined}>
                      <label className={`non-catalogue-choice${fields.itemType === 'catalogue' ? ' is-selected' : ''}`}>
                        <input type="radio" name="catalogueChoice" value="catalogue" checked={fields.itemType === 'catalogue'} onChange={() => change('itemType', 'catalogue')} />
                        <span><strong>Catalogue item</strong><small>Choose an item that is already listed in the catalogue.</small></span>
                      </label>
                      <label className={`non-catalogue-choice${fields.itemType === 'other' ? ' is-selected' : ''}`}>
                        <input type="radio" name="catalogueChoice" value="other" checked={fields.itemType === 'other'} onChange={() => change('itemType', 'other')} />
                        <span><strong>Other — not in the catalogue</strong><small>Enter custom item or service details for Finance review.</small></span>
                      </label>
                    </div>
                    {fieldError('itemType')}
                    {fields.itemType === 'catalogue' && <div className="non-catalogue-catalogue-continue"><p>Catalogue requests continue in the existing Create Purchase Request form.</p><button className="purchase-button purchase-button-primary" type="button" onClick={() => { window.location.href = createRequestPath; }}>Continue to catalogue request</button></div>}
                  </label>
                </div>
              </section>

              {fields.itemType === 'other' && <>
                <section className="purchase-card">
                  <div className="purchase-card-heading"><h2>Catalogue items in this request <span className="non-catalogue-optional">Optional</span></h2><p>Add any catalogue items that should be submitted alongside the custom item.</p></div>
                  <div className="purchase-card-body non-catalogue-catalogue-list">
                    {catalogueApi.loading && <p className="non-catalogue-api-state" role="status">Loading catalogue items…</p>}
                    {!catalogueApi.loading && catalogueApi.error && <p className="non-catalogue-api-state is-error" role="alert">Catalogue items could not be loaded: {catalogueApi.error}</p>}
                    {!catalogueApi.loading && !catalogueApi.error && catalogueItems.length === 0 && <p className="non-catalogue-api-state">No approved catalogue items are currently available.</p>}
                    {catalogueItems.map((item) => (
                      <label className="non-catalogue-catalogue-item" key={item.id}>
                        <input type="checkbox" checked={catalogueQuantities[item.id] !== undefined} onChange={(event) => changeCatalogueQuantity(item.id, event.target.checked ? '1' : '')} />
                        <span className="non-catalogue-catalogue-copy"><strong>{item.name}</strong><small>{item.code} · {item.category} · {item.type}</small></span>
                        {catalogueQuantities[item.id] !== undefined && <input className="non-catalogue-catalogue-quantity" aria-label={`Quantity for ${item.name}`} type="number" min="1" step="1" value={catalogueQuantities[item.id]} onChange={(event) => changeCatalogueQuantity(item.id, event.target.value)} />}
                      </label>
                    ))}
                    {errors.catalogueItems && <small className="non-catalogue-error">{errors.catalogueItems}</small>}
                  </div>
                </section>
                <section className="purchase-card">
                  <div className="purchase-card-heading"><h2>Custom item details</h2><p>Provide enough information for Finance to review the request.</p></div>
                  <div className="purchase-card-body non-catalogue-fields">
                    <label className="purchase-field"><span>Item or service name <b>*</b></span><input value={fields.itemName} onChange={(event) => change('itemName', event.target.value)} placeholder="Enter the item or service name" aria-invalid={Boolean(errors.itemName)} aria-describedby={errors.itemName ? 'itemName-error' : undefined} />{fieldError('itemName')}</label>
                    <label className="purchase-field"><span>Request type <b>*</b></span><select value={fields.itemCategory} onChange={(event) => change('itemCategory', event.target.value as RequestFields['itemCategory'])} aria-invalid={Boolean(errors.itemCategory)} aria-describedby={errors.itemCategory ? 'itemCategory-error' : undefined}><option value="">Select goods or services</option><option value="Goods">Goods</option><option value="Service">Services</option></select>{fieldError('itemCategory')}</label>
                    <label className="purchase-field non-catalogue-field-wide"><span>Custom details / specifications <b>*</b></span><textarea rows={4} value={fields.details} onChange={(event) => change('details', event.target.value)} placeholder="Describe the item, required specifications, or service scope" aria-invalid={Boolean(errors.details)} aria-describedby={errors.details ? 'details-error' : undefined} />{fieldError('details')}</label>
                    <label className="purchase-field"><span>Brand, model or reference <small>Optional</small></span><input value={fields.brandModel} onChange={(event) => change('brandModel', event.target.value)} placeholder="Add a preferred brand or model, if known" /></label>
                    <label className="purchase-field"><span>Department <b>*</b></span><select value={fields.department} onChange={(event) => change('department', event.target.value)} aria-invalid={Boolean(errors.department)} aria-describedby={errors.department ? 'department-error' : undefined}><option value="">Select department</option>{departments.map((department) => <option key={department}>{department}</option>)}</select>{fieldError('department')}</label>
                    <label className="purchase-field"><span>Quantity <b>*</b></span><input type="number" min="1" step="1" value={fields.quantity} onChange={(event) => change('quantity', event.target.value)} placeholder="e.g. 1" aria-invalid={Boolean(errors.quantity)} aria-describedby={errors.quantity ? 'quantity-error' : undefined} />{fieldError('quantity')}</label>
                    <label className="purchase-field"><span>Unit of measure <b>*</b></span><input value={fields.unitOfMeasure} onChange={(event) => change('unitOfMeasure', event.target.value)} placeholder="e.g. pieces, boxes, hours" aria-invalid={Boolean(errors.unitOfMeasure)} aria-describedby={errors.unitOfMeasure ? 'unitOfMeasure-error' : undefined} />{fieldError('unitOfMeasure')}</label>
                    <label className="purchase-field"><span>Estimated unit cost (UGX) <b>*</b></span><input type="number" min="0.01" step="0.01" value={fields.unitCost} onChange={(event) => change('unitCost', event.target.value)} placeholder="e.g. 250000" aria-invalid={Boolean(errors.unitCost)} aria-describedby={errors.unitCost ? 'unitCost-error' : undefined} />{fieldError('unitCost')}</label>
                    <label className="purchase-field"><span>Required by <b>*</b></span><input type="date" value={fields.requiredBy} onChange={(event) => change('requiredBy', event.target.value)} aria-invalid={Boolean(errors.requiredBy)} aria-describedby={errors.requiredBy ? 'requiredBy-error' : undefined} />{fieldError('requiredBy')}</label>
                    <label className="purchase-field"><span>Delivery location <small>Optional</small></span><input value={fields.deliveryLocation} onChange={(event) => change('deliveryLocation', event.target.value)} placeholder="Campus, building or room" /></label>
                    <label className="purchase-field"><span>Suggested supplier <small>Optional</small></span><input value={fields.supplierSuggestion} onChange={(event) => change('supplierSuggestion', event.target.value)} placeholder="Supplier name, if known" /></label>
                    <label className="purchase-field non-catalogue-field-wide"><span>Business need <b>*</b></span><textarea rows={3} value={fields.businessNeed} onChange={(event) => change('businessNeed', event.target.value)} placeholder="Explain why this item or service is needed" aria-invalid={Boolean(errors.businessNeed)} aria-describedby={errors.businessNeed ? 'businessNeed-error' : undefined} />{fieldError('businessNeed')}</label>
                  </div>
                </section>
                <section className="purchase-card non-catalogue-total-card"><div><h2>Estimated custom item total</h2><p>Catalogue item prices are not available in the current catalogue feed.</p></div><strong>{formatUGX(total)}</strong></section>
              </>}
            </div>

            <aside className="purchase-review-card non-catalogue-review">
              <div className="purchase-review-heading"><h2>Review workflow</h2><p>Non-catalogue requests start with Finance review.</p></div>
              <dl className="purchase-summary-list">
                <div><dt>Request type</dt><dd>{fields.itemType === 'other' ? 'Non-catalogue item' : fields.itemType === 'catalogue' ? 'Catalogue item' : 'Not selected'}</dd></div>
                <div><dt>Catalogue items</dt><dd>{selectedCatalogueItems.length}</dd></div>
                <div><dt>Department</dt><dd>{fields.department || 'Not selected'}</dd></div>
                <div><dt>Next review</dt><dd>Finance</dd></div>
                <div><dt>Estimated total</dt><dd>{formatUGX(total)}</dd></div>
                {(status === 'submitted' || status === 'pendingFinance') && <div><dt>Status</dt><dd>{status === 'submitted' ? 'Submitted' : 'Pending Finance Approval'}</dd></div>}
              </dl>
              {(fields.itemName.trim() || selectedCatalogueItems.length > 0) && <ul className="non-catalogue-selected-items" aria-label="Items in this request">
                {fields.itemName.trim() && <li><span>{fields.itemName} · Non-catalogue</span><span>× {fields.quantity || 0} {fields.unitOfMeasure}</span></li>}
                {selectedCatalogueItems.map((item) => <li key={item.id}><span>{item.name} · {item.code}</span><span>× {catalogueQuantities[item.id]}</span></li>)}
              </ul>}
              {fields.itemType === 'other' && <>
                <div className="purchase-approval-route"><strong>APPROVAL ROUTE</strong><span>1. Submit custom item details</span><span>2. Finance budget review</span><span>3. Further approval if required</span></div>
                <p className="non-catalogue-preview-note">Preview only: Finance submission will be connected by the backend team.</p>
                <button className="purchase-button purchase-button-primary" type="submit" disabled={status === 'loading'}>{status === 'loading' ? <><span className="non-catalogue-spinner" aria-hidden="true" /> Submitting…</> : <><LuSend size={14} aria-hidden="true" /> Submit for Finance Approval</>}</button>
              </>}
            </aside>
          </form>
          <footer className="non-catalogue-footer">Greenhill Schools <span>Procurement Management System</span></footer>
        </main>
      </div>
    </div>
  );
}
