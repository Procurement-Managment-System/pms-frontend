import { LuSearch } from 'react-icons/lu';
import { requestListFilters, type RequestListFilter } from '../../utils/departmentHeadRequisition.ts';

export function PurchaseRequestsFilters({ counts, filter, search, department, departments, onFilter, onSearch, onDepartment }: {
  counts: Record<(typeof requestListFilters)[number], number>;
  filter: RequestListFilter;
  search: string;
  department: string;
  departments: [string, string][];
  onFilter: (filter: RequestListFilter) => void;
  onSearch: (value: string) => void;
  onDepartment: (value: string) => void;
}) {
  return <>
    <div className="department-head-filter-tabs" role="tablist" aria-label="Filter requests">
      {requestListFilters.map((item) => <button type="button" role="tab" aria-selected={filter === item} className={filter === item ? 'is-selected' : ''} key={item} onClick={() => onFilter(item)}>{item} ({counts[item]})</button>)}
    </div>
    <div className="department-head-search-row">
      <label className="department-head-request-search"><LuSearch size={15} aria-hidden="true" /><span className="sr-only">Search requests</span><input value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Search requests..." /></label>
      <label className="sr-only" htmlFor="request-department-filter">Department</label>
      <select id="request-department-filter" className="department-head-filter-control" value={department} onChange={(event) => onDepartment(event.target.value)}><option value="All departments">All Departments</option>{departments.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
    </div>
  </>;
}
