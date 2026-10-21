import { LuListFilter, LuSearch } from 'react-icons/lu';
import { requestListFilters, type RequestListFilter } from '../../utils/departmentHeadRequisition.ts';

export function PurchaseRequestsFilters({ filter, count, search, department, status, departments, statuses, onFilter, onSearch, onDepartment, onStatus, onFilterButton, onClear }: {
  filter: RequestListFilter; count: number; search: string; department: string; status: string;
  departments: [string, string][]; statuses: string[]; onFilter: (filter: RequestListFilter) => void;
  onSearch: (value: string) => void; onDepartment: (value: string) => void; onStatus: (value: string) => void;
  onFilterButton: () => void;
}) {
  return <>
    <div className="department-head-filter-tabs" role="tablist" aria-label="Filter purchase requests">
      {requestListFilters.map((item) => <button type="button" role="tab" aria-selected={filter === item} className={filter === item ? 'is-selected' : ''} key={item} onClick={() => onFilter(item)}>{item}{item === 'All' ? ` (${count})` : ''}</button>)}
    </div>
    <div className="department-head-search-row">
      <label className="department-head-request-search"><LuSearch size={15} aria-hidden="true" /><span className="sr-only">Search requests</span><input value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Search requests, items or requester ID..." /></label>
      <label className="sr-only" htmlFor="request-department-filter">Department</label>
      <select id="request-department-filter" className="department-head-filter-control" value={department} onChange={(event) => onDepartment(event.target.value)}><option value="All departments">All departments</option>{departments.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
      <label className="sr-only" htmlFor="request-status-filter">Status</label>
      <select id="request-status-filter" className="department-head-filter-control" value={status} onChange={(event) => onStatus(event.target.value)}><option>All statuses</option>{statuses.map((label) => <option key={label}>{label}</option>)}</select>
      <button className="department-head-filter-control department-head-filter-button" type="button" onClick={onFilterButton} title="Filter the request list"><LuListFilter size={14} aria-hidden="true" /> Filter</button>
    </div>
  </>;
}
