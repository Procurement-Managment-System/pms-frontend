import { useApiCollection } from '../hooks/useApiCollection.ts';
import { catalogueCategories } from '../utils/catalogueCategories.ts';
import { ApiFeedback } from '../components/ui/ApiFeedback.tsx';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { LuArrowRight, LuTrash2, LuX } from 'react-icons/lu';
import { ProcurementCategoriesSection } from '../components/procurement/ProcurementCategoriesSection.tsx';
import { SupplierManagementWorkspace } from '../components/procurement/SupplierManagementWorkspace.tsx';
import { SearchInput, SearchableSelect } from '../design-system/ui/index.ts';

type ItemType = 'Goods' | 'Service';
type ItemStatus = 'Approved' | 'Submitted to Finance' | 'Under review' | 'Rejected';

interface CatalogueItem {
  categories?: string[];
  id: string;
  name: string;
  description: string;
  category: string;
  type: ItemType;
  status: ItemStatus;
  code: string;
  rejectionReason?: string;
}

const emptyItem: CatalogueItem = {
  id: '',
  name: '',
  description: '',
  category: '',
  type: '' as ItemType,
  status: 'Submitted to Finance',
  code: '',
};

export function ProcurementConfigurationPage({
  createRequest,
  onSectionChange,
  initialSection = 'Catalogue',
}: {
  createRequest: number;
  onSectionChange: (section: string) => void;
  initialSection?: string;
}) {
  const lastCreateRequest = useRef(createRequest);
  const [tab, setTab] = useState(initialSection);
  const [supplierCreate, setSupplierCreate] = useState({ base: createRequest, count: 0 });
  const supplierCreateRequest = supplierCreate.base === createRequest
    ? createRequest + supplierCreate.count
    : createRequest;
  const api = useApiCollection<CatalogueItem>(
    '/api/frontend/catalogue/',
    tab !== 'Supplier management & registry',
  );
  const items = api.records;
  const categoryApi = useApiCollection<{ id: string; name: string; status: string }>(
    '/api/frontend/categories/',
    tab === 'Catalogue',
  );
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All categories');
  const [type, setType] = useState('Goods & services');
  const [status, setStatus] = useState('All statuses');
  const [selectedId, setSelectedId] = useState('');
  const [editing, setEditing] = useState<CatalogueItem | null>(null);
  const [deleting, setDeleting] = useState<CatalogueItem | null>(null);
  const [draft, setDraft] = useState<CatalogueItem>(emptyItem);
  const editingReadOnly = editing?.status === 'Rejected' || editing?.status === 'Under review';

  const selected = items.find((item) => item.id === selectedId) ?? null;
  const categories = categoryApi.records
    .filter((item) => item.status === 'Active')
    .map((item) => item.name);
  const formCategories = [...new Set([...categories, draft.category].filter(Boolean))];
  const visibleItems = useMemo(() => {
    const term = query.trim().toLowerCase();
    return items.filter(
      (item) =>
        (!term || `${item.name} ${item.code} ${item.description}`.toLowerCase().includes(term)) &&
        (category === 'All categories' || catalogueCategories(item).includes(category)) &&
        (type === 'Goods & services' || item.type === type) &&
        (status === 'All statuses' || item.status === status),
    );
  }, [items, query, category, type, status]);

  function openEditor(item?: CatalogueItem, preselectedCategory = '') {
    const next = item ?? { ...emptyItem, id: crypto.randomUUID(), category: preselectedCategory };
    if (item) setSelectedId(item.id);
    setDraft(next);
    setEditing(next);
  }

  const handleCreateRequest = useEffectEvent(() => {
    if (tab === 'Catalogue') openEditor();
  });

  useEffect(() => {
    if (createRequest !== lastCreateRequest.current) {
      lastCreateRequest.current = createRequest;
      handleCreateRequest();
    }
  }, [createRequest]);

  async function saveItem(event: React.FormEvent) {
    event.preventDefault();
    const normalized: CatalogueItem = {
      ...draft,
      name: draft.name.trim(),
      code: draft.code.trim().toUpperCase(),
      status: 'Submitted to Finance',
      rejectionReason: undefined,
    };
    if (!normalized.name || !normalized.code || !normalized.category || !normalized.type) return;
    const saved = await api.save(normalized);
    if (!saved) return;
    setSelectedId(saved.id);
    setEditing(null);
  }

  async function deleteItem() {
    if (!deleting) return;
    const remaining = items.filter((item) => item.id !== deleting.id);
    if (!(await api.remove(deleting.id))) return;
    if (selectedId === deleting.id) setSelectedId(remaining[0]?.id ?? '');
    setDeleting(null);
  }

  function addItemForCategory(categoryName: string) {
    openEditor(undefined, categoryName);
  }

  async function deleteItemById(id: string) {
    const remaining = items.filter((item) => item.id !== id);
    if (!(await api.remove(id))) return false;
    if (selectedId === id) setSelectedId(remaining[0]?.id ?? '');
    return true;
  }

  return (
    <section className="procurement-page">
      {tab === 'Catalogue' && (
        <>
          <ApiFeedback {...api} />
          <ApiFeedback {...categoryApi} />
        </>
      )}
      {tab !== 'Supplier management & registry' && <div
        className="procurement-tabs"
        role="tablist"
        aria-label="Procurement configuration sections"
      >
        {['Catalogue', 'Categories', 'Supplier management & registry'].map((name) => (
          <button
            key={name}
            role="tab"
            aria-selected={tab === name}
            onClick={() => {
              setTab(name);
              if (name === 'Catalogue') {
                api.reload();
                categoryApi.reload();
              }
              onSectionChange(name);
            }}
          >
            {name}
          </button>
        ))}
      </div>}

      {tab === 'Catalogue' ? (
        <>
          <div className="catalogue-filters">
            <div className="min-w-0"><SearchInput value={query} onValueChange={setQuery} placeholder="Search item or catalogue code" /></div>
            <SearchableSelect
              aria-label="Filter by category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option>All categories</option>
              {categories.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </SearchableSelect>
            <SearchableSelect
              aria-label="Filter by item type"
              value={type}
              onChange={(event) => setType(event.target.value)}
            >
              <option>Goods & services</option>
              <option>Goods</option>
              <option>Service</option>
            </SearchableSelect>
            <SearchableSelect
              aria-label="Filter by approval status"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option>All statuses</option>
              <option>Approved</option>
              <option>Under review</option>
              <option>Rejected</option>
            </SearchableSelect>
          </div>

          <section className="card catalogue-card">
            <h2>Item catalogue</h2>
            <div className="overflow-x-auto">
              <table className="catalogue-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Type</th>
                    <th>Status</th>
                    <th>Code</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleItems.map((item) => (
                    <tr key={item.id} className={selectedId === item.id ? 'selected-row' : ''}>
                      <td>
                        <strong>{item.name}</strong>
                        <small>{item.description}</small>
                      </td>
                      <td>{item.type}</td>
                      <td
                        className={
                          item.status === 'Approved'
                            ? 'success'
                            : item.status === 'Rejected'
                              ? 'rejected-status'
                              : 'review-status'
                        }
                      >
                        {item.status}
                      </td>
                      <td>{item.code}</td>
                      <td>
                        <button
                          className="text-button"
                          onClick={(event) => {
                            event.stopPropagation();
                            openEditor(item);
                          }}
                        >
                          {item.status === 'Rejected'
                            ? 'View'
                            : item.status === 'Under review'
                              ? 'Review'
                              : 'Edit'}{' '}
                          <LuArrowRight size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="catalogue-pagination">
              <span>
                Showing {visibleItems.length ? 1 : 0} to {visibleItems.length} of {items.length}
              </span>
            </div>
          </section>

          {selected && (
            <section className="card catalogue-detail" aria-live="polite">
              <div>
                <h2>{selected.name}</h2>
                <p>
                  {selected.status} catalogue specification ·{' '}
                  {catalogueCategories(selected).join(', ')}
                </p>
                <span>Edit the item name, category, specification and status.</span>
              </div>
              <div className="catalogue-detail-actions">
                <button className="catalogue-edit-button" onClick={() => openEditor(selected)}>
                  {selected.status === 'Rejected'
                    ? 'View rejection'
                    : selected.status === 'Under review'
                      ? 'Review item'
                      : 'Edit item'}{' '}
                  <LuArrowRight size={14} />
                </button>
                <button className="danger-button" onClick={() => setDeleting(selected)}>
                  Delete item <LuTrash2 size={14} />
                </button>
              </div>
            </section>
          )}
        </>
      ) : tab === 'Categories' ? (
        <ProcurementCategoriesSection
          createRequest={createRequest}
          catalogueItems={items.map(
            ({ id, name, code, status: itemStatus, category: itemCategory }) => ({
              id,
              name,
              code,
              status: itemStatus,
              category: itemCategory,
            }),
          )}
          onDeleteItem={deleteItemById}
          catalogueApiError={api.error}
          catalogueApiBusy={api.busy}
          onAddItem={addItemForCategory}
        />
      ) : (
        <SupplierManagementWorkspace
          createRequest={supplierCreateRequest}
          onRegisterSupplier={() => {
            setSupplierCreate((current) => ({ base: createRequest, count: current.base === createRequest ? current.count + 1 : 1 }));
          }}
        />
      )}

      {editing && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={() => setEditing(null)}>
          <section
            className="item-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="item-dialog-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="card-heading">
              <div>
                <h2 id="item-dialog-title">
                  {editing.status === 'Rejected'
                    ? 'Rejected item'
                    : editing.status === 'Under review'
                      ? 'Review item'
                      : items.some((item) => item.id === editing.id)
                        ? 'Edit item'
                        : 'Add item'}
                </h2>
                <p>
                  {editing.status === 'Rejected'
                    ? 'Finance rejected this catalogue item. Its submitted record is read-only.'
                    : editing.status === 'Under review'
                      ? 'This catalogue item is locked while Finance reviews it.'
                      : 'Complete the catalogue record. It will be submitted to Finance for approval.'}
                </p>
              </div>
              <button className="icon-button" aria-label="Close" onClick={() => setEditing(null)}>
                <LuX size={19} />
              </button>
            </div>
            {editing.status === 'Rejected' && (
              <div className="rejection-notice">
                <strong>Rejected by Finance</strong>
                <span>{editing.rejectionReason}</span>
              </div>
            )}
            <form onSubmit={saveItem}>
              <ApiFeedback {...api} />
              <div className="item-form-grid">
                <label>
                  Item name
                  <input
                    disabled={editingReadOnly}
                    value={draft.name}
                    onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                    required
                  />
                </label>
                <label>
                  Catalogue code
                  <input
                    disabled={editingReadOnly}
                    value={draft.code}
                    onChange={(event) => setDraft({ ...draft, code: event.target.value })}
                    required
                  />
                </label>
                <label>
                  Category
                  <SearchableSelect
                    disabled={editingReadOnly}
                    value={draft.category}
                    onChange={(event) => setDraft({ ...draft, category: event.target.value })}
                    required
                  >
                    <option value="" disabled>
                      Select a category
                    </option>
                    {formCategories.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </SearchableSelect>
                </label>
                <label>
                  Type
                  <SearchableSelect
                    disabled={editingReadOnly}
                    value={draft.type}
                    onChange={(event) =>
                      setDraft({ ...draft, type: event.target.value as ItemType })
                    }
                    required
                  >
                    <option value="" disabled>
                      Select a type
                    </option>
                    <option>Goods</option>
                    <option>Service</option>
                  </SearchableSelect>
                </label>
                <label className="item-description">
                  Specification
                  <textarea
                    disabled={editingReadOnly}
                    rows={3}
                    value={draft.description}
                    onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                  />
                </label>
              </div>
              {editing.status === 'Under review' && (
                <p className="approval-notice">Under Finance Review</p>
              )}
              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={() => setEditing(null)}>
                  {editingReadOnly ? 'Close' : 'Cancel'}
                </button>
                {!editingReadOnly && (
                  <button className="primary-button" type="submit">
                    Submit to Finance
                  </button>
                )}
              </div>
            </form>
          </section>
        </div>
      )}
      {deleting && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={() => setDeleting(null)}>
          <section
            className="confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-item-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="danger-icon">
              <LuTrash2 size={20} />
            </div>
            <ApiFeedback {...api} />
            <h2 id="delete-item-title">Delete {deleting.name}?</h2>
            <p>This removes the item from the catalogue. This action cannot be undone.</p>
            <div className="modal-actions">
              <button className="secondary-button" onClick={() => setDeleting(null)}>
                Cancel
              </button>
              <button className="danger-confirm-button" disabled={api.busy} onClick={deleteItem}>
                Delete item
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
