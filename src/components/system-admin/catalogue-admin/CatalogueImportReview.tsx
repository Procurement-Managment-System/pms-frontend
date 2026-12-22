import { useState } from 'react';
import {
  LuChevronLeft,
  LuCircleAlert,
  LuFileSpreadsheet,
  LuPencil,
  LuPlus,
  LuSend,
  LuTrash2,
  LuTriangleAlert,
} from 'react-icons/lu';
import {
  Badge,
  Button,
  FilterPills,
  Input,
  ListTable,
  PageHeader,
  Select,
  Switch,
  type DataTableColumn,
} from '../../../design-system/index.ts';
import { catalogueCategories } from '../../../utils/catalogueCategories.ts';
import { CatalogueRowsDrawer } from './CatalogueRowsDrawer.tsx';
import { checkRow, type CatalogueRow } from './types.ts';

const ORDER = { problem: 0, warning: 1, update: 2, new: 3 } as const;
type Entry = { row: CatalogueRow; index: number; check: ReturnType<typeof checkRow> };

/** Step two of an upload (or a returned submission): check, fix and send the rows. */
export function CatalogueImportReview({
  sourceName,
  revisionOf,
  rows,
  importReport,
  updateExisting,
  busy,
  onUpdateExisting,
  onChange,
  onRemove,
  onAdd,
  onCancel,
  onSend,
}: {
  sourceName: string;
  revisionOf?: number;
  rows: CatalogueRow[];
  importReport: string[];
  /** Undefined when the rows did not come from a file, so matching cannot be changed. */
  updateExisting?: boolean;
  busy: boolean;
  onUpdateExisting?: (value: boolean) => void;
  onChange: (index: number, patch: Partial<CatalogueRow>) => void;
  onRemove: (index: number) => void;
  onAdd: () => void;
  onCancel: () => void;
  onSend: () => void;
}) {
  const [scope, setScope] = useState('all');
  const [editing, setEditing] = useState<number>();
  const entries: Entry[] = rows
    .map((row, index) => ({ row, index, check: checkRow(row) }))
    .sort((a, b) => ORDER[a.check.kind] - ORDER[b.check.kind] || a.index - b.index);
  const problems = entries.filter((entry) => entry.check.blocking);
  const warnings = entries.filter((entry) => entry.check.kind === 'warning');
  const updates = entries.filter((entry) => entry.check.kind === 'update');
  const added = entries.filter((entry) => entry.check.kind === 'new');
  const visible =
    scope === 'attention'
      ? [...problems, ...warnings]
      : scope === 'new'
        ? added
        : scope === 'updates'
          ? updates
          : entries;
  const categoryCount = new Set(rows.flatMap(catalogueCategories)).size;
  const skipped = importReport.filter((message) => message.startsWith('Skipped '));

  const columns: DataTableColumn<Entry>[] = [
    {
      key: 'number',
      header: '#',
      className: 'text-muted',
      cell: ({ index }) => index + 1,
    },
    {
      key: 'name',
      header: 'Item name',
      cell: ({ row, index }) => (
        <Input
          size="sm"
          aria-label={`Item name, row ${index + 1}`}
          value={row.name}
          placeholder="Category only"
          onChange={(event) => onChange(index, { name: event.target.value })}
        />
      ),
    },
    {
      key: 'category',
      header: 'Category',
      cell: ({ row, index }) => (
        <Input
          size="sm"
          list="catalogue-category-options"
          aria-label={`Category, row ${index + 1}`}
          invalid={!row.category.trim()}
          value={row.category}
          placeholder="Choose or type"
          onChange={(event) => onChange(index, { category: event.target.value })}
        />
      ),
    },
    {
      key: 'also',
      header: 'Also in',
      hideBelow: 'xl',
      cell: ({ row }) => {
        const others = catalogueCategories(row).filter((name) => name !== row.category);
        return others.length ? (
          <div className="catalogue-admin-chips catalogue-admin-chips--accent">
            {others.map((name) => (
              <span key={name}>{name}</span>
            ))}
          </div>
        ) : (
          <span className="text-muted">—</span>
        );
      },
    },
    {
      key: 'type',
      header: 'Type',
      hideBelow: 'lg',
      cell: ({ row, index }) => (
        <Select
          size="sm"
          aria-label={`Type, row ${index + 1}`}
          value={row.type === 'services' ? 'services' : 'goods'}
          onChange={(event) => onChange(index, { type: event.target.value })}
        >
          <option value="goods">Goods</option>
          <option value="services">Service</option>
        </Select>
      ),
    },
    {
      key: 'unit',
      header: 'Unit',
      hideBelow: 'md',
      cell: ({ row, index }) => (
        <Input
          size="sm"
          aria-label={`Unit, row ${index + 1}`}
          value={row.unit ?? ''}
          placeholder="Not set"
          onChange={(event) => onChange(index, { unit: event.target.value })}
        />
      ),
    },
    {
      key: 'unit_price',
      header: 'Unit price (UGX)',
      hideBelow: 'md',
      cell: ({ row, index }) => (
        <Input
          size="sm"
          type="number"
          min="0"
          step="0.01"
          aria-label={`Unit price, row ${index + 1}`}
          value={row.unit_price ?? ''}
          placeholder="Not set"
          onChange={(event) => onChange(index, { unit_price: event.target.value })}
        />
      ),
    },
    {
      key: 'check',
      header: 'Check',
      cell: ({ check }) => (
        <Badge
          tone={check.tone}
          icon={
            check.kind === 'problem' ? (
              <LuCircleAlert size={12} />
            ) : check.kind === 'warning' ? (
              <LuTriangleAlert size={12} />
            ) : check.kind === 'update' ? (
              <LuPencil size={12} />
            ) : (
              <LuPlus size={12} />
            )
          }
        >
          {check.label}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'end',
      cell: ({ row, index }) => (
        <div className="catalogue-admin-actions">
          <Button
            variant="ghost"
            size="sm"
            className="catalogue-admin-icon-button"
            aria-label={`More details for row ${index + 1}`}
            title="Description, categories and availability"
            onClick={() => setEditing(index)}
          >
            <LuPencil size={15} aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="catalogue-admin-icon-button catalogue-admin-delete"
            aria-label={`Remove ${row.name || `row ${index + 1}`}`}
            onClick={() => onRemove(index)}
          >
            <LuTrash2 size={15} aria-hidden="true" />
          </Button>
        </div>
      ),
    },
  ];

  const editingRow = editing === undefined ? undefined : rows[editing];
  return (
    <section className="catalogue-admin" aria-label="Review catalogue rows">
      <PageHeader
        title={revisionOf ? `Correct submission #${revisionOf}` : 'Review upload'}
        description={
          revisionOf
            ? 'Fix what Finance asked for, then send it back. The original document is kept.'
            : 'Fix any flagged rows, then send everything to Finance in one submission.'
        }
        actions={
          <Button variant="outline" iconStart={<LuChevronLeft size={16} />} onClick={onCancel}>
            Back to catalogue
          </Button>
        }
      />
      <div className="list-table-panel catalogue-admin-review">
        <ol className="catalogue-admin-steps" aria-label="Upload progress">
          <li data-state="done">{revisionOf ? 'Returned by Finance' : 'Upload file'}</li>
          <li data-state="current" aria-current="step">
            Check rows
          </li>
          <li>Send to Finance</li>
        </ol>
        <div className="catalogue-admin-review-head">
          <div className="catalogue-admin-source">
            <span className="catalogue-admin-tile">
              <LuFileSpreadsheet size={17} aria-hidden="true" />
            </span>
            <div className="catalogue-admin-name">
              <strong>{sourceName}</strong>
              <span>
                {rows.length} {rows.length === 1 ? 'row' : 'rows'}
                {skipped.length ? ` · ${skipped.join(' ')}` : ''}
              </span>
            </div>
          </div>
          {onUpdateExisting && updateExisting !== undefined && (
            <Switch
              checked={updateExisting}
              disabled={busy}
              onCheckedChange={onUpdateExisting}
              label="Update matching items"
              description="Rows that match a published item change it. Re-reads the file."
            />
          )}
        </div>
        <ul className="catalogue-admin-summary" aria-label="Upload summary">
          <li>
            <strong>{added.length}</strong> new
          </li>
          <li>
            <strong>{updates.length}</strong> {updates.length === 1 ? 'update' : 'updates'}
          </li>
          <li>
            <strong>{categoryCount}</strong> {categoryCount === 1 ? 'category' : 'categories'}
          </li>
          {problems.length > 0 && (
            <li data-tone="danger">
              <LuTriangleAlert size={15} aria-hidden="true" />
              <strong>{problems.length}</strong> must be fixed
            </li>
          )}
          {warnings.length > 0 && (
            <li data-tone="warning">
              <strong>{warnings.length}</strong> {warnings.length === 1 ? 'warning' : 'warnings'}
            </li>
          )}
        </ul>
        <ListTable
          label="Rows to send"
          title="Rows"
          countLabel="Problems are listed first"
          toolbar={
            <FilterPills
              className="catalogue-admin-pills"
              label="Filter rows"
              value={scope}
              onValueChange={setScope}
              options={[
                { value: 'all', label: 'All', count: entries.length },
                {
                  value: 'attention',
                  label: 'Needs attention',
                  count: problems.length + warnings.length,
                },
                { value: 'new', label: 'New', count: added.length },
                { value: 'updates', label: 'Updates', count: updates.length },
              ]}
            />
          }
          columns={columns}
          rows={visible}
          rowKey={({ index }) => index}
          pageSize={20}
          pageResetKey={scope}
          empty={{ title: 'No rows in this view' }}
        />
        <div className="catalogue-admin-review-foot">
          <Button variant="outline" size="sm" iconStart={<LuPlus size={14} />} onClick={onAdd}>
            Add row
          </Button>
          <div className="catalogue-admin-actions">
            {problems.length > 0 && (
              <span className="text-muted">
                Choose a category for {problems.length === 1 ? 'row' : 'rows'}{' '}
                {problems.map((entry) => entry.index + 1).join(', ')} to continue
              </span>
            )}
            <Button variant="outline" onClick={onCancel}>
              {revisionOf ? 'Cancel correction' : 'Cancel upload'}
            </Button>
            <Button
              disabled={busy || !rows.length || problems.length > 0}
              iconStart={<LuSend size={15} />}
              loading={busy}
              onClick={onSend}
            >
              Send {rows.length} {rows.length === 1 ? 'row' : 'rows'} to Finance
            </Button>
          </div>
        </div>
      </div>
      <CatalogueRowsDrawer
        open={editingRow !== undefined}
        title={editingRow?.name || `Row ${(editing ?? 0) + 1}`}
        description="Description, extra categories, schools and availability."
        rows={editingRow && editing !== undefined ? [{ row: editingRow, index: editing }] : []}
        onChange={onChange}
        onRemove={(index) => {
          setEditing(undefined);
          onRemove(index);
        }}
        onClose={() => setEditing(undefined)}
        footer={<Button onClick={() => setEditing(undefined)}>Done</Button>}
      />
    </section>
  );
}
