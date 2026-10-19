import { LuFilter, LuRotateCcw } from 'react-icons/lu';

export default function FilterCard() {
  return (
    <section className="dashboard-filters drafts-filter-card" aria-labelledby="draft-filter-title">
      <h2 id="draft-filter-title">Filter By</h2>
      <div className="dashboard-filter-controls drafts-filter-controls">
        <label>
          <span>From</span>
          <input type="date" aria-label="Filter drafts from date" />
        </label>
        <label>
          <span>To</span>
          <input type="date" aria-label="Filter drafts to date" />
        </label>
        <label>
          <span>Status Requests</span>
          <div className="dashboard-select">
            <select aria-label="Filter drafts by status" defaultValue="All">
              <option>All</option>
              <option>Draft</option>
            </select>
            <LuFilter size={12} aria-hidden="true" />
          </div>
        </label>
        <button type="button" className="dashboard-reset" aria-label="Reset draft filters">
          <LuRotateCcw size={12} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
