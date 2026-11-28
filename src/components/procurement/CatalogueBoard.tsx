import { useMemo, useState, type ReactNode } from 'react';
import { LuInbox, LuLayers, LuTrash2 } from 'react-icons/lu';
import { Button } from '../../design-system/index.ts';
import { catalogueCategories } from '../../utils/catalogueCategories.ts';
import type { CatalogueBrowserItem } from './CatalogueBrowser.tsx';
import { TypeIcon, UsageBadge } from './CatalogueItemParts.tsx';

const BOARD_COLUMN_SIZE = 8;
const BOARD_PAGE_STEP = 20;

/** Board view of the approved catalogue: one column per category, items in the page's sort order. */
export function CatalogueBoard({
  items,
  quantityOf,
  requestsFor,
  actions,
  busy,
  onDeleteCategory,
}: {
  items: CatalogueBrowserItem[];
  quantityOf: (item: CatalogueBrowserItem) => number;
  requestsFor: (item: CatalogueBrowserItem) => number;
  actions: (item: CatalogueBrowserItem) => ReactNode;
  busy: boolean;
  onDeleteCategory?: (name: string) => void;
}) {
  const [shown, setShown] = useState<Record<string, number>>({});
  const columns = useMemo(() => {
    const byCategory = new Map<string, CatalogueBrowserItem[]>();
    for (const item of items) {
      for (const name of catalogueCategories(item)) {
        byCategory.set(name, [...(byCategory.get(name) ?? []), item]);
      }
    }
    return [...byCategory].sort(([a], [b]) => a.localeCompare(b));
  }, [items]);
  const largest = Math.max(1, ...columns.map(([, entries]) => entries.length));

  if (!columns.length) {
    return (
      <div className="catalogue-board-empty">
        <LuInbox size={22} aria-hidden="true" />
        No items match these filters
      </div>
    );
  }

  return (
    <div className="catalogue-board">
      {columns.map(([name, entries]) => {
        const limit = shown[name] ?? BOARD_COLUMN_SIZE;
        const remaining = entries.length - limit;
        return (
          <section key={name} className="catalogue-board-column" aria-label={name}>
            <header className="catalogue-board-column-heading">
              <span className="catalogue-browser-tile">
                <LuLayers size={17} aria-hidden="true" />
              </span>
              <div>
                <h3>{name}</h3>
                <p>{entries.length === 1 ? '1 item' : `${entries.length} items`}</p>
              </div>
              <CountRing count={entries.length} largest={largest} />
              {onDeleteCategory && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="catalogue-browser-icon-button catalogue-browser-delete"
                  disabled={busy}
                  aria-label={`Delete category ${name}`}
                  title="Delete category"
                  onClick={() => onDeleteCategory(name)}
                >
                  <LuTrash2 size={15} aria-hidden="true" />
                </Button>
              )}
            </header>
            <div className="catalogue-board-cards">
              {entries.slice(0, limit).map((item) => {
                const quantity = quantityOf(item);
                const requests = requestsFor(item);
                return (
                  <article
                    key={item.id}
                    className="catalogue-board-card"
                    data-selected={quantity > 0 || undefined}
                  >
                    <div className="catalogue-board-card-top">
                      <span className="catalogue-browser-tile catalogue-browser-tile--round">
                        <TypeIcon type={item.type} size={16} />
                      </span>
                      <div>
                        <h4>{item.name}</h4>
                        <p>
                          {item.code || 'No code'} · {item.type} · {item.unit || 'Unit not set'}
                        </p>
                      </div>
                      <span className="catalogue-board-requests">
                        {requests}
                        <small>{requests === 1 ? 'request' : 'requests'}</small>
                      </span>
                    </div>
                    <footer>
                      {quantity ? (
                        <span className="catalogue-browser-selected">
                          {quantity} in requisition
                        </span>
                      ) : (
                        <UsageBadge usage={item.usage} />
                      )}
                      {actions(item)}
                    </footer>
                  </article>
                );
              })}
              {remaining > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  fullWidth
                  onClick={() =>
                    setShown((current) => ({ ...current, [name]: limit + BOARD_PAGE_STEP }))
                  }
                >
                  Show {Math.min(remaining, BOARD_PAGE_STEP)} more
                </Button>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/** Decorative ring sized against the largest column; the number beside it carries the meaning. */
function CountRing({ count, largest }: { count: number; largest: number }) {
  const radius = 14;
  const circumference = 2 * Math.PI * radius;
  return (
    <span className="catalogue-board-ring" aria-hidden="true">
      <svg width="34" height="34" viewBox="0 0 34 34">
        <circle cx="17" cy="17" r={radius} className="catalogue-board-ring-track" />
        <circle
          cx="17"
          cy="17"
          r={radius}
          className="catalogue-board-ring-value"
          strokeDasharray={`${(circumference * count) / largest} ${circumference}`}
          transform="rotate(-90 17 17)"
        />
      </svg>
      <span>{count}</span>
    </span>
  );
}
