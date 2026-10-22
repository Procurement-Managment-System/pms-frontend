import { DepartmentHeadSidebar } from '../components/department-head/DepartmentHeadSidebar.tsx';
import { DepartmentHeadRolePreview } from '../components/department-head/DepartmentHeadRolePreview.tsx';
import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  delegationUsers,
  loadDelegations,
  saveDelegations,
  type DelegatedSpecificationRequest,
} from '../utils/delegationStore.ts';
import { useApiCollection } from '../hooks/useApiCollection.ts';
import { NonCatalogueRequestForm } from '../components/department-head/NonCatalogueRequestForm.tsx';
import {
  LuBell,
  LuArrowLeft,
  LuCalendarDays,
  LuChevronDown,
  LuCircleCheck,
  LuFileText,
  LuPaperclip,
  LuPlus,
  LuSend,
  LuTrash2,
} from 'react-icons/lu';
import '../styles/department-head/createPurchaseRequest.css';

type RequestType = 'Standard' | 'Emergency';

interface RequestItem {
  id: string;
  catalogueItemId: string;
  source: 'Catalogue' | 'Other (not in catalogue)';
  description: string;
  customDetails: string;
  quantity: number;
  unitCost: number;
}

interface RequestAttachment {
  name: string;
  size: number;
}

interface RequestDraft {
  requestType: RequestType;
  title: string;
  department: string;
  requiredBy: string;
  businessNeed: string;
  items: RequestItem[];
  budgetCode: string;
  costCentre: string;
  attachments: RequestAttachment[];
  emergencyJustification: string;
  delegateTechnicalSpecifications: boolean;
  delegate: string;
  delegateNote: string;
  delegationId: string;
  delegateStatus: 'Not requested' | 'Awaiting specifications' | 'Completed';
}

const draftStorageKey = 'greenhill.create-purchase-request.draft';
const emptyDraft: RequestDraft = {
  requestType: 'Standard',
  title: '',
  department: '',
  requiredBy: '',
  businessNeed: '',
  items: [
    {
      id: 'item-1',
      catalogueItemId: '',
      source: 'Catalogue',
      description: '',
      customDetails: '',
      quantity: 0,
      unitCost: 0,
    },
  ],
  budgetCode: '',
  costCentre: '',
  attachments: [],
  emergencyJustification: '',
  delegateTechnicalSpecifications: false,
  delegate: '',
  delegateNote: '',
  delegationId: '',
  delegateStatus: 'Not requested',
};

function loadSavedDraft(): RequestDraft {
  if (typeof window === 'undefined') return emptyDraft;
  try {
    const saved = window.localStorage.getItem(draftStorageKey);
    if (!saved) return emptyDraft;
    const parsed = JSON.parse(saved) as Partial<RequestDraft>;
    return {
      ...emptyDraft,
      ...parsed,
      items: (Array.isArray(parsed.items) ? parsed.items : emptyDraft.items).map((item) => ({
        ...item,
        catalogueItemId: item.catalogueItemId ?? '',
        source: item.source ?? 'Catalogue',
        customDetails: item.customDetails ?? '',
      })),
    };
  } catch {
    return emptyDraft;
  }
}

function money(value: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'UGX',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

function fileSize(bytes: number) {
  return bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function CreatePurchaseRequestPage({
  startFresh = false,
  onNavigate,
  dark,
  toggleTheme,
}: {
  startFresh?: boolean;
  onNavigate: (page: string) => void;
  dark: boolean;
  toggleTheme: () => void;
}) {
  const [draft, setDraft] = useState<RequestDraft>(() =>
    startFresh ? emptyDraft : loadSavedDraft(),
  );
  const [notice, setNotice] = useState('');
  const [noticeKind, setNoticeKind] = useState<'success' | 'error' | 'info'>('info');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [nonCatalogueFormOpen, setNonCatalogueFormOpen] = useState(false);
  const [budgetCheckAttempted, setBudgetCheckAttempted] = useState(false);
  const [search, setSearch] = useState('');
  const catalogueApi = useApiCollection<{
    id: string;
    name: string;
    description: string;
    code: string;
    status: string;
  }>('/api/frontend/catalogue/');
  const catalogueItems = catalogueApi.records.filter((item) => item.status === 'Approved');
  const total = useMemo(
    () => draft.items.reduce((sum, item) => sum + item.quantity * item.unitCost, 0),
    [draft.items],
  );

  function updateDraft<K extends keyof RequestDraft>(key: K, value: RequestDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
    setNotice('');
  }

  function updateItem(id: string, key: 'description' | 'quantity' | 'unitCost', value: string) {
    setDraft((current) => ({
      ...current,
      items: current.items.map((item) =>
        item.id === id
          ? {
              ...item,
              [key]: key === 'description' ? value : Number(value),
            }
          : item,
      ),
    }));
    setBudgetCheckAttempted(false);
    setNotice('');
  }

  function addItem() {
    setDraft((current) => ({
      ...current,
      items: [
        ...current.items,
        {
          id: crypto.randomUUID(),
          catalogueItemId: '',
          source: 'Catalogue',
          description: '',
          customDetails: '',
          quantity: 1,
          unitCost: 0,
        },
      ],
    }));
  }

  function removeItem(id: string) {
    setDraft((current) => ({ ...current, items: current.items.filter((item) => item.id !== id) }));
    setBudgetCheckAttempted(false);
  }

  function addFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    const oversized = files.find((file) => file.size > 10 * 1024 * 1024);
    if (oversized) {
      setNotice(`${oversized.name} exceeds the 10 MB file limit.`);
      setNoticeKind('error');
      event.target.value = '';
      return;
    }
    setDraft((current) => ({
      ...current,
      attachments: [
        ...current.attachments,
        ...files.map((file) => ({ name: file.name, size: file.size })),
      ],
    }));
    event.target.value = '';
    setNotice('');
  }

  function saveDraft() {
    try {
      window.localStorage.setItem(draftStorageKey, JSON.stringify(draft));
      setNotice('Draft saved in this browser. It has not been sent to the backend.');
      setNoticeKind('success');
    } catch {
      setNotice('Could not save this draft in the browser.');
      setNoticeKind('error');
    }
  }

  function startNewRequest() {
    const hasContent = Boolean(
      draft.title.trim() ||
      draft.department.trim() ||
      draft.requiredBy ||
      draft.businessNeed.trim() ||
      draft.budgetCode.trim() ||
      draft.costCentre.trim() ||
      draft.attachments.length ||
      draft.items.some(
        (item) => item.description.trim() || item.quantity > 0 || item.unitCost > 0,
      ) ||
      draft.emergencyJustification.trim(),
    );
    if (
      hasContent &&
      !window.confirm('Start a blank request? Unsaved changes in this form will be cleared.')
    )
      return;
    setDraft({ ...emptyDraft, items: [{ ...emptyDraft.items[0] }] });
    setBudgetCheckAttempted(false);
    setNotice('');
    setNoticeKind('info');
  }

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.requestType === 'Emergency' && draft.attachments.length === 0) {
      setNotice('Attach at least one supporting document for an emergency request.');
      setNoticeKind('error');
      return;
    }
    if (draft.delegateTechnicalSpecifications && !delegationUsers.includes(draft.delegate)) {
      setNotice('Select a delegate from the available users before submitting this request.');
      setNoticeKind('error');
      return;
    }

    if (draft.delegateTechnicalSpecifications) {
      const delegationId = draft.delegationId || crypto.randomUUID();
      const delegation: DelegatedSpecificationRequest = {
        id: delegationId,
        requestTitle: draft.title,
        requester: 'Signed-in user',
        department: draft.department,
        itemDescription: draft.items
          .map((item) => item.description.trim())
          .filter(Boolean)
          .join(', '),
        quantity: draft.items.reduce((sum, item) => sum + item.quantity, 0),
        estimatedTotal: total,
        delegate: draft.delegate,
        note: draft.delegateNote.trim(),
        status: 'Awaiting specifications',
        specifications: '',
        createdAt: new Date().toISOString(),
      };
      try {
        const records = loadDelegations();
        saveDelegations([...records.filter((record) => record.id !== delegationId), delegation]);
        const updatedDraft: RequestDraft = {
          ...draft,
          delegationId,
          delegateStatus: 'Awaiting specifications',
        };
        setDraft(updatedDraft);
        window.localStorage.setItem(draftStorageKey, JSON.stringify(updatedDraft));
      } catch {
        setNotice(
          'The delegate assignment could not be saved in this browser. Please check browser storage and try again.',
        );
        setNoticeKind('error');
        return;
      }
    }
    const nonCatalogueItems = draft.items.filter(
      (item) => item.source === 'Other (not in catalogue)',
    );
    if (nonCatalogueItems.length > 0) {
      setIsSubmitting(true);
      await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
      const request = {
        id: `NCR-${Date.now().toString().slice(-6)}`,
        ...draft,
        isNonCatalogue: true,
        nonCatalogueItems,
        status: 'Pending Finance Approval',
        approvalRoute: 'Finance',
        submittedAt: new Date().toISOString(),
      };
      try {
        const saved = JSON.parse(
          window.localStorage.getItem('greenhill.non-catalogue-requests') || '[]',
        ) as unknown;
        window.localStorage.setItem(
          'greenhill.non-catalogue-requests',
          JSON.stringify([request, ...(Array.isArray(saved) ? saved : [])]),
        );
        setNotice(
          `Request ${request.id} was submitted for Finance approval. Status: Pending Finance Approval.`,
        );
        setNoticeKind('success');
      } catch {
        setNotice('The request could not be saved for Finance approval. Please try again.');
        setNoticeKind('error');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }
    setNotice(
      draft.delegateTechnicalSpecifications
        ? 'The request is ready for workflow submission. Delegate assignment is awaiting specifications.'
        : 'The form is valid. Backend submission is not connected yet, so this request was not sent.',
    );
    setNoticeKind('info');
  }

  return (
    <div
      className={`purchase-screen department-head-screen ${dark ? 'theme-dark' : 'theme-light'}`}
    >
      <DepartmentHeadSidebar
        activePage="requests"
        dark={dark}
        toggleTheme={toggleTheme}
        onNavigate={(page) => {
          if (page === 'overview') onNavigate('Dashboard');
          else if (page === 'approvals') onNavigate('Approvals');
          else if (page === 'requests') onNavigate('Purchase Requests');
          else if (page === 'profile') onNavigate('Profile');
          else if (page === 'help') onNavigate('Help & Support');
          else
            onNavigate(
              page === 'purchase-orders'
                ? 'Purchase Orders'
                : page === 'budgets'
                  ? 'Budgets'
                  : 'Reports',
            );
        }}
      />

      <div className="purchase-content">
        <header className="purchase-topbar">
          <label className="purchase-global-search">
            <span className="sr-only">Search workspace</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name, request ID, supplier..."
            />
          </label>
          <DepartmentHeadRolePreview />
          <button className="purchase-bell" type="button" aria-label="Notifications">
            <LuBell size={18} />
            <i />
          </button>
          <button
            className="purchase-top-profile"
            type="button"
            onClick={() => onNavigate('Profile')}
          >
            <span className="purchase-avatar">U</span>
            <span>
              <strong>Signed-in user</strong>
              <small>Department Head</small>
            </span>
            <LuChevronDown size={14} aria-hidden="true" />
          </button>
        </header>

        <main className="purchase-main">
          <div className="purchase-heading">
            <div>
              <button
                className="purchase-back-link"
                type="button"
                onClick={() => onNavigate('Purchase Requests')}
              >
                <LuArrowLeft size={14} aria-hidden="true" /> Back to Purchase Requests
              </button>
              <h1>Create Purchase Request</h1>
              <p>
                Raise a standard or emergency request and submit it for budget and procurement
                review.
              </p>
            </div>
            <div className="purchase-heading-actions">
              <button
                className="purchase-button purchase-button-outline"
                type="button"
                onClick={startNewRequest}
              >
                <LuPlus size={14} aria-hidden="true" /> New request
              </button>
              <button
                className="purchase-button purchase-button-outline"
                type="button"
                onClick={saveDraft}
              >
                Save Draft
              </button>
            </div>
          </div>

          <div className="purchase-type-switch" role="group" aria-label="Request type">
            {(['Standard', 'Emergency'] as const).map((type) => (
              <button
                className={draft.requestType === type ? 'is-selected' : ''}
                type="button"
                key={type}
                aria-pressed={draft.requestType === type}
                onClick={() => updateDraft('requestType', type)}
              >
                {type === 'Standard' ? 'Standard Purchase Request' : 'Emergency Request'}
              </button>
            ))}
          </div>

          {notice && (
            <p
              className={`purchase-notice ${noticeKind}`}
              role={noticeKind === 'error' ? 'alert' : 'status'}
            >
              {noticeKind === 'success' ? <LuCircleCheck size={16} /> : null}
              {notice}
            </p>
          )}

          <form className="purchase-layout" onSubmit={submitRequest}>
            <div className="purchase-form-column">
              <section className="purchase-card">
                <div className="purchase-card-heading">
                  <h2>Request Details</h2>
                  <p>Describe what is needed and when it is required.</p>
                </div>
                <div className="purchase-card-body">
                  <label className="purchase-field">
                    <span>
                      Request title <b>*</b>
                    </span>
                    <input
                      value={draft.title}
                      onChange={(event) => updateDraft('title', event.target.value)}
                      required
                    />
                  </label>
                  <div className="purchase-field-grid">
                    <label className="purchase-field">
                      <span>
                        Department <b>*</b>
                      </span>
                      <select
                        value={draft.department}
                        onChange={(event) => updateDraft('department', event.target.value)}
                        required
                      >
                        <option value="">Select department</option>
                        <option>IT</option>
                        <option>Clinical Services</option>
                        <option>Kitchen Department</option>
                        <option>Science Department</option>
                      </select>
                    </label>
                    <label className="purchase-field">
                      <span>
                        Required by <b>*</b>
                      </span>
                      <span className="purchase-date-wrap">
                        <input
                          type="date"
                          value={draft.requiredBy}
                          onChange={(event) => updateDraft('requiredBy', event.target.value)}
                          required
                        />
                        <LuCalendarDays aria-hidden="true" />
                      </span>
                    </label>
                  </div>
                  <label className="purchase-field">
                    <span>
                      Business need <b>*</b>
                    </span>
                    <textarea
                      rows={3}
                      value={draft.businessNeed}
                      onChange={(event) => updateDraft('businessNeed', event.target.value)}
                      required
                    />
                  </label>
                  <div className="purchase-delegation-panel">
                    <label className="purchase-emergency-toggle purchase-delegation-option">
                      <input
                        type="checkbox"
                        checked={draft.delegateTechnicalSpecifications}
                        onChange={(event) =>
                          updateDraft('delegateTechnicalSpecifications', event.target.checked)
                        }
                      />
                      <span>Delegate technical specifications</span>
                      <small>
                        Assign a technical colleague to complete product specifications.
                      </small>
                    </label>
                    {draft.delegateTechnicalSpecifications && (
                      <div className="purchase-delegation-fields">
                        <label className="purchase-field">
                          <span>
                            Delegate <b>*</b>
                          </span>
                          <input
                            list="technical-delegate-users"
                            value={draft.delegate}
                            onChange={(event) => updateDraft('delegate', event.target.value)}
                            placeholder="Search and select a user"
                            required
                          />
                          <datalist id="technical-delegate-users">
                            {delegationUsers.map((user) => (
                              <option key={user} value={user} />
                            ))}
                          </datalist>
                        </label>
                        <label className="purchase-field">
                          <span>
                            Note to delegate <small>(optional)</small>
                          </span>
                          <textarea
                            rows={2}
                            value={draft.delegateNote}
                            onChange={(event) => updateDraft('delegateNote', event.target.value)}
                            placeholder="Add context or guidance for the delegate"
                          />
                        </label>
                        <div className="purchase-delegation-status">
                          <span>Delegation status</span>
                          <b className={draft.delegateStatus === 'Completed' ? 'is-complete' : ''}>
                            {draft.delegateStatus}
                          </b>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              <section className="purchase-card">
                <div className="purchase-card-heading purchase-card-heading-row">
                  <div>
                    <h2>Item Details</h2>
                    <p>Add the goods or services included in this request.</p>
                  </div>
                  <button
                    className="purchase-button purchase-button-outline purchase-add-item"
                    type="button"
                    onClick={addItem}
                  >
                    <LuPlus size={14} /> Add Item
                  </button>
                </div>
                <div className="purchase-card-body purchase-items-body">
                  {catalogueApi.loading && (
                    <p className="purchase-catalogue-status" role="status">
                      Loading catalogue
                    </p>
                  )}
                  {catalogueApi.error && (
                    <p className="purchase-catalogue-status is-error" role="alert">
                      Couldn't load the catalogue. You can still select “Other (not in catalogue)”
                      and enter a custom item.
                    </p>
                  )}
                  <div className="purchase-items-header" aria-hidden="true">
                    <span>Item type</span>
                    <span>Description</span>
                    <span>Qty</span>
                    <span>Unit cost</span>
                    <span>Total</span>
                    <span />
                  </div>
                  {draft.items.map((item) => (
                    <div
                      className={`purchase-item-row${item.source === 'Other (not in catalogue)' ? ' is-non-catalogue' : ''}`}
                      key={item.id}
                    >
                      <label>
                        <span className="sr-only">Item type</span>
                        <select
                          aria-label="Item type"
                          value={item.source}
                          onChange={(event) => {
                            const source = event.target.value as RequestItem['source'];
                            setDraft((current) => ({
                              ...current,
                              items: current.items.map((entry) =>
                                entry.id === item.id
                                  ? {
                                      ...entry,
                                      source,
                                      catalogueItemId: '',
                                      description: '',
                                      customDetails: '',
                                    }
                                  : entry,
                              ),
                            }));
                            if (source === 'Other (not in catalogue)')
                              setNonCatalogueFormOpen(true);
                          }}
                        >
                          <option>Catalogue</option>
                          <option>Other (not in catalogue)</option>
                        </select>
                      </label>
                      <label>
                        <span className="sr-only">
                          {item.source === 'Other (not in catalogue)'
                            ? 'Custom item name'
                            : 'Item description'}
                        </span>
                        {item.source === 'Other (not in catalogue)' ? (
                          <input
                            value={item.description}
                            onChange={(event) =>
                              updateItem(item.id, 'description', event.target.value)
                            }
                            placeholder="Enter custom item name"
                            required
                          />
                        ) : (
                          <select
                            aria-label="Catalogue item"
                            value={item.catalogueItemId}
                            onChange={(event) => {
                              const selected = catalogueItems.find(
                                (catalogueItem) => catalogueItem.id === event.target.value,
                              );
                              setDraft((current) => ({
                                ...current,
                                items: current.items.map((entry) =>
                                  entry.id === item.id
                                    ? {
                                        ...entry,
                                        catalogueItemId: event.target.value,
                                        description: selected?.name ?? '',
                                      }
                                    : entry,
                                ),
                              }));
                            }}
                            required
                          >
                            <option value="">
                              {catalogueApi.loading ? 'Loading catalogue' : 'Select catalogue item'}
                            </option>
                            {catalogueItems.map((catalogueItem) => (
                              <option key={catalogueItem.id} value={catalogueItem.id}>
                                {catalogueItem.name}
                                {catalogueItem.code ? ` · ${catalogueItem.code}` : ''}
                              </option>
                            ))}
                          </select>
                        )}
                      </label>
                      <label>
                        <span className="sr-only">Quantity</span>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={item.quantity > 0 ? item.quantity : ''}
                          onChange={(event) => updateItem(item.id, 'quantity', event.target.value)}
                          required
                        />
                      </label>
                      <label>
                        <span className="sr-only">Unit cost</span>
                        <input
                          type="number"
                          min="0.01"
                          step="1"
                          value={item.unitCost > 0 ? item.unitCost : ''}
                          onChange={(event) => updateItem(item.id, 'unitCost', event.target.value)}
                          required
                        />
                      </label>
                      <strong className="purchase-line-total">
                        {money(item.quantity * item.unitCost)}
                      </strong>
                      <button
                        className="purchase-remove-item"
                        type="button"
                        aria-label={`Remove ${item.description || 'item'}`}
                        onClick={() => removeItem(item.id)}
                        disabled={draft.items.length === 1}
                      >
                        <LuTrash2 size={14} />
                      </button>
                      {item.source === 'Other (not in catalogue)' && (
                        <>
                          <label className="purchase-item-custom-details">
                            <span>
                              Custom details / specifications <b>*</b>
                            </span>
                            <textarea
                              value={item.customDetails}
                              onChange={(event) =>
                                setDraft((current) => ({
                                  ...current,
                                  items: current.items.map((entry) =>
                                    entry.id === item.id
                                      ? { ...entry, customDetails: event.target.value }
                                      : entry,
                                  ),
                                }))
                              }
                              placeholder="Describe the required item or specifications"
                              rows={2}
                              required
                            />
                          </label>
                          <button
                            className="purchase-button purchase-button-outline purchase-open-non-catalogue"
                            type="button"
                            aria-haspopup="dialog"
                            onClick={() => setNonCatalogueFormOpen(true)}
                          >
                            Open non-catalogue request form
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                  <div className="purchase-total-row">
                    <span>Request total</span>
                    <strong>{money(total)}</strong>
                  </div>
                </div>
              </section>

              <section className="purchase-card">
                <div className="purchase-card-heading">
                  <h2>Budget Coding</h2>
                  <p>Assign the request to an active budget and cost centre.</p>
                </div>
                <div className="purchase-card-body">
                  <div className="purchase-field-grid">
                    <label className="purchase-field">
                      <span>
                        Budget code <b>*</b>
                      </span>
                      <input
                        value={draft.budgetCode}
                        onChange={(event) => updateDraft('budgetCode', event.target.value)}
                        placeholder="Enter budget code"
                        required
                      />
                    </label>
                    <label className="purchase-field">
                      <span>
                        Cost centre <b>*</b>
                      </span>
                      <input
                        value={draft.costCentre}
                        onChange={(event) => updateDraft('costCentre', event.target.value)}
                        placeholder="Enter cost centre"
                        required
                      />
                    </label>
                  </div>
                  <div className="purchase-budget-check needs-check">
                    <span className="purchase-budget-icon">
                      <LuFileText size={15} />
                    </span>
                    <span>
                      {budgetCheckAttempted
                        ? 'Budget check requires a connected backend.'
                        : 'Budget availability will be checked after the backend is connected.'}
                    </span>
                    <button type="button" onClick={() => setBudgetCheckAttempted(true)}>
                      Check budget
                    </button>
                  </div>
                </div>
              </section>

              <section className="purchase-card">
                <div className="purchase-card-heading">
                  <h2>Attachments &amp; Emergency Justification</h2>
                  <p>Supporting documents are required for quotations and emergency procurement.</p>
                </div>
                <div className="purchase-card-body">
                  <div className="purchase-upload">
                    <span className="purchase-upload-icon">
                      <LuPaperclip size={17} />
                    </span>
                    <span>
                      <strong>Drop quotations or specifications here</strong>
                      <small>PDF, DOCX or XLSX · up to 10 MB each</small>
                    </span>
                    <label
                      className="purchase-button purchase-button-outline"
                      htmlFor="purchase-files"
                    >
                      Browse Files
                    </label>
                    <input
                      id="purchase-files"
                      type="file"
                      accept=".pdf,.docx,.xlsx"
                      multiple
                      onChange={addFiles}
                    />
                  </div>
                  {draft.attachments.length > 0 && (
                    <ul className="purchase-file-list" aria-label="Attached files">
                      {draft.attachments.map((file, index) => (
                        <li key={`${file.name}-${index}`}>
                          <span>
                            <LuFileText size={13} /> {file.name} · {fileSize(file.size)}
                          </span>
                          <button
                            type="button"
                            aria-label={`Remove ${file.name}`}
                            onClick={() =>
                              updateDraft(
                                'attachments',
                                draft.attachments.filter((_, fileIndex) => fileIndex !== index),
                              )
                            }
                          >
                            ×
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <label className="purchase-emergency-toggle">
                    <input
                      type="checkbox"
                      checked={draft.requestType === 'Emergency'}
                      onChange={(event) =>
                        updateDraft('requestType', event.target.checked ? 'Emergency' : 'Standard')
                      }
                    />
                    <span>Mark as emergency request</span>
                    <small>Requires justification and accelerated approval</small>
                  </label>
                  {draft.requestType === 'Emergency' && (
                    <label className="purchase-field">
                      <span>
                        Emergency justification <b>*</b>
                      </span>
                      <textarea
                        rows={3}
                        value={draft.emergencyJustification}
                        onChange={(event) =>
                          updateDraft('emergencyJustification', event.target.value)
                        }
                        placeholder="Explain the operational risk, immediate need and why standard lead times cannot be followed."
                        required
                      />
                      <small className="purchase-field-help">
                        Required for emergency requests.
                      </small>
                    </label>
                  )}
                </div>
              </section>
            </div>

            <aside className="purchase-review-card">
              <div className="purchase-review-heading">
                <h2>Submit Review</h2>
                <p>
                  Confirm request details before routing to Procurement and the authorized approver.
                </p>
              </div>
              <dl className="purchase-summary-list">
                <div>
                  <dt>Request type</dt>
                  <dd>{draft.requestType}</dd>
                </div>
                <div>
                  <dt>Department</dt>
                  <dd>{draft.department || 'Not selected'}</dd>
                </div>
                <div>
                  <dt>Items</dt>
                  <dd>
                    {draft.items.filter((item) => item.description.trim()).length}{' '}
                    {draft.items.filter((item) => item.description.trim()).length === 1
                      ? 'item'
                      : 'items'}
                  </dd>
                </div>
                <div>
                  <dt>Total</dt>
                  <dd>{money(total)}</dd>
                </div>
                <div>
                  <dt>Budget available</dt>
                  <dd>Not loaded</dd>
                </div>
                <div>
                  <dt>Approver</dt>
                  <dd>
                    {draft.items.some((item) => item.source === 'Other (not in catalogue)')
                      ? 'Finance'
                      : 'Assigned by workflow'}
                  </dd>
                </div>
              </dl>
              <div className="purchase-approval-route">
                <strong>APPROVAL ROUTE</strong>
                {draft.items.some((item) => item.source === 'Other (not in catalogue)') ? (
                  <>
                    <span>1. Finance approval (non-catalogue item)</span>
                    <span>2. Procurement review</span>
                    <span>3. Purchase order creation</span>
                  </>
                ) : (
                  <>
                    <span>1. Procurement validation</span>
                    <span>2. Authorized budget approval</span>
                    <span>3. Purchase order creation</span>
                  </>
                )}
              </div>
              <button
                className="purchase-button purchase-button-primary"
                type="submit"
                disabled={isSubmitting}
              >
                <LuSend size={14} />{' '}
                {isSubmitting
                  ? 'Submitting'
                  : draft.items.some((item) => item.source === 'Other (not in catalogue)')
                    ? 'Submit for Finance approval'
                    : 'Submit for Review'}
              </button>
              <button
                className="purchase-button purchase-button-outline purchase-save-button"
                type="button"
                onClick={saveDraft}
              >
                Save as Draft
              </button>
              <p className="purchase-audit-note">
                Submitting creates an immutable audit entry and notifies the review team.
              </p>
            </aside>
          </form>

          <footer className="purchase-footer">
            <span>GreenHill Schools</span>
            <span>Procurement Management System</span>
          </footer>
        </main>
      </div>
      {nonCatalogueFormOpen && (
        <NonCatalogueRequestForm
          open
          dark={dark}
          onClose={() => setNonCatalogueFormOpen(false)}
          onSubmitted={() => {
            setNonCatalogueFormOpen(false);
            onNavigate('Purchase Requests');
          }}
          requestItems={draft.items.map(
            ({ source, description, customDetails, quantity, unitCost }) => ({
              source,
              description,
              customDetails,
              quantity,
              unitCost,
            }),
          )}
          initialValues={{
            title: draft.title,
            department: draft.department,
            costCentre: draft.costCentre,
            category: 'Other',
            priority: draft.requestType === 'Emergency' ? 'Emergency' : 'Normal',
            itemType: 'Goods',
            itemName:
              draft.items.find((entry) => entry.source === 'Other (not in catalogue)')
                ?.description || '',
            details:
              draft.items.find((entry) => entry.source === 'Other (not in catalogue)')
                ?.customDetails || '',
            quantity: String(
              draft.items.find((entry) => entry.source === 'Other (not in catalogue)')?.quantity ||
                1,
            ),
            unit: 'each',
            unitCost: String(
              draft.items.find((entry) => entry.source === 'Other (not in catalogue)')?.unitCost ||
                '',
            ),
            businessNeed: draft.businessNeed,
            requiredBy: draft.requiredBy,
          }}
        />
      )}
    </div>
  );
}
