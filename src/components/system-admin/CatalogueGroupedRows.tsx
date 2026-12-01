import { catalogueCategories } from '../../utils/catalogueCategories.ts';
import type { CataloguePreviewRow } from './CataloguePreviewItem.tsx';

type Row = CataloguePreviewRow;
type Item = Row & { id: number };

/** Submission rows grouped by category, as Finance and administrators review them. */
export function CatalogueGroupedRows({
  rows,
  onEdit,
  selectedCategory,
}: {
  rows: Row[];
  onEdit?: (row: Item) => void;
  selectedCategory?: string;
}) {
  return (
    <div className="grid gap-3">
      {[...new Set(rows.flatMap(catalogueCategories))]
        .filter((name) => !selectedCategory || name === selectedCategory)
        .map((category) => (
          <section key={category} className="min-w-0 rounded-lg border border-line p-3">
            <h4 className="break-words font-semibold">{category}</h4>
            <ul className="mt-2 grid gap-2">
              {rows
                .filter((row) => catalogueCategories(row).includes(category))
                .map((row, index) => (
                  <li key={index} className="flex min-w-0 flex-wrap justify-between gap-2 text-sm">
                    <span className="min-w-0 break-words">
                      {row.name || 'New category'}
                      {row.unit && <small className="block text-muted">Unit: {row.unit}</small>}
                      <small className="block text-muted">
                        {row.school_types?.length ? row.school_types.join(' · ') : 'All schools'}
                      </small>
                      {row.availability?.length ? (
                        <small className="block text-muted">
                          {row.availability
                            .map(
                              (scope) =>
                                `${scope.school_name || 'School-specific'}${scope.department_name ? ` · ${scope.department_name}` : ''}`,
                            )
                            .join('; ')}
                        </small>
                      ) : null}
                      {row.description && (
                        <details className="mt-1 text-muted">
                          <summary className="cursor-pointer">Source & description</summary>
                          <p className="max-h-40 overflow-auto whitespace-pre-wrap break-words text-xs">
                            {row.description}
                          </p>
                        </details>
                      )}
                      {row.baseline && (
                        <small className="mt-1 block text-muted">
                          Current saved item: {row.baseline.name} · {row.baseline.category} ·{' '}
                          {row.baseline.type} · {row.baseline.code} ·{' '}
                          {row.baseline.is_active ? 'Active' : 'Inactive'}
                          {row.baseline.description ? ` · ${row.baseline.description}` : ''}
                        </small>
                      )}
                    </span>
                    <span className="min-w-0 break-all text-muted">
                      {row.code} · {row.type}
                      {row.item_id ? ' · Edit' : ''}
                      {row.is_active === false ? ' · Make inactive' : ''}
                    </span>
                    {onEdit && (
                      <button
                        type="button"
                        className="text-accent"
                        onClick={() => onEdit(row as Item)}
                      >
                        Edit item
                      </button>
                    )}
                  </li>
                ))}
            </ul>
          </section>
        ))}
    </div>
  );
}
