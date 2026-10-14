import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { LuArrowRight, LuSearch, LuTrash2, LuX } from 'react-icons/lu';
import { ProcurementCategoriesSection } from './ProcurementCategoriesSection';
import { ProcurementSuppliersSection } from './ProcurementSuppliersSection';

type ItemType = 'Goods' | 'Service';
type ItemStatus = 'Approved' | 'Submitted to Finance' | 'Under review' | 'Rejected';

interface CatalogueItem {
  id: string;
  name: string;
  description: string;
  category: string;
  type: ItemType;
  status: ItemStatus;
  code: string;
  rejectionReason?: string;
}

const initialItems: CatalogueItem[] = [
  {
    id: '1',
    name: 'Exercise books',
    description: '96 pages · standard ruled',
    category: 'Stationery',
    type: 'Goods',
    status: 'Approved',
    code: 'ITM-001',
  },
  {
    id: '2',
    name: 'Ballpoint pens',
    description: 'Blue ink · standard pack',
    category: 'Stationery',
    type: 'Goods',
    status: 'Approved',
    code: 'ITM-002',
  },
  {
    id: '3',
    name: 'Printer paper',
    description: 'A4 · 80 gsm',
    category: 'Stationery',
    type: 'Goods',
    status: 'Approved',
    code: 'ITM-003',
  },
  {
    id: '4',
    name: 'ICT maintenance',
    description: 'Service specification available',
    category: 'ICT',
    type: 'Service',
    status: 'Approved',
    code: 'SRV-001',
  },
  {
    id: '5',
    name: 'Campus cleaning',
    description: 'Scheduled cleaning service',
    category: 'Facilities',
    type: 'Service',
    status: 'Under review',
    code: 'SRV-002',
  },
];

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
}: {
  createRequest: number;
  onSectionChange: (section: string) => void;
}) {
  const lastCreateRequest = useRef(createRequest);
  const [tab, setTab] = useState('Catalogue');
  const [items, setItems] = useState(initialItems);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All categories');
  const [type, setType] = useState('Goods & services');
  const [status, setStatus] = useState('All statuses');
  const [selectedId, setSelectedId] = useState(initialItems[0].id);
  const [editing, setEditing] = useState<CatalogueItem | null>(null);
  const [deleting, setDeleting] = useState<CatalogueItem | null>(null);
  const [draft, setDraft] = useState<CatalogueItem>(emptyItem);
  const editingReadOnly = editing?.status === 'Rejected' || editing?.status === 'Under review';

  const selected = items.find((item) => item.id === selectedId) ?? null;
  const categories = [...new Set(items.map((item) => item.category))];
  const formCategories = [...new Set([...categories, draft.category].filter(Boolean))];
  const visibleItems = useMemo(() => {
    const term = query.trim().toLowerCase();
    return items.filter(
      (item) =>
        (!term || `${item.name} ${item.code} ${item.description}`.toLowerCase().includes(term)) &&
        (category === 'All categories' || item.category === category) &&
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

  function saveItem(event: React.FormEvent) {
    event.preventDefault();
    const normalized: CatalogueItem = {
      ...draft,
      name: draft.name.trim(),
      code: draft.code.trim().toUpperCase(),
      status: 'Submitted to Finance',
      rejectionReason: undefined,
    };
    if (!normalized.name || !normalized.code || !normalized.category || !normalized.type) return;
    setItems((current) =>
      current.some((item) => item.id === normalized.id)
        ? current.map((item) => (item.id === normalized.id ? normalized : item))
        : [...current, normalized],
    );
    setSelectedId(normalized.id);
    setEditing(null);
  }

  function deleteItem() {
    if (!deleting) return;
    const remaining = items.filter((item) => item.id !== deleting.id);
    setItems(remaining);
    if (selectedId === deleting.id) setSelectedId(remaining[0]?.id ?? '');
    setDeleting(null);
  }

  function addItemForCategory(categoryName: string) {
    openEditor(undefined, categoryName);
  }

  function deleteItemById(id: string) {
    const remaining = items.filter((item) => item.id !== id);
    setItems(remaining);
    if (selectedId === id) setSelectedId(remaining[0]?.id ?? '');
  }

  return (
    <section className="procurement-page">
      <div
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
              onSectionChange(name);
            }}
          >
            {name}
          </button>
        ))}
      </div>

      {tab === 'Catalogue' ? (
        <>
          <div className="catalogue-filters">
            <label className="search-box">
              <LuSearch size={17} aria-hidden="true" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search item or catalogue code"
              />
            </label>
            <select
              aria-label="Filter by category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option>All categories</option>
              {categories.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
            <select
              aria-label="Filter by item type"
              value={type}
              onChange={(event) => setType(event.target.value)}
            >
              <option>Goods & services</option>
              <option>Goods</option>
              <option>Service</option>
            </select>
            <select
              aria-label="Filter by approval status"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option>All statuses</option>
              <option>Approved</option>
              <option>Under review</option>
              <option>Rejected</option>
            </select>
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
              <span>Showing 1–{visibleItems.length} of 86</span>
              <span>‹ 1 2 ... 18</span>
            </div>
          </section>

          {selected && (
            <section className="card catalogue-detail" aria-live="polite">
              <div>
                <h2>{selected.name}</h2>
                <p>
                  {selected.status} catalogue specification · {selected.category}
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
          onAddItem={addItemForCategory}
        />
      ) : (
        <ProcurementSuppliersSection createRequest={createRequest} />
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
                  <select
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
                  </select>
                </label>
                <label>
                  Type
                  <select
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
                  </select>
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
            <h2 id="delete-item-title">Delete {deleting.name}?</h2>
            <p>This removes the item from the catalogue. This action cannot be undone.</p>
            <div className="modal-actions">
              <button className="secondary-button" onClick={() => setDeleting(null)}>
                Cancel
              </button>
              <button className="danger-confirm-button" onClick={deleteItem}>
                Delete item
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
