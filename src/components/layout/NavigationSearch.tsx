import { useEffect, useRef, useState } from 'react';
import { LuArrowUpRight, LuSearch, LuX } from 'react-icons/lu';

export interface NavigationDestination {
  label: string;
  destination: string;
}

/** Local page finder: only receives destinations available to the signed-in role. */
export function NavigationSearch({
  items,
  onNavigate,
}: {
  items: NavigationDestination[];
  onNavigate: (destination: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const matches = items
    .filter(
      (item, index) =>
        items.findIndex((candidate) => candidate.label === item.label && candidate.destination === item.destination) === index &&
        item.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
    )
    .slice(0, 8);
  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, []);
  const go = (destination: string) => {
    setQuery('');
    setOpen(false);
    onNavigate(destination);
  };
  return (
    <div
      className="reference-page-search"
      ref={root}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <form
        role="search"
        aria-label="Page navigation"
        onSubmit={(event) => {
          event.preventDefault();
          if (matches[0] && query.trim()) go(matches[0].destination);
        }}
      >
        <label className="requester-search">
          <LuSearch size={18} aria-hidden="true" />
          <span className="sr-only">Find a page</span>
          <input
            type="search"
            value={query}
            placeholder="Find a page…"
            onFocus={() => setOpen(true)}
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                setOpen(false);
              }
            }}
          />
          {query && (
            <button type="button" aria-label="Clear page search" onClick={() => setQuery('')}>
              <LuX size={16} aria-hidden="true" />
            </button>
          )}
        </label>
      </form>
      {open && query.trim() && (
        <div className="reference-page-results" aria-label="Matching pages">
          {matches.length ? (
            matches.map((item) => (
              <button type="button" key={`${item.label}-${item.destination}`} onClick={() => go(item.destination)}>
                <span>{item.label}</span>
                <LuArrowUpRight size={16} aria-hidden="true" />
              </button>
            ))
          ) : (
            <p role="status">No matching pages.</p>
          )}
        </div>
      )}
    </div>
  );
}
