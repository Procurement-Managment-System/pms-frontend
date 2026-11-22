import { LuFilter, LuRotateCcw } from 'react-icons/lu';
import { SearchableSelect } from '../../design-system/ui/index.ts';

interface FilterCardProps {
  fromDate: string;
  toDate: string;
  status: 'All' | 'Draft';
  onFromDateChange: (value: string) => void;
  onToDateChange: (value: string) => void;
  onStatusChange: (value: 'All' | 'Draft') => void;
  onReset: () => void;
}

export default function FilterCard({
  fromDate,
  toDate,
  status,
  onFromDateChange,
  onToDateChange,
  onStatusChange,
  onReset,
}: FilterCardProps) {
  return (
    <section className="dashboard-filters drafts-filter-card" aria-labelledby="draft-filter-title">
      <h2 id="draft-filter-title">Filter By</h2>
      <div className="dashboard-filter-controls drafts-filter-controls">
        <label>
          <span>From</span>
          <input type="date" aria-label="Filter drafts from date" value={fromDate} onChange={(event) => onFromDateChange(event.target.value)} />
        </label>
        <label>
          <span>To</span>
          <input type="date" aria-label="Filter drafts to date" value={toDate} onChange={(event) => onToDateChange(event.target.value)} />
        </label>
        <label>
          <span>Status Requests</span>
          <div className="dashboard-select">
            <SearchableSelect aria-label="Filter drafts by status" value={status} onChange={(event) => onStatusChange(event.target.value as 'All' | 'Draft')}>
              <option>All</option>
              <option>Draft</option>
            </SearchableSelect>
            <LuFilter size={12} aria-hidden="true" />
          </div>
        </label>
        <button type="button" className="dashboard-reset" aria-label="Reset draft filters" onClick={onReset}>
          <LuRotateCcw size={12} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
