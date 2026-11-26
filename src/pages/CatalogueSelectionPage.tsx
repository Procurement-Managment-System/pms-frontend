import { useMemo, useState } from 'react';
import { LuShoppingCart } from 'react-icons/lu';
import {
  CatalogueBrowser,
  type CatalogueBrowserItem,
} from '../components/procurement/CatalogueBrowser.tsx';
import { useApiCollection } from '../hooks/useApiCollection.ts';
import { request } from '../api/client.ts';
import { catalogueCategories } from '../utils/catalogueCategories.ts';
import { useCatalogueCart } from '../components/procurement/CatalogueCart.tsx';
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
const PAGE_SIZE = 24;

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
  const [category, setCategory] = useState('All categories');
  const [type, setType] = useState('Goods & services');
  const [sort, setSort] = useState<SortOption>('Name A-Z');
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState('');
  const { basket, setBasket, setOpen: openCart } = useCatalogueCart();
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
          (category === 'All categories' || catalogueCategories(item).includes(category)) &&
          (type === 'Goods & services' || item.type === type),
      )
      .sort((a, b) =>
        sort === 'Name Z-A'
          ? b.name.localeCompare(a.name)
          : sort === 'Most requested first'
            ? (b.requestCount ?? 0) - (a.requestCount ?? 0) || a.name.localeCompare(b.name)
            : a.name.localeCompare(b.name),
      );
  }, [approvedItems, query, category, type, sort]);
  const totalSelectedQuantity = basket.reduce((total, entry) => total + entry.quantity, 0);
  function selectItem(item: CatalogueBrowserItem) {
    if (basket[0] && basket[0].item.type !== item.type) {
      setNotice(
        'Goods and services need separate requisitions. Complete this request before adding another type.',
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
    setNotice(`${item.name} added to the requisition.`);
  }
  return (
    <section className={`catalogue-selection-page ${variant === 'requester' ? 'catalogue-selection-page--requester' : ''}`} aria-labelledby="catalogue-heading">
      <header className="catalogue-selection-heading">
        <div>
          <h1 id="catalogue-heading">Item Categorization</h1>
          <p>Browse approved items and services.</p>
        </div>
        <div className="catalogue-selection-actions">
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
      {notice && (
        <p className="catalogue-feedback" role="status">
          {notice}
        </p>
      )}
      <CatalogueBrowser
        allItems={approvedItems}
        items={filteredItems.slice(0, page * PAGE_SIZE)}
        total={filteredItems.length}
        category={category}
        query={query}
        type={type}
        sort={sort}
        quantities={new Map(basket.map((entry) => [entry.item.id, entry.quantity]))}
        demand={demandCounts}
        loading={catalogue.loading}
        error={catalogue.error || categoryApi.error}
        busy={catalogue.busy || categoryApi.busy}
        selectedCount={totalSelectedQuantity}
        showReviewAction={false}
        onCategory={(value) => {
          setCategory(value);
          setPage(1);
        }}
        onQuery={(value) => {
          setQuery(value);
          setPage(1);
        }}
        onType={(value) => {
          setType(value);
          setPage(1);
        }}
        onSort={(value) => {
          setSort(value as SortOption);
          setPage(1);
        }}
        onRequest={selectItem}
        onReview={() => openCart(true)}
        onRemove={(item) =>
          setBasket((current) => current.filter((entry) => entry.item.id !== item.id))
        }
        onMore={() => setPage((current) => current + 1)}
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
                setCategory('All categories');
                setPage(1);
                setNotice(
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
                  setNotice(`${item.name} was deleted from the catalogue.`);
                }
              }
            : undefined
        }
      />
    </section>
  );
}
