import { useApiCollection } from '../../hooks/useApiCollection.ts';
import { catalogueCategories } from '../../utils/catalogueCategories.ts';
import { ApiFeedback } from '../ui/ApiFeedback.tsx';
import { useCurrentSessionUser } from '../../access/CurrentSessionContext.ts';
import { accessProfileForRoles } from '../../access/roleProfiles.ts';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  LuArrowRight,
  LuChevronLeft,
  LuChevronRight,
  LuPlus,
  LuTrash2,
  LuX,
} from 'react-icons/lu';
import { SearchInput, SearchableSelect } from '../../design-system/ui/index.ts';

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
  categories?: string[];
  id: string;
  name: string;
  code: string;
  status: string;
  category: string;
}

interface ProcurementCategoriesSectionProps {
  createRequest: number;
  catalogueItems: CategoryCatalogueItem[];
  onDeleteItem: (id: string) => Promise<boolean>;
  catalogueApiError: string;
  catalogueApiBusy: boolean;
  onAddItem: (category: string) => void;
}

export function ProcurementCategoriesSection({
  createRequest,
  catalogueItems,
  onDeleteItem,
  onAddItem,
  catalogueApiError,
  catalogueApiBusy,
}: ProcurementCategoriesSectionProps) {
  const session = useCurrentSessionUser();
  const canDeleteCategory = accessProfileForRoles(session?.roles ?? [])?.id === 'system-admin';
  const lastCreateRequest = useRef(createRequest);
  const detailRef = useRef<HTMLElement>(null);
  const api = useApiCollection<ProcurementCategory>('/api/frontend/categories/');
  const categories = api.records;
  const [query, setQuery] = useState('');
  const [type, setType] = useState('Goods & services');
  const [status, setStatus] = useState('All statuses');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState('');
  const [editing, setEditing] = useState<ProcurementCategory | null>(null);
  const [deleting, setDeleting] = useState<ProcurementCategory | null>(null);
  const [viewingItems, setViewingItems] = useState(false);
  const [draft, setDraft] = useState(emptyCategory);
  const pageSize = 20;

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
    ? catalogueItems.filter((item) => catalogueCategories(item).includes(selected.name))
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

  async function saveCategory(event: React.FormEvent) {
    event.preventDefault();
    const next = { ...draft, name: draft.name.trim(), code: draft.code.trim().toUpperCase() };
    if (!next.name || !next.code || !next.type) return;
    const saved = await api.save(next);
    if (!saved) return;
    setSelectedId(saved.id);
    setEditing(null);
  }

  async function deleteCategory() {
    if (!deleting) return;
    const remaining = categories.filter((entry) => entry.id !== deleting.id);
    if (!(await api.remove(deleting.id))) return;
    for (const path of ['/api/catalogue/items/', '/api/frontend/catalogue/']) {
      window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path } }));
    }
    if (selectedId === deleting.id) setSelectedId(remaining[0]?.id ?? '');
    setPage((current) => Math.min(current, Math.max(1, Math.ceil(remaining.length / pageSize))));
    setDeleting(null);
  }

  return (
    <section className="category-section">
      <ApiFeedback {...api} />
      <div className="category-filters">
        <div className="min-w-0"><SearchInput value={query} onValueChange={(value) => {
              setQuery(value);
              setPage(1);
            }} placeholder="Search category name or code" /></div>
        <SearchableSelect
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
        </SearchableSelect>
        <SearchableSelect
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
        </SearchableSelect>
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
            {canDeleteCategory && <button className="catalogue-delete-button" onClick={() => setDeleting(selected)}>
              <span>Delete category</span>
              <LuTrash2 size={14} />
            </button>}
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
              <ApiFeedback {...api} />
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
                  <SearchableSelect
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
                  </SearchableSelect>
                </label>
                <label>
                  Status
                  <SearchableSelect
                    value={draft.status}
                    onChange={(event) =>
                      setDraft({ ...draft, status: event.target.value as CategoryStatus })
                    }
                  >
                    <option>Active</option>
                    <option>Inactive</option>
                  </SearchableSelect>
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
            <ApiFeedback {...api} />
            <p>
              Items only in this category will be removed. Shared items stay in their other
              categories. Past requests will be kept.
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
              <button
                className="danger-confirm-button"
                disabled={api.busy}
                onClick={deleteCategory}
              >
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
              <ApiFeedback
                {...api}
                error={catalogueApiError || api.error}
                busy={catalogueApiBusy || api.busy}
              />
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
                      disabled={catalogueApiBusy || api.busy}
                      onClick={async () => {
                        if (await onDeleteItem(item.id)) api.reload();
                      }}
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
