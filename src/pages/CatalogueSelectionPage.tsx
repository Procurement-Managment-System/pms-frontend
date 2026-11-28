import { useMemo, useState } from 'react';
import { LuList, LuShoppingCart, LuSquareKanban } from 'react-icons/lu';
import {
  ALL_CATEGORIES,
  ANY_USAGE,
  CatalogueBrowser,
  IN_REQUISITION,
  type CatalogueBrowserItem,
  type CatalogueView,
} from '../components/procurement/CatalogueBrowser.tsx';
import { useApiCollection } from '../hooks/useApiCollection.ts';
import { request } from '../api/client.ts';
import { catalogueCategories } from '../utils/catalogueCategories.ts';
import { useCatalogueCart } from '../components/procurement/CatalogueCart.tsx';
import { Toast, ToastRegion, type ToastTone } from '../design-system/index.ts';
import '../styles/procurement/catalogueSelection.css';

interface CatalogueApiItem {
  categories?: string[];
  id: number;
  name: string;
  description: string;
  category: string;
  type: 'goods' | 'services';
  is_active: boolean;
  code?: string;
  unit?: string;
  usage?: 'Low' | 'High';
  request_count?: number;
  requested_quantity?: number;
}
type SortOption = 'Most requested first' | 'Name A-Z' | 'Name Z-A';
interface CatalogueSelectionPageProps {
  canDelete?: boolean;
  variant?: 'standard' | 'requester';
  onOtherRequest: () => void;
  onEditDraft: (draftId: number) => void;
}
const VIEW_STORAGE_KEY = 'greenhill:catalogue-view';
const MAX_TOASTS = 3;
/** Confirmations close themselves; errors stay until the user closes them. */
const SUCCESS_TOAST_MS = 4000;
let toastSequence = 0;

interface CatalogueToast {
  id: number;
  tone: ToastTone;
  message: string;
}

function savedView(): CatalogueView {
  try {
    return localStorage.getItem(VIEW_STORAGE_KEY) === 'board' ? 'board' : 'list';
  } catch {
    return 'list';
  }
}

export function CatalogueSelectionPage({
  canDelete = false,
  variant = 'standard',
  onOtherRequest,
}: CatalogueSelectionPageProps) {
  const catalogue = useApiCollection<CatalogueApiItem>(
    '/api/catalogue/items/?for_request=true',
    true,
    false,
    { pageSize: 500, progressive: true },
  );
  const categoryApi = useApiCollection<{ id: string; name: string; status: string }>(
    '/api/frontend/categories/?for_request=true',
    canDelete,
    false,
    { pageSize: 500, progressive: true },
  );
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(ALL_CATEGORIES);
  const [type, setType] = useState('Goods & services');
  const [usage, setUsage] = useState(ANY_USAGE);
  const [sort, setSort] = useState<SortOption>('Name A-Z');
  const [view, setView] = useState<CatalogueView>(savedView);
  const [toasts, setToasts] = useState<CatalogueToast[]>([]);
  const { basket, setBasket, setOpen: openCart } = useCatalogueCart();
  const quantities = useMemo(
    () => new Map(basket.map((entry) => [entry.item.id, entry.quantity])),
    [basket],
  );
  function showToast(message: string, tone: ToastTone = 'success') {
    toastSequence += 1;
    const toast = { id: toastSequence, tone, message };
    // Repeating a message moves it to the front instead of stacking copies.
    setToasts((current) =>
      [...current.filter((entry) => entry.message !== message), toast].slice(-MAX_TOASTS),
    );
  }
  function dismissToast(id: number) {
    setToasts((current) => current.filter((entry) => entry.id !== id));
  }
  // Once items are on screen, a failed action or refresh is shown as a toast and the list stays.
  // Only a catalogue that never loaded shows the in-panel error with Try again.
  const loadError = catalogue.records.length ? '' : catalogue.error;
  const actionError = (catalogue.records.length ? catalogue.error : '') || categoryApi.error;
  function dismissActionError() {
    if (catalogue.records.length) catalogue.setError('');
    categoryApi.setError('');
  }
  function changeView(next: CatalogueView) {
    setView(next);
    // The board already groups by category, so it always shows every category.
    if (next === 'board') setCategory(ALL_CATEGORIES);
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, next);
    } catch {
      // The choice still applies for this visit when storage is unavailable.
    }
  }
  const approvedItems = useMemo<CatalogueBrowserItem[]>(
    () =>
      catalogue.records
        .filter((item) => item.is_active)
        .map((item) => ({
          id: item.id,
          name: item.name,
          description: item.description,
          category: item.category,
          categories: catalogueCategories(item),
          type: item.type === 'services' ? 'Service' : 'Goods',
          code: item.code ?? '',
          unit: item.unit ?? '',
          usage: item.usage,
          requestCount: item.request_count,
          requestedQuantity: item.requested_quantity,
        })),
    [catalogue.records],
  );
  const demandCounts = useMemo(
    () => new Map(approvedItems.map((item) => [item.id, item.requestCount ?? 0])),
    [approvedItems],
  );
  const filteredItems = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return approvedItems
      .filter(
        (item) =>
          (!term ||
            `${item.name} ${item.code} ${item.description} ${catalogueCategories(item).join(' ')}`
              .toLocaleLowerCase()
              .includes(term)) &&
          (category === ALL_CATEGORIES || catalogueCategories(item).includes(category)) &&
          (type === 'Goods & services' ||
            (type === IN_REQUISITION ? quantities.has(item.id) : item.type === type)) &&
          (usage === ANY_USAGE || item.usage === usage),
      )
      .sort((a, b) =>
        sort === 'Name Z-A'
          ? b.name.localeCompare(a.name)
          : sort === 'Most requested first'
            ? (b.requestCount ?? 0) - (a.requestCount ?? 0) || a.name.localeCompare(b.name)
            : a.name.localeCompare(b.name),
      );
  }, [approvedItems, query, category, type, usage, sort, quantities]);
  const totalSelectedQuantity = basket.reduce((total, entry) => total + entry.quantity, 0);
  function selectItem(item: CatalogueBrowserItem) {
    if (basket[0] && basket[0].item.type !== item.type) {
      showToast(
        'Goods and services need separate requisitions. Complete this request before adding another type.',
        'error',
      );
      return;
    }
    setBasket((current) => {
      const existing = current.find((entry) => entry.item.id === item.id);
      return existing
        ? current.map((entry) =>
            entry.item.id === item.id ? { ...entry, quantity: entry.quantity + 1 } : entry,
          )
        : [...current, { item, quantity: 1 }];
    });
    showToast(`${item.name} added to the requisition.`);
  }
  return (
    <section
      className={`catalogue-selection-page ${variant === 'requester' ? 'catalogue-selection-page--requester' : ''}`}
      aria-labelledby="catalogue-heading"
    >
      <header className="catalogue-selection-heading">
        <div>
          <h1 id="catalogue-heading">Item Categorization</h1>
          <p>Browse approved items and services.</p>
        </div>
        <div className="catalogue-selection-actions">
          <div className="catalogue-view-switch" role="group" aria-label="Catalogue view">
            <button
              type="button"
              aria-pressed={view === 'board'}
              onClick={() => changeView('board')}
            >
              <LuSquareKanban size={16} aria-hidden="true" /> Board
            </button>
            <button type="button" aria-pressed={view === 'list'} onClick={() => changeView('list')}>
              <LuList size={16} aria-hidden="true" /> List
            </button>
          </div>
          <button type="button" className="catalogue-other-button" onClick={onOtherRequest}>
            Other
          </button>
          <button
            type="button"
            className="catalogue-create-request"
            disabled={!totalSelectedQuantity}
            onClick={() => openCart(true)}
          >
            <LuShoppingCart size={16} aria-hidden="true" /> Requisition ({totalSelectedQuantity})
          </button>
        </div>
      </header>
      <ToastRegion>
        {actionError && (
          <Toast tone="error" duration={null} onDismiss={dismissActionError}>
            {actionError}
          </Toast>
        )}
        {toasts.map((toast) => (
          <Toast
            key={toast.id}
            tone={toast.tone}
            duration={toast.tone === 'error' ? null : SUCCESS_TOAST_MS}
            onDismiss={() => dismissToast(toast.id)}
          >
            {toast.message}
          </Toast>
        ))}
      </ToastRegion>
      <CatalogueBrowser
        allItems={approvedItems}
        items={filteredItems}
        view={view}
        category={category}
        query={query}
        type={type}
        usage={usage}
        sort={sort}
        quantities={quantities}
        demand={demandCounts}
        loading={catalogue.loading}
        error={loadError}
        busy={catalogue.busy || categoryApi.busy}
        selectedCount={totalSelectedQuantity}
        showReviewAction={false}
        onCategory={setCategory}
        onQuery={setQuery}
        onType={setType}
        onUsage={setUsage}
        onSort={(value) => setSort(value as SortOption)}
        onRequest={selectItem}
        onReview={() => openCart(true)}
        onRemove={(item) =>
          setBasket((current) => current.filter((entry) => entry.item.id !== item.id))
        }
        onRetry={() => {
          catalogue.reload();
          categoryApi.reload();
        }}
        onDeleteCategory={
          canDelete
            ? async (name) => {
                const entry = categoryApi.records.find(
                  (entry) => entry.name === name && entry.status === 'Active',
                );
                if (!entry || categoryApi.busy) return;
                if (
                  !window.confirm(
                    `Delete "${name}"? Items only in this category will be removed. Shared items stay in their other categories. Past requests will be kept.`,
                  )
                )
                  return;
                const deleted = await categoryApi.run(async () => {
                  await request(`/api/frontend/categories/${encodeURIComponent(entry.id)}/`, {
                    method: 'DELETE',
                  });
                  return true;
                });
                if (!deleted) return;
                const removedIds = new Set(
                  approvedItems
                    .filter(
                      (item) =>
                        catalogueCategories(item).includes(name) &&
                        catalogueCategories(item).length === 1,
                    )
                    .map((item) => item.id),
                );
                setBasket((current) => current.filter((entry) => !removedIds.has(entry.item.id)));
                setCategory(ALL_CATEGORIES);
                showToast(
                  `Category "${name}" deleted. Shared items remain in their other categories.`,
                );
                for (const path of [
                  '/api/catalogue/items/',
                  '/api/frontend/catalogue/',
                  '/api/frontend/categories/',
                ]) {
                  window.dispatchEvent(
                    new CustomEvent('greenhill:records-changed', { detail: { path } }),
                  );
                }
              }
            : undefined
        }
        onDelete={
          canDelete
            ? async (item) => {
                if (
                  !window.confirm(
                    `Delete "${item.name}" from the catalogue? Existing requests will be kept.`,
                  )
                )
                  return;
                if (await catalogue.remove(item.id)) {
                  setBasket((current) => current.filter((entry) => entry.item.id !== item.id));
                  showToast(`${item.name} was deleted from the catalogue.`);
                }
              }
            : undefined
        }
      />
    </section>
  );
}
