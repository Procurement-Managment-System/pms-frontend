import { catalogueCategories } from '../../utils/catalogueCategories.ts';
import { formatMoney } from '../../lib/format/index.ts';
import { catalogueChanges } from '../../utils/catalogueChanges.ts';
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
                .map((row, index) => {
                  const changes = catalogueChanges(row);
                  return (
                    <li
                      key={index}
                      className="flex min-w-0 flex-wrap justify-between gap-2 text-sm"
                    >
                      <span className="min-w-0 break-words">
                        {row.name || 'New category'}
                        {row.unit && <small className="block text-muted">Unit: {row.unit}</small>}
                        {row.unit_price != null && row.unit_price !== '' && (
                          <small className="block text-muted">
                            Price: {formatMoney(row.unit_price)}
                          </small>
                        )}
                        {row.description && (
                          <details className="mt-1 text-muted">
                            <summary className="cursor-pointer">Source & description</summary>
                            <p className="max-h-40 overflow-auto whitespace-pre-wrap break-words text-xs">
                              {row.description}
                            </p>
                          </details>
                        )}
                        {row.baseline &&
                          (changes.length ? (
                            <span className="mt-1 block rounded-md bg-accent/5 p-2 text-xs">
                              <span className="block font-semibold">Changes</span>
                              {changes.map((change) => (
                                <span key={change.label} className="block">
                                  {change.label}: <s className="text-muted">{change.before}</s> →{' '}
                                  <strong>{change.after}</strong>
                                </span>
                              ))}
                            </span>
                          ) : (
                            <small className="mt-1 block text-muted">
                              No changes to the saved item.
                            </small>
                          ))}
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
                  );
                })}
            </ul>
          </section>
        ))}
    </div>
  );
}
