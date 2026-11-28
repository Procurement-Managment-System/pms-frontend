import { useMemo } from 'react';
import { LuShoppingCart, LuTrash2 } from 'react-icons/lu';
import { catalogueCategories } from '../../utils/catalogueCategories.ts';
import { CatalogueBoard } from './CatalogueBoard.tsx';
import { CatalogueItemActions, DemandMeter, TypeLabel } from './CatalogueItemParts.tsx';
import './catalogueBrowser.css';
import {
  Button,
  EmptyState,
  FilterPills,
  ListTable,
  SearchInput,
  SearchableSelect,
  TableToolbar,
  type DataTableColumn,
} from '../../design-system/index.ts';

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

export type CatalogueView = 'list' | 'board';
export const ALL_CATEGORIES = 'All categories';
export const ANY_USAGE = 'Any usage';
/** Type pill that narrows the catalogue to items already in the requisition. */
export const IN_REQUISITION = 'In requisition';
const LIST_PAGE_SIZE = 10;

interface CatalogueBrowserProps {
  allItems: CatalogueBrowserItem[];
  /** Every item that matches the current filters, already sorted. */
  items: CatalogueBrowserItem[];
  view?: CatalogueView;
  category: string;
  query: string;
  /** 'Goods & services', 'Goods', 'Service' or IN_REQUISITION. */
  type: string;
  usage?: string;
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
  onUsage?: (value: string) => void;
  onSort: (value: string) => void;
  onRequest: (item: CatalogueBrowserItem) => void;
  onRemove?: (item: CatalogueBrowserItem) => void;
  onDelete?: (item: CatalogueBrowserItem) => void;
  onDeleteCategory?: (name: string) => void;
  onRetry: () => void;
  onReview: () => void;
  showReviewAction?: boolean;
}

/** Approved catalogue as a paginated list or a category board, with one shared filter bar. */
export function CatalogueBrowser({
  allItems,
  items,
  view = 'list',
  category,
  query,
  type,
  usage = ANY_USAGE,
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
  onUsage = () => {},
  onSort,
  onRequest,
  onRemove,
  onDelete,
  onDeleteCategory,
  onRetry,
  onReview,
  showReviewAction = true,
}: CatalogueBrowserProps) {
  const groups = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of allItems) {
      for (const name of catalogueCategories(item)) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return [...counts].sort(([a], [b]) => a.localeCompare(b));
  }, [allItems]);
  const countWhere = (match: (item: CatalogueBrowserItem) => boolean) =>
    allItems.filter(match).length;
  const requestsFor = (item: CatalogueBrowserItem) => item.requestCount ?? demand.get(item.id) ?? 0;
  const maxRequests = Math.max(1, ...allItems.map(requestsFor));
  const quantityOf = (item: CatalogueBrowserItem) => quantities.get(item.id) ?? 0;
  const firstLoad = loading && !allItems.length;
  const loadError = error ? `Catalogue could not be loaded. ${error}` : '';
  const empty = {
    title: allItems.length ? 'No matching items' : 'No approved items yet',
    description: allItems.length
      ? 'Try another category or clear your filters.'
      : 'Items appear here after Finance approval.',
    action: allItems.length ? (
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          onCategory(ALL_CATEGORIES);
          onQuery('');
          onType('Goods & services');
          onUsage(ANY_USAGE);
        }}
      >
        Clear filters
      </Button>
    ) : undefined,
  };
  const actions = (item: CatalogueBrowserItem) => (
    <CatalogueItemActions
      item={item}
      quantity={quantityOf(item)}
      busy={busy}
      onRequest={onRequest}
      onRemove={onRemove}
      onDelete={onDelete}
    />
  );

  const toolbar = (
    <>
      <TableToolbar
        search={
          <SearchInput
            value={query}
            onValueChange={onQuery}
            placeholder="Find an item, code or description"
            aria-label="Search catalogue items"
          />
        }
        filters={
          <>
            {view === 'list' && (
              <div>
                <SearchableSelect
                  aria-label="Catalogue category"
                  searchPlaceholder="Find a category"
                  value={category}
                  onChange={(event) => onCategory(event.target.value)}
                >
                  <option value={ALL_CATEGORIES}>{ALL_CATEGORIES}</option>
                  {groups.map(([name, count]) => (
                    <option key={name} value={name}>
                      {`${name} (${count})`}
                    </option>
                  ))}
                </SearchableSelect>
              </div>
            )}
            <div>
              <SearchableSelect
                aria-label="Catalogue usage"
                value={usage}
                onChange={(event) => onUsage(event.target.value)}
              >
                <option>{ANY_USAGE}</option>
                <option value="High">High usage</option>
                <option value="Low">Low usage</option>
              </SearchableSelect>
            </div>
            <div>
              <SearchableSelect
                aria-label="Sort catalogue"
                value={sort}
                onChange={(event) => onSort(event.target.value)}
              >
                <option>Most requested first</option>
                <option>Name A-Z</option>
                <option>Name Z-A</option>
              </SearchableSelect>
            </div>
          </>
        }
      />
      <div className="catalogue-browser-scopes">
        <FilterPills
          label="Filter catalogue by type"
          value={type}
          onValueChange={onType}
          options={[
            { value: 'Goods & services', label: 'All', count: allItems.length },
            { value: 'Goods', label: 'Goods', count: countWhere((item) => item.type === 'Goods') },
            {
              value: 'Service',
              label: 'Services',
              count: countWhere((item) => item.type === 'Service'),
            },
            {
              value: IN_REQUISITION,
              label: IN_REQUISITION,
              count: countWhere((item) => quantityOf(item) > 0),
            },
          ]}
        />
        <div className="catalogue-browser-scope-actions">
          {loading && !firstLoad && (
            <p role="status" className="catalogue-browser-loading">
              Loading more items…
            </p>
          )}
          {onDeleteCategory && view === 'list' && category !== ALL_CATEGORIES && (
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              className="catalogue-browser-delete"
              iconStart={<LuTrash2 size={15} />}
              onClick={() => onDeleteCategory(category)}
            >
              Delete category
            </Button>
          )}
          {showReviewAction && (
            <Button
              size="sm"
              disabled={!selectedCount}
              iconStart={<LuShoppingCart size={15} />}
              onClick={onReview}
            >
              Review requisition ({selectedCount})
            </Button>
          )}
        </div>
      </div>
    </>
  );

  if (view === 'board') {
    return (
      <section className="catalogue-browser list-table-panel" aria-label="Catalogue board">
        <div className="list-table-heading">
          <h2>{ALL_CATEGORIES}</h2>
          <span className="text-xs text-muted">
            {firstLoad ? 'Loading…' : `${items.length.toLocaleString()} items`}
          </span>
        </div>
        {toolbar}
        {loadError ? (
          <div role="alert" className="catalogue-browser-alert">
            <p>{loadError}</p>
            <Button variant="outline" size="sm" onClick={onRetry}>
              Try again
            </Button>
          </div>
        ) : firstLoad ? (
          <p role="status" className="catalogue-browser-alert">
            Loading approved items…
          </p>
        ) : !items.length ? (
          <EmptyState {...empty} />
        ) : (
          <CatalogueBoard
            items={items}
            quantityOf={quantityOf}
            requestsFor={requestsFor}
            actions={actions}
            busy={busy}
            onDeleteCategory={onDeleteCategory}
          />
        )}
      </section>
    );
  }

  const columns: DataTableColumn<CatalogueBrowserItem>[] = [
    {
      key: 'code',
      header: 'Code',
      className: 'whitespace-nowrap',
      cell: (item) => <span className="catalogue-browser-code">{item.code || 'No code'}</span>,
    },
    {
      key: 'item',
      header: 'Item',
      cell: (item) => (
        <div className="catalogue-browser-name">
          <strong>{item.name}</strong>
          {item.description && <span title={item.description}>{item.description}</span>}
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      hideBelow: 'lg',
      cell: (item) => (
        <div className="catalogue-browser-tags" aria-label={`Categories for ${item.name}`}>
          {catalogueCategories(item).map((name) => (
            <button key={name} type="button" onClick={() => onCategory(name)}>
              {name}
            </button>
          ))}
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      hideBelow: 'xl',
      className: 'whitespace-nowrap',
      cell: (item) => <TypeLabel type={item.type} />,
    },
    {
      key: 'unit',
      header: 'Unit',
      hideBelow: 'md',
      className: 'whitespace-nowrap',
      cell: (item) => item.unit || 'Not set',
    },
    {
      key: 'demand',
      header: 'Demand',
      hideBelow: 'md',
      cell: (item) => (
        <DemandMeter usage={item.usage} requests={requestsFor(item)} maxRequests={maxRequests} />
      ),
    },
    {
      key: 'selected',
      header: IN_REQUISITION,
      hideBelow: 'lg',
      className: 'whitespace-nowrap',
      cell: (item) =>
        quantityOf(item) ? (
          <span className="catalogue-browser-selected">{quantityOf(item)} in requisition</span>
        ) : (
          <span className="text-muted">Not added</span>
        ),
    },
    { key: 'action', header: 'Action', align: 'end', cell: actions },
  ];

  return (
    <div className="catalogue-browser">
      <ListTable
        label="Approved catalogue items"
        title={category}
        countLabel={`${items.length.toLocaleString()} items`}
        toolbar={toolbar}
        columns={columns}
        rows={items}
        rowKey={(item) => item.id}
        pageSize={LIST_PAGE_SIZE}
        pageResetKey={JSON.stringify([query, category, type, usage, sort])}
        loading={firstLoad}
        error={loadError || null}
        onRetry={onRetry}
        empty={empty}
      />
    </div>
  );
}
