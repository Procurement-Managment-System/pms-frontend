import { requestListFilters, type RequestListFilter } from '../../utils/departmentHeadRequisition.ts';
import { SearchInput, SearchableSelect } from '../../design-system/ui/index.ts';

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
      <div className="min-w-0"><SearchInput value={search} onValueChange={onSearch} placeholder="Search requests..." aria-label="Search requests" /></div>
      <label className="sr-only" htmlFor="request-department-filter">Department</label>
      <SearchableSelect id="request-department-filter" className="department-head-filter-control" value={department} onChange={(event) => onDepartment(event.target.value)}><option value="All departments">All Departments</option>{departments.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</SearchableSelect>
    </div>
  </>;
}
