import { useState } from 'react';
import { LuArrowRight, LuCircleCheck, LuPencil, LuTrash2 } from 'react-icons/lu';
import {
  Badge,
  Button,
  FilterPills,
  ListTable,
  SearchInput,
  Select,
  TableToolbar,
  type DataTableColumn,
} from '../../../design-system/index.ts';
import { TypeLabel } from '../../procurement/CatalogueItemParts.tsx';
import { availabilityLabel, isService, schoolTypeLabels, type CatalogueCategory } from './types.ts';

const ALL = 'all';
type CategoryRow = CatalogueCategory & { items: number };

/** Active categories with item counts, where they are available, and Edit / Delete. */
export function CatalogueCategoriesTab({
  categories,
  itemCounts,
  loading,
  busy,
  onShowItems,
  onEdit,
  onDelete,
}: {
  categories: CatalogueCategory[];
  itemCounts: Map<string, number>;
  loading: boolean;
  busy: boolean;
  onShowItems: (name: string) => void;
  onEdit?: (name: string) => void;
  onDelete?: (name: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('name-asc');
  const [scope, setScope] = useState(ALL);
  const all: CategoryRow[] = categories.map((category) => ({
    ...category,
    items: itemCounts.get(category.name) ?? 0,
  }));
  const term = query.trim().toLocaleLowerCase();
  const rows = all
    .filter((category) =>
      `${category.name} ${category.code ?? ''} ${category.description ?? ''}`
        .toLocaleLowerCase()
        .includes(term),
    )
    .filter(
      (category) =>
        scope === ALL ||
        (scope === 'goods' && !isService(category.type)) ||
        (scope === 'services' && isService(category.type)) ||
        (scope === 'empty' && category.items === 0),
    )
    .sort((a, b) =>
      sort === 'name-desc'
        ? b.name.localeCompare(a.name)
        : sort === 'items'
          ? b.items - a.items || a.name.localeCompare(b.name)
          : a.name.localeCompare(b.name),
    );

  const columns: DataTableColumn<CategoryRow>[] = [
    {
      key: 'code',
      header: 'Code',
      className: 'whitespace-nowrap',
      cell: (category) => <span className="catalogue-admin-code">{category.code || '—'}</span>,
    },
    {
      key: 'name',
      header: 'Category',
      cell: (category) => (
        <div className="catalogue-admin-name">
          <strong>{category.name}</strong>
          {category.description && <span title={category.description}>{category.description}</span>}
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      hideBelow: 'lg',
      className: 'whitespace-nowrap',
      cell: (category) => <TypeLabel type={isService(category.type) ? 'Service' : 'Goods'} />,
    },
    {
      key: 'items',
      header: 'Items',
      className: 'whitespace-nowrap',
      cell: (category) => (
        <button
          type="button"
          className="catalogue-admin-count"
          onClick={() => onShowItems(category.name)}
          aria-label={`Show ${category.items} items in ${category.name}`}
        >
          {category.items === 1 ? '1 item' : `${category.items} items`}
          <LuArrowRight size={12} aria-hidden="true" />
        </button>
      ),
    },
    {
      key: 'schools',
      header: 'School types',
      hideBelow: 'xl',
      cell: (category) => (
        <div className="catalogue-admin-chips">
          {schoolTypeLabels(category.school_types).map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
      ),
    },
    {
      key: 'availability',
      header: 'Available at',
      hideBelow: 'lg',
      cell: (category) => (
        <span className="text-muted">{availabilityLabel(category.availability)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      hideBelow: 'md',
      cell: () => (
        <Badge tone="success" icon={<LuCircleCheck size={12} />}>
          Active
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'end',
      cell: (category) => (
        <div className="catalogue-admin-actions">
          {onEdit && (
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              iconStart={<LuPencil size={14} />}
              aria-label={`Edit category ${category.name}`}
              onClick={() => onEdit(category.name)}
            >
              Edit
            </Button>
          )}
          {onDelete && (
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              className="catalogue-admin-icon-button catalogue-admin-delete"
              aria-label={`Delete category ${category.name}`}
              title="Delete category"
              onClick={() => onDelete(category.name)}
            >
              <LuTrash2 size={15} aria-hidden="true" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const count = (match: (category: CategoryRow) => boolean) => all.filter(match).length;
  return (
    <ListTable
      label="Catalogue categories"
      title="Categories"
      countLabel={`${rows.length} ${rows.length === 1 ? 'category' : 'categories'}`}
      toolbar={
        <>
          <TableToolbar
            search={
              <SearchInput
                value={query}
                onValueChange={setQuery}
                placeholder="Find a category"
                aria-label="Find a catalogue category"
              />
            }
            filters={
              <Select
                aria-label="Sort categories"
                value={sort}
                onChange={(event) => setSort(event.target.value)}
              >
                <option value="name-asc">Name A–Z</option>
                <option value="name-desc">Name Z–A</option>
                <option value="items">Most items first</option>
              </Select>
            }
          />
          <FilterPills
            className="catalogue-admin-pills"
            label="Filter categories"
            value={scope}
            onValueChange={setScope}
            options={[
              { value: ALL, label: 'All', count: all.length },
              { value: 'goods', label: 'Goods', count: count((c) => !isService(c.type)) },
              { value: 'services', label: 'Services', count: count((c) => isService(c.type)) },
              { value: 'empty', label: 'Empty', count: count((c) => c.items === 0) },
            ]}
          />
        </>
      }
      columns={columns}
      rows={rows}
      rowKey={(category) => category.id}
      pageSize={10}
      pageResetKey={JSON.stringify([query, sort, scope])}
      loading={loading && !categories.length}
      empty={{
        title: categories.length ? 'No categories match these filters' : 'No categories yet',
        description: categories.length
          ? 'Clear the search or choose another filter.'
          : 'Add a category, or import a file with a Category column.',
      }}
    />
  );
}
