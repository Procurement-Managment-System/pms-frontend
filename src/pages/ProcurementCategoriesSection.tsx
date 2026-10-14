import { useEffect, useMemo, useRef, useState } from 'react';
import {
  LuArrowRight,
  LuChevronLeft,
  LuChevronRight,
  LuPlus,
  LuSearch,
  LuTrash2,
  LuX,
} from 'react-icons/lu';

type CategoryType = 'Goods' | 'Services';
type CategoryStatus = 'Active' | 'Inactive';

interface ProcurementCategory {
  id: string;
  name: string;
  code: string;
  type: CategoryType;
  itemCount: number;
  status: CategoryStatus;
  description: string;
}

const initialCategories: ProcurementCategory[] = [
  {
    id: '1',
    name: 'Stationery',
    code: 'CAT-001',
    type: 'Goods',
    itemCount: 24,
    status: 'Active',
    description: 'Writing materials, paper and general office supplies.',
  },
  {
    id: '2',
    name: 'ICT equipment',
    code: 'CAT-002',
    type: 'Goods',
    itemCount: 18,
    status: 'Active',
    description: 'Computers, peripherals and network equipment.',
  },
  {
    id: '3',
    name: 'Furniture',
    code: 'CAT-003',
    type: 'Goods',
    itemCount: 16,
    status: 'Active',
    description: 'Classroom, office and common-area furniture.',
  },
  {
    id: '4',
    name: 'Maintenance services',
    code: 'CAT-004',
    type: 'Services',
    itemCount: 12,
    status: 'Active',
    description: 'Repairs and planned property maintenance.',
  },
  {
    id: '5',
    name: 'Legacy supplies',
    code: 'CAT-005',
    type: 'Goods',
    itemCount: 0,
    status: 'Inactive',
    description: 'Retained historical supply records.',
  },
  {
    id: '6',
    name: 'Cleaning services',
    code: 'CAT-006',
    type: 'Services',
    itemCount: 9,
    status: 'Active',
    description: 'Routine and specialist cleaning services.',
  },
  {
    id: '7',
    name: 'Laboratory supplies',
    code: 'CAT-007',
    type: 'Goods',
    itemCount: 21,
    status: 'Active',
    description: 'Science laboratory consumables and equipment.',
  },
  {
    id: '8',
    name: 'Transport services',
    code: 'CAT-008',
    type: 'Services',
    itemCount: 7,
    status: 'Active',
    description: 'School transport and delivery services.',
  },
  {
    id: '9',
    name: 'Sports equipment',
    code: 'CAT-009',
    type: 'Goods',
    itemCount: 14,
    status: 'Active',
    description: 'Sports, games and physical education equipment.',
  },
  {
    id: '10',
    name: 'Catering services',
    code: 'CAT-010',
    type: 'Services',
    itemCount: 5,
    status: 'Active',
    description: 'Food preparation and event catering.',
  },
  {
    id: '11',
    name: 'Textbooks',
    code: 'CAT-011',
    type: 'Goods',
    itemCount: 32,
    status: 'Active',
    description: 'Curriculum textbooks and teaching references.',
  },
  {
    id: '12',
    name: 'Archived services',
    code: 'CAT-012',
    type: 'Services',
    itemCount: 0,
    status: 'Inactive',
    description: 'Inactive service records retained for reporting.',
  },
];

const emptyCategory: ProcurementCategory = {
  id: '',
  name: '',
  code: '',
  type: '' as CategoryType,
  itemCount: 0,
  status: 'Active',
  description: '',
};

interface CategoryCatalogueItem {
  id: string;
  name: string;
  code: string;
  status: string;
  category: string;
}

interface ProcurementCategoriesSectionProps {
  createRequest: number;
  catalogueItems: CategoryCatalogueItem[];
  onDeleteItem: (id: string) => void;
  onAddItem: (category: string) => void;
}

export function ProcurementCategoriesSection({
  createRequest,
  catalogueItems,
  onDeleteItem,
  onAddItem,
}: ProcurementCategoriesSectionProps) {
  const lastCreateRequest = useRef(createRequest);
  const detailRef = useRef<HTMLElement>(null);
  const [categories, setCategories] = useState(initialCategories);
  const [query, setQuery] = useState('');
  const [type, setType] = useState('Goods & services');
  const [status, setStatus] = useState('All statuses');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState(initialCategories[0].id);
  const [editing, setEditing] = useState<ProcurementCategory | null>(null);
  const [deleting, setDeleting] = useState<ProcurementCategory | null>(null);
  const [viewingItems, setViewingItems] = useState(false);
  const [draft, setDraft] = useState(emptyCategory);
  const pageSize = 5;

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return categories.filter(
      (entry) =>
        (!term || `${entry.name} ${entry.code}`.toLowerCase().includes(term)) &&
        (type === 'Goods & services' || entry.type === type) &&
        (status === 'All statuses' || entry.status === status),
    );
  }, [categories, query, type, status]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);
  const selected = categories.find((entry) => entry.id === selectedId) ?? null;
  const selectedItems = selected
    ? catalogueItems.filter((item) => item.category === selected.name)
    : [];

  function openEditor(category?: ProcurementCategory) {
    const next = category ?? { ...emptyCategory, id: crypto.randomUUID() };
    if (category) setSelectedId(category.id);
    setDraft(next);
    setEditing(next);
  }

  function manageCategory(id: string) {
    setSelectedId(id);
    requestAnimationFrame(() =>
      detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }),
    );
  }

  useEffect(() => {
    if (createRequest !== lastCreateRequest.current) {
      lastCreateRequest.current = createRequest;
      openEditor();
    }
  }, [createRequest]);

  function saveCategory(event: React.FormEvent) {
    event.preventDefault();
    const next = { ...draft, name: draft.name.trim(), code: draft.code.trim().toUpperCase() };
    if (!next.name || !next.code || !next.type) return;
    setCategories((current) =>
      current.some((entry) => entry.id === next.id)
        ? current.map((entry) => (entry.id === next.id ? next : entry))
        : [...current, next],
    );
    setSelectedId(next.id);
    setEditing(null);
  }

  function deleteCategory() {
    if (!deleting) return;
    const remaining = categories.filter((entry) => entry.id !== deleting.id);
    setCategories(remaining);
    if (selectedId === deleting.id) setSelectedId(remaining[0]?.id ?? '');
    setPage((current) => Math.min(current, Math.max(1, Math.ceil(remaining.length / pageSize))));
    setDeleting(null);
  }

  return (
    <section className="category-section">
      <div className="category-filters">
        <label className="search-box">
          <LuSearch size={17} />
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder="Search category name or code"
          />
        </label>
        <select
          value={type}
          onChange={(event) => {
            setType(event.target.value);
            setPage(1);
          }}
          aria-label="Filter category type"
        >
          <option>Goods & services</option>
          <option>Goods</option>
          <option>Services</option>
        </select>
        <select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
          aria-label="Filter category status"
        >
          <option>All statuses</option>
          <option>Active</option>
          <option>Inactive</option>
        </select>
      </div>

      <section className="card category-card">
        <div className="card-heading">
          <h2>Catalogue categories</h2>
          <span>{filtered.length} categories</span>
        </div>
        <div className="overflow-x-auto">
          <table className="category-table">
            <thead>
              <tr>
                <th>Category</th>
                <th>Type</th>
                <th>Catalogue items</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.map((entry) => (
                <tr key={entry.id} className={selectedId === entry.id ? 'selected-row' : ''}>
                  <td>
                    <strong>{entry.name}</strong>
                    <small>{entry.code}</small>
                  </td>
                  <td>{entry.type}</td>
                  <td>{entry.itemCount}</td>
                  <td className={entry.status === 'Active' ? 'success' : ''}>{entry.status}</td>
                  <td>
                    <button className="text-button" onClick={() => manageCategory(entry.id)}>
                      Manage
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="category-pagination">
          <span>
            Showing {filtered.length ? (page - 1) * pageSize + 1 : 0}–
            {Math.min(page * pageSize, filtered.length)} of {filtered.length} categories
          </span>
          <div>
            <span>Rows: 5</span>
            <button
              disabled={page === 1}
              onClick={() => setPage((value) => value - 1)}
              aria-label="Previous page"
            >
              <LuChevronLeft />
            </button>
            {Array.from({ length: pageCount }, (_, index) => (
              <button
                className={page === index + 1 ? 'current' : ''}
                key={index}
                onClick={() => setPage(index + 1)}
              >
                {index + 1}
              </button>
            ))}
            <button
              disabled={page === pageCount}
              onClick={() => setPage((value) => value + 1)}
              aria-label="Next page"
            >
              <LuChevronRight />
            </button>
          </div>
        </div>
      </section>

      {selected && (
        <section ref={detailRef} className="card category-detail">
          <div>
            <small>SELECTED CATEGORY</small>
            <h2>{selected.name}</h2>
            <p>
              {selected.code} · {selected.type} · {selected.itemCount} catalogue items
            </p>
            <span>{selected.description}</span>
            {selected.status === 'Inactive' && (
              <em>
                Inactive categories are hidden from new selections; existing records are retained.
              </em>
            )}
          </div>
          <div>
            <button className="primary-button" onClick={() => openEditor(selected)}>
              Edit category <LuArrowRight size={14} />
            </button>
            <button className="catalogue-edit-button" onClick={() => setViewingItems(true)}>
              View catalogue items <LuArrowRight size={14} />
            </button>
            <button className="danger-button" onClick={() => setDeleting(selected)}>
              <span>Delete category</span>
              <LuTrash2 size={14} />
            </button>
          </div>
        </section>
      )}

      {editing && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={() => setEditing(null)}>
          <section
            className="item-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="category-dialog-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="card-heading">
              <div>
                <h2 id="category-dialog-title">
                  {categories.some((entry) => entry.id === editing.id)
                    ? 'Edit category'
                    : 'Add category'}
                </h2>
                <p>Maintain the category used to organise catalogue items.</p>
              </div>
              <button className="icon-button" aria-label="Close" onClick={() => setEditing(null)}>
                <LuX size={19} />
              </button>
            </div>
            <form onSubmit={saveCategory}>
              <div className="item-form-grid">
                <label>
                  Category name
                  <input
                    required
                    value={draft.name}
                    onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                  />
                </label>
                <label>
                  Category code
                  <input
                    required
                    value={draft.code}
                    onChange={(event) => setDraft({ ...draft, code: event.target.value })}
                  />
                </label>
                <label>
                  Type
                  <select
                    required
                    value={draft.type}
                    onChange={(event) =>
                      setDraft({ ...draft, type: event.target.value as CategoryType })
                    }
                  >
                    <option value="" disabled>
                      Select a type
                    </option>
                    <option>Goods</option>
                    <option>Services</option>
                  </select>
                </label>
                <label>
                  Status
                  <select
                    value={draft.status}
                    onChange={(event) =>
                      setDraft({ ...draft, status: event.target.value as CategoryStatus })
                    }
                  >
                    <option>Active</option>
                    <option>Inactive</option>
                  </select>
                </label>
                <label className="item-description">
                  Description
                  <textarea
                    rows={3}
                    value={draft.description}
                    onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                  />
                </label>
              </div>
              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={() => setEditing(null)}>
                  Cancel
                </button>
                <button className="primary-button" type="submit">
                  Save category
                </button>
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
            aria-labelledby="delete-category-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="danger-icon">
              <LuTrash2 size={20} />
            </div>
            <h2 id="delete-category-title">Delete {deleting.name}?</h2>
            <p>
              This removes the category from the catalogue configuration. This action cannot be
              undone.
            </p>
            {deleting.itemCount > 0 && (
              <p className="delete-warning">
                This category currently contains {deleting.itemCount} catalogue items.
              </p>
            )}
            <div className="modal-actions">
              <button className="secondary-button" onClick={() => setDeleting(null)}>
                Cancel
              </button>
              <button className="danger-confirm-button" onClick={deleteCategory}>
                Delete category
              </button>
            </div>
          </section>
        </div>
      )}
      {viewingItems && selected && (
        <div
          className="drawer-backdrop"
          role="presentation"
          onMouseDown={() => setViewingItems(false)}
        >
          <aside
            className="category-items-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="category-items-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="card-heading">
              <div>
                <h2 id="category-items-title">{selected.name} items</h2>
                <p>View and manage catalogue items assigned to this category.</p>
              </div>
              <button
                className="icon-button"
                aria-label="Close"
                onClick={() => setViewingItems(false)}
              >
                <LuX size={19} />
              </button>
            </div>
            <button
              className="primary-button category-add-item"
              onClick={() => onAddItem(selected.name)}
            >
              <LuPlus size={16} /> Add item to {selected.name}
            </button>
            <div className="category-items-list">
              {selectedItems.length ? (
                selectedItems.map((item) => (
                  <div className="category-item-row" key={item.id}>
                    <div>
                      <strong>{item.name}</strong>
                      <span>
                        {item.code} · {item.status}
                      </span>
                    </div>
                    <button
                      aria-label={`Delete ${item.name}`}
                      className="category-item-delete"
                      onClick={() => onDeleteItem(item.id)}
                    >
                      <LuTrash2 size={16} />
                    </button>
                  </div>
                ))
              ) : (
                <p className="category-items-empty">
                  No catalogue items are assigned to this category.
                </p>
              )}
            </div>
            <div className="drawer-footer">
              <button className="secondary-button" onClick={() => setViewingItems(false)}>
                Close
              </button>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
