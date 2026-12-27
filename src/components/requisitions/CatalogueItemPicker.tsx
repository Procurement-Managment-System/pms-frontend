import { useState } from 'react';
import { LuCheck, LuPackage, LuPlus, LuX } from 'react-icons/lu';
import type { LookupOption } from '../../api/requisitions/LookupService.ts';
import './catalogueItemPicker.css';
import { SearchInput, SearchableSelect } from '../../design-system/index.ts';
import { catalogueCategories } from '../../utils/catalogueCategories.ts';

export function CatalogueItemPicker({
  items,
  selectedIds,
  loading,
  error,
  onSelect,
  onClose,
  onCustom,
}: {
  items: LookupOption[];
  selectedIds: Set<number>;
  loading: boolean;
  error: string;
  onSelect: (item: LookupOption) => void;
  onClose: () => void;
  onCustom: () => void;
}) {
  const [query, setQuery] = useState('');
  // Only a browsing aid: a request can mix items from any categories.
  const [category, setCategory] = useState('');
  const [limit, setLimit] = useState(20);
  const categories = [...new Set(items.flatMap(catalogueCategories))].sort();
  const activeCategory = categories.includes(category) ? category : '';
  const matches = items.filter((item) =>
    (!activeCategory || catalogueCategories(item).includes(activeCategory)) &&
    [item.name, item.code, item.category, ...(item.categories ?? [])]
      .join(' ')
      .toLocaleLowerCase()
      .includes(query.trim().toLocaleLowerCase()),
  );
  return (
    <section
      id="requisition-catalogue-picker"
      className="requisition-catalogue-picker"
      aria-label="Choose a catalogue item"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }
        if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.preventDefault();
      }}
    >
      <header>
        <div>
          <h4>Choose from the catalogue</h4>
          <p>Select an item to add its details to your request.</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close catalogue selection">
          <LuX size={18} />
        </button>
      </header>
      <div className="min-w-0"><SearchInput className="catalogue-search-control" value={query} onValueChange={(value) => {
            setQuery(value);
            setLimit(20);
          }} placeholder="Search by name, code or category" aria-label="Search catalogue items" autoFocus /></div>
      {categories.length > 1 && (
        <SearchableSelect
          aria-label="Filter catalogue category"
          value={activeCategory}
          onChange={(event) => { setCategory(event.target.value); setLimit(20); }}
        >
          <option value="">All categories</option>
          {categories.map((name) => <option key={name} value={name}>{name}</option>)}
        </SearchableSelect>
      )}
      {loading ? (
        <p role="status">Loading catalogue...</p>
      ) : error && !items.length ? (
        <p role="alert">Couldn't load the catalogue. Refresh the page and try again.</p>
      ) : matches.length ? (
        <>
          <ul className="requisition-catalogue-options">
            {matches.slice(0, limit).map((item) => {
              const added = selectedIds.has(item.id);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    disabled={added}
                    onClick={() => onSelect(item)}
                    aria-label={added ? `${item.name} already added` : `Add ${item.name}`}
                  >
                    <LuPackage size={19} aria-hidden="true" />
                    <span>
                      <strong>{item.name}</strong>
                      <small>{[item.code, item.category].filter(Boolean).join(' / ')}</small>
                    </span>
                    <span className="requisition-catalogue-option-action">
                      {added ? <LuCheck size={15} /> : <LuPlus size={15} />}
                      {added ? 'Added' : 'Add'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {matches.length > limit && (
            <button
              className="requisition-catalogue-more"
              type="button"
              onClick={() => setLimit((value) => value + 20)}
            >
              Show more items
            </button>
          )}
        </>
      ) : (
        <p role="status">No matching items. Try another name or category.</p>
      )}
      <div className="requisition-catalogue-custom">
        <span>Can't find what you need?</span>
        <button type="button" onClick={onCustom}>
          Request an item outside the catalogue
        </button>
      </div>
    </section>
  );
}
