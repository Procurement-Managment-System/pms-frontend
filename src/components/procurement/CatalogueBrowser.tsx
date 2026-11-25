import { useMemo, useState } from 'react';
import {
  LuCheck,
  LuLayers,
  LuPackage,
  LuSearch,
  LuShoppingCart,
  LuTrash2,
  LuWrench,
  LuX,
} from 'react-icons/lu';
import { catalogueCategories } from '../../utils/catalogueCategories.ts';
import './catalogueBrowser.css';
import { SearchInput, SearchableSelect } from '../../design-system/ui/index.ts';

export interface CatalogueBrowserItem {
  id: number;
  name: string;
  description: string;
  category: string;
  categories?: string[];
  type: 'Goods' | 'Service';
  code: string;
  unit: string;
  usage?: 'Low' | 'High';
  requestCount?: number;
  requestedQuantity?: number;
}

export function CatalogueBrowser({
  allItems,
  items,
  total,
  category,
  query,
  type,
  sort,
  quantities,
  demand,
  loading,
  error,
  busy,
  selectedCount,
  onCategory,
  onQuery,
  onType,
  onSort,
  onRequest,
  onRemove,
  onDelete,
  onDeleteCategory,
  onMore,
  onRetry,
  onReview,
  showReviewAction = true,
}: {
  allItems: CatalogueBrowserItem[];
  items: CatalogueBrowserItem[];
  total: number;
  category: string;
  query: string;
  type: string;
  sort: string;
  quantities: Map<number, number>;
  demand: Map<number, number>;
  loading: boolean;
  error: string;
  busy: boolean;
  selectedCount: number;
  onCategory: (name: string) => void;
  onQuery: (value: string) => void;
  onType: (value: string) => void;
  onSort: (value: string) => void;
  onRequest: (item: CatalogueBrowserItem) => void;
  onRemove?: (item: CatalogueBrowserItem) => void;
  onDelete?: (item: CatalogueBrowserItem) => void;
  onDeleteCategory?: (name: string) => void;
  onMore: () => void;
  onRetry: () => void;
  onReview: () => void;
  showReviewAction?: boolean;
}) {
  const [categorySearch, setCategorySearch] = useState('');
  const groups = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of allItems) {
      if (type !== 'Goods & services' && item.type !== type) continue;
      for (const name of catalogueCategories(item)) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return [...counts].sort(([a], [b]) => a.localeCompare(b));
  }, [allItems, type]);
  const filteredGroups = groups.filter(([name]) =>
    name.toLowerCase().includes(categorySearch.trim().toLowerCase()),
  );
  return (
    <section className="catalogue-browser" aria-label="Catalogue browser">
      <aside className="catalogue-browser-sidebar">
        <h2>
          <LuLayers size={18} aria-hidden="true" />
          Categories <small>{groups.length}</small>
        </h2>
        <div className="min-w-0">
          <SearchInput
            value={categorySearch}
            onValueChange={setCategorySearch}
            placeholder="Find a category"
            aria-label="Find a catalogue category"
          />
        </div>
        <nav aria-label="Browse catalogue categories">
          <button
            type="button"
            aria-current={category === 'All categories' ? 'true' : undefined}
            onClick={() => onCategory('All categories')}
          >
            <span>All categories</span>
            <small>
              {allItems.filter((item) => type === 'Goods & services' || item.type === type).length}
            </small>
          </button>
          {filteredGroups.map(([name, count]) => (
            <button
              key={name}
              type="button"
              aria-current={category === name ? 'true' : undefined}
              onClick={() => onCategory(name)}
            >
              <span>{name}</span>
              <small>{count}</small>
            </button>
          ))}
          {!filteredGroups.length && (
            <p className="catalogue-browser-empty">No matching categories.</p>
          )}
        </nav>
      </aside>
      <div className="catalogue-browser-main">
        <header className="catalogue-browser-heading">
          <div>
            <span className="catalogue-browser-eyebrow">APPROVED CATALOGUE</span>
            <h2>{category}</h2>
            <p>{total.toLocaleString()} items</p>
            {onDeleteCategory && category !== 'All categories' && (
              <button
                type="button"
                disabled={busy}
                className="catalogue-delete-button mt-2"
                onClick={() => onDeleteCategory(category)}
              >
                <LuTrash2 size={16} aria-hidden="true" /> Delete category
              </button>
            )}
          </div>
          {showReviewAction && (
            <button
              type="button"
              className="catalogue-browser-review"
              disabled={!selectedCount}
              onClick={onReview}
            >
              <LuShoppingCart size={16} aria-hidden="true" />
              Review requisition ({selectedCount})
            </button>
          )}
        </header>
        <div className="catalogue-browser-toolbar">
          <label className="catalogue-browser-search module-search-frame">
            <LuSearch size={17} aria-hidden="true" />
            <input
              type="search"
              aria-label="Search catalogue items"
              placeholder="Find an item, code or description"
              value={query}
              onChange={(event) => onQuery(event.target.value)}
            />
            {query && (
              <button type="button" aria-label="Clear item search" onClick={() => onQuery('')}>
                <LuX size={14} />
              </button>
            )}
          </label>
          <label>
            <span className="sr-only">Item type</span>
            <SearchableSelect
              aria-label="Catalogue item type"
              value={type}
              onChange={(event) => onType(event.target.value)}
            >
              <option>Goods &amp; services</option>
              <option>Goods</option>
              <option>Service</option>
            </SearchableSelect>
          </label>
          <label>
            <span className="sr-only">Sort catalogue</span>
            <SearchableSelect
              aria-label="Sort catalogue"
              value={sort}
              onChange={(event) => onSort(event.target.value)}
            >
              <option>Most requested first</option>
              <option>Name A-Z</option>
              <option>Name Z-A</option>
            </SearchableSelect>
          </label>
        </div>
        {error ? (
          <div role="alert" className="catalogue-browser-empty">
            Catalogue could not be loaded. {error}{' '}
            <button type="button" onClick={onRetry}>
              Try again
            </button>
          </div>
        ) : loading && !allItems.length ? (
          <p role="status" className="catalogue-browser-empty">
            Loading approved items…
          </p>
        ) : (
          <>
            {loading && <p role="status">Loading more items…</p>}
            {!items.length && !loading && (
              <div className="catalogue-browser-empty">
                <LuPackage size={28} aria-hidden="true" />
                <h3>{allItems.length ? 'No matching items' : 'No approved items yet'}</h3>
                <p>
                  {allItems.length
                    ? 'Try another category or clear your filters.'
                    : 'Items appear here after Finance approval.'}
                </p>
                {allItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onCategory('All categories');
                      onQuery('');
                      onType('Goods & services');
                    }}
                  >
                    Clear filters
                  </button>
                )}
              </div>
            )}
            <div className="catalogue-browser-items">
              {items.map((item) => {
                const quantity = quantities.get(item.id) ?? 0;
                const Icon = item.type === 'Service' ? LuWrench : LuPackage;
                return (
                  <article key={item.id} className="catalogue-browser-item">
                    <div className="catalogue-browser-item-heading">
                      <span className="catalogue-browser-item-icon">
                        <Icon size={20} aria-hidden="true" />
                      </span>
                      <div>
                        <span className="catalogue-browser-item-code">
                          {item.code || 'No code'} · {item.type}
                        </span>
                        <h3>{item.name}</h3>
                      </div>
                      {onDelete && (
                        <button
                          type="button"
                          className="catalogue-browser-delete"
                          disabled={busy}
                          aria-label={`Delete ${item.name}`}
                          onClick={() => onDelete(item)}
                        >
                          <LuTrash2 size={16} />
                        </button>
                      )}
                    </div>
                    <div
                      className="catalogue-browser-tags"
                      aria-label={`Categories for ${item.name}`}
                    >
                      {catalogueCategories(item).map((name) => (
                        <button key={name} type="button" onClick={() => onCategory(name)}>
                          {name}
                        </button>
                      ))}
                    </div>
                    {item.description && (
                      <details className="catalogue-browser-description">
                        <summary>Description & source</summary>
                        <p>{item.description}</p>
                      </details>
                    )}
                    <div className="flex flex-wrap gap-3 text-sm text-muted">
                      <span>Unit: {item.unit || 'Not set'}</span>
                      {item.usage && (
                        <span title={`${item.requestCount ?? 0} requests in 90 days`}>
                          {item.usage} usage
                        </span>
                      )}
                    </div>
                    <footer>
                      <span>
                        {quantity
                          ? `${quantity} in requisition`
                          : `${item.requestCount ?? demand.get(item.id) ?? 0} requests`}
                      </span>
                      {quantity > 0 && onRemove && (
                        <button
                          type="button"
                          className="catalogue-browser-remove"
                          aria-label={`Remove ${item.name} from cart`}
                          onClick={() => onRemove(item)}
                        >
                          <LuTrash2 size={14} aria-hidden="true" />
                          Remove
                        </button>
                      )}
                      <button
                        type="button"
                        className="catalogue-browser-request"
                        disabled={busy}
                        aria-label={`${quantity ? 'Add another' : 'Request'} ${item.name}`}
                        onClick={() => onRequest(item)}
                      >
                        {quantity ? (
                          <LuCheck size={15} aria-hidden="true" />
                        ) : (
                          <LuShoppingCart size={15} aria-hidden="true" />
                        )}
                        {quantity ? 'Add another' : 'Request'}
                      </button>
                    </footer>
                  </article>
                );
              })}
            </div>
            {total > 0 && (
              <div className="catalogue-browser-more">
                <span>
                  Showing {items.length.toLocaleString()} of {total.toLocaleString()} items
                </span>
                {items.length < total && (
                  <button type="button" onClick={onMore}>
                    Show more items
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
