import { formatMoney } from '../../../lib/format/index.ts';
import { useMemo, useState } from 'react';
import { LuCircleCheck, LuClock, LuPencil, LuTrash2 } from 'react-icons/lu';
import {
  Badge,
  Button,
  FilterPills,
  ListTable,
  SearchInput,
  SearchableSelect,
  Select,
  TableToolbar,
  type DataTableColumn,
} from '../../../design-system/index.ts';
import { formatDate } from '../../../lib/format/index.ts';
import { catalogueCategories } from '../../../utils/catalogueCategories.ts';
import { TypeLabel } from '../../procurement/CatalogueItemParts.tsx';
import { isService, schoolTypeLabels, type CatalogueItem, type ReviewerCategoryOption } from './types.ts';

const ALL = 'all';

/** Published catalogue items with search, filters and per-row Edit / Delete. */
export function CatalogueItemsTab({
  items,
  categoryNames,
  reviewerCategories,
  pendingIds,
  category,
  loading,
  busy,
  onCategory,
  onEdit,
  onDelete,
}: {
  items: CatalogueItem[];
  categoryNames: string[];
  reviewerCategories: ReviewerCategoryOption[];
  pendingIds: Set<number>;
  category: string;
  loading: boolean;
  busy: boolean;
  onCategory: (name: string) => void;
  onEdit: (item: CatalogueItem) => void;
  onDelete?: (item: CatalogueItem) => void;
}) {
  const [query, setQuery] = useState('');
  const [school, setSchool] = useState(ALL);
  const [scope, setScope] = useState(ALL);
  const [routingClass, setRoutingClass] = useState(ALL);
  const [reviewer, setReviewer] = useState(ALL);
  const schoolTypes = useMemo(
    () => [...new Set(items.flatMap((item) => item.school_types ?? []))].sort(),
    [items],
  );
  const inCategory = items.filter(
    (item) => category === ALL || catalogueCategories(item).includes(category),
  );
  const term = query.trim().toLocaleLowerCase();
  const rows = inCategory
    .filter((item) =>
      `${item.name} ${item.code} ${item.description} ${catalogueCategories(item).join(' ')}`
        .toLocaleLowerCase()
        .includes(term),
    )
    .filter(
      (item) =>
        school === ALL || !item.school_types?.length || (item.school_types ?? []).includes(school),
    )
    .filter(
      (item) =>
        scope === ALL ||
        (scope === 'goods' && !isService(item.type)) ||
        (scope === 'services' && isService(item.type)) ||
        (scope === 'pending' && pendingIds.has(item.id)),
    )
    .filter((item) => routingClass === ALL || (
      routingClass === 'unclassified'
        ? !item.procurement_class && !item.classification_depends_on_use
        : routingClass === 'depends_on_use'
          ? Boolean(item.classification_depends_on_use)
          : item.procurement_class === routingClass
    ))
    .filter((item) => reviewer === ALL || (
      reviewer === 'unassigned'
        ? !item.reviewer_category
        : String(item.reviewer_category) === reviewer
    ))
    .sort((a, b) => a.name.localeCompare(b.name));

  const columns: DataTableColumn<CatalogueItem>[] = [
    {
      key: 'code',
      header: 'Code',
      className: 'whitespace-nowrap',
      cell: (item) => (
        <span className="catalogue-admin-code">{item.code || `Item ${item.id}`}</span>
      ),
    },
    {
      key: 'item',
      header: 'Item',
      cell: (item) => (
        <div className="catalogue-admin-name">
          <strong>{item.name}</strong>
          {item.description && <span title={item.description}>{item.description}</span>}
        </div>
      ),
    },
    {
      key: 'categories',
      header: 'Categories',
      hideBelow: 'lg',
      cell: (item) => (
        <div className="catalogue-admin-chips" aria-label={`Categories for ${item.name}`}>
          {catalogueCategories(item).map((name) => (
            <button key={name} type="button" onClick={() => onCategory(name)}>
              {name}
            </button>
          ))}
        </div>
      ),
    },
    {
      key: 'procurement_class',
      header: 'Routing class',
      hideBelow: 'lg',
      cell: (item) => {
        const label = item.classification_depends_on_use
          ? 'Depends on use'
          : item.procurement_class === 'academic'
            ? 'Academic'
            : item.procurement_class === 'non_academic'
              ? 'Non-academic'
              : item.procurement_class === 'shop_services'
                ? 'Shop services'
                : 'Unclassified';
        return <Badge tone={item.procurement_class || item.classification_depends_on_use ? 'info' : 'warning'}>{label}</Badge>;
      },
    },
    {
      key: 'reviewer_category',
      header: 'Reviewer category',
      hideBelow: 'xl',
      cell: (item) => item.reviewer_category_name || (
        <div className="flex flex-col">
          <span className="text-muted">Unassigned</span>
          {item.reviewer_category_label && (
            <span className="text-xs text-muted" title="This label is saved from the import and can be mapped later">
              Import label: {item.reviewer_category_label}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      hideBelow: 'xl',
      className: 'whitespace-nowrap',
      cell: (item) => <TypeLabel type={isService(item.type) ? 'Service' : 'Goods'} />,
    },
    {
      key: 'unit',
      header: 'Unit',
      hideBelow: 'md',
      className: 'whitespace-nowrap',
      cell: (item) => item.unit || <span className="text-muted">Not set</span>,
    },
    {
      key: 'unit_price',
      header: 'Unit price',
      hideBelow: 'md',
      className: 'whitespace-nowrap',
      cell: (item) =>
        item.unit_price != null && item.unit_price !== ''
          ? formatMoney(item.unit_price)
          : <span className="text-muted">Not set</span>,
    },
    {
      key: 'schools',
      header: 'Schools',
      hideBelow: 'xl',
      cell: (item) => (
        <div className="catalogue-admin-chips">
          {schoolTypeLabels(item.school_types).map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      hideBelow: 'md',
      cell: (item) => (
        <div className="catalogue-admin-status">
          {pendingIds.has(item.id) ? (
            <Badge tone="warning" icon={<LuClock size={12} />}>
              Change pending
            </Badge>
          ) : (
            <Badge tone="success" icon={<LuCircleCheck size={12} />}>
              Published
            </Badge>
          )}
          {item.updated_at && <span>Updated {formatDate(item.updated_at)}</span>}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'end',
      cell: (item) => (
        <div className="catalogue-admin-actions">
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            className="catalogue-admin-icon-button catalogue-admin-edit"
            aria-label={`Edit ${item.name}`}
            title="Edit item"
            onClick={() => onEdit(item)}
          >
            <LuPencil size={15} aria-hidden="true" />
          </Button>
          {onDelete && (
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              className="catalogue-admin-icon-button catalogue-admin-delete"
              aria-label={`Delete ${item.name}`}
              title="Delete from catalogue"
              onClick={() => onDelete(item)}
            >
              <LuTrash2 size={15} aria-hidden="true" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const count = (match: (item: CatalogueItem) => boolean) => inCategory.filter(match).length;
  return (
    <ListTable
      label="Catalogue items"
      title={category === ALL ? 'All items' : category}
      countLabel={`${rows.length.toLocaleString()} ${rows.length === 1 ? 'item' : 'items'}`}
      toolbar={
        <>
          <TableToolbar
            search={
              <SearchInput
                value={query}
                onValueChange={setQuery}
                placeholder="Find an item, code or description"
                aria-label="Find a catalogue item"
              />
            }
            filters={
              <>
                <div>
                  <SearchableSelect
                    aria-label="Filter items by category"
                    searchPlaceholder="Find a category"
                    value={category}
                    onChange={(event) => onCategory(event.target.value)}
                  >
                    <option value={ALL}>All categories</option>
                    {categoryNames.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </SearchableSelect>
                </div>
                <Select
                  aria-label="Filter items by school type"
                  value={school}
                  onChange={(event) => setSchool(event.target.value)}
                >
                  <option value={ALL}>All schools</option>
                  {schoolTypes.map((type) => (
                    <option key={type} value={type}>
                      {schoolTypeLabels([type])[0]}
                    </option>
                  ))}
                </Select>
                <Select
                  aria-label="Filter by procurement classification"
                  value={routingClass}
                  onChange={(event) => setRoutingClass(event.target.value)}
                >
                  <option value={ALL}>All routing classes</option>
                  <option value="unclassified">Unclassified</option>
                  <option value="academic">Academic</option>
                  <option value="non_academic">Non-academic</option>
                  <option value="shop_services">Shop services</option>
                  <option value="depends_on_use">Depends on use</option>
                </Select>
                <Select
                  aria-label="Filter by reviewer category"
                  value={reviewer}
                  onChange={(event) => setReviewer(event.target.value)}
                >
                  <option value={ALL}>All reviewer categories</option>
                  <option value="unassigned">Unassigned</option>
                  {reviewerCategories.map((category) => (
                    <option key={category.id} value={category.id}>{category.name}</option>
                  ))}
                </Select>
              </>
            }
          />
          <FilterPills
            className="catalogue-admin-pills"
            label="Filter items by type or status"
            value={scope}
            onValueChange={setScope}
            options={[
              { value: ALL, label: 'All', count: inCategory.length },
              { value: 'goods', label: 'Goods', count: count((item) => !isService(item.type)) },
              {
                value: 'services',
                label: 'Services',
                count: count((item) => isService(item.type)),
              },
              {
                value: 'pending',
                label: 'Change pending',
                count: count((item) => pendingIds.has(item.id)),
              },
            ]}
          />
        </>
      }
      columns={columns}
      rows={rows}
      rowKey={(item) => item.id}
      pageSize={20}
      pageResetKey={JSON.stringify([query, category, school, scope, routingClass, reviewer])}
      loading={loading && !items.length}
      empty={{
        title: items.length ? 'No items match these filters' : 'No approved items yet',
        description: items.length
          ? 'Try another category or clear the search.'
          : 'Add an item or import a file. Items appear here after Finance approval.',
      }}
    />
  );
}
