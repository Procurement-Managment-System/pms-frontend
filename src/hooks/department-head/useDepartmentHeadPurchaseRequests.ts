import { requestCode } from '../../utils/recordCodes.ts';
import { useEffect, useMemo, useState } from 'react';
import { requisitionsApi, type RequisitionRecord, type RequisitionTracking } from '../../api/requisitions/requisitions.ts';
import { matchesRequestFilter, requestListFilters, requestStatusLabel, type RequestListFilter } from '../../utils/departmentHeadRequisition.ts';
import { sampleDepartmentHeadRequests } from '../../utils/departmentHeadRequisition.ts';

const PAGE_SIZE = 10;

function itemSummary(record: RequisitionRecord) {
  return record.items.length ? record.items.map((item) => item.catalogue_item_name || 'Catalogue item').join(', ') : 'No items added';
}

export function useDepartmentHeadPurchaseRequests(reloadToken: number, demoMode = false) {
  const [filter, setFilter] = useState<RequestListFilter>('All');
  const [currentPage, setCurrentPage] = useState(1);
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('All departments');
  const [status, setStatus] = useState('All statuses');
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [trackingById, setTrackingById] = useState<Record<number, RequisitionTracking>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [trackingWarning, setTrackingWarning] = useState('');
  const [notice, setNotice] = useState('');
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    if (demoMode) {
      setRecords(sampleDepartmentHeadRequests);
      setTrackingById({});
      setLoadError('');
      setTrackingWarning('');
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true); setLoadError(''); setTrackingWarning('');
    void requisitionsApi.listDepartmentRequests(controller.signal)
      .then(async (items) => {
        if (controller.signal.aborted) return;
        setRecords(items);
        const results = await Promise.allSettled(items.map((item) => requisitionsApi.tracking(item.id, controller.signal)));
        if (controller.signal.aborted) return;
        const tracking: Record<number, RequisitionTracking> = {};
        let failures = 0;
        results.forEach((result, index) => {
          if (result.status === 'fulfilled' && items[index]) tracking[items[index]!.id] = result.value;
          else failures += 1;
        });
        setTrackingById(tracking);
        if (failures) setTrackingWarning('Some tracking details could not be loaded. Returned-request filtering may be incomplete.');
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : 'Purchase requests could not be loaded.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [reloadToken, demoMode, retryToken]);

  const sourceRecords = records;
  const approvalCount = sourceRecords.filter((record) => record.status === 'SUBMITTED' && record.current_level !== null).length;
  const departments = [...new Map(sourceRecords.filter((record) => record.department !== null).map((record) => [String(record.department), record.department_name || `Department ${record.department}`]))];
  const statuses = [...new Set(sourceRecords.map((record) => requestStatusLabel(record, trackingById[record.id])))];
  const visibleRequests = useMemo(() => {
    const query = search.trim().toLowerCase();
    return sourceRecords.filter((record) => {
      const tracking = trackingById[record.id];
      const label = requestStatusLabel(record, tracking);
      const matchesDepartment = department === 'All departments' || String(record.department) === department;
      const matchesStatus = status === 'All statuses' || label === status;
      const matchesSearch = !query || [requestCode(record.id), record.title, record.requester_name || '', record.department_name || '', String(record.requester), itemSummary(record), label].some((value) => value.toLowerCase().includes(query));
      return matchesRequestFilter(record, filter, tracking) && matchesDepartment && matchesStatus && matchesSearch;
    });
  }, [department, filter, search, sourceRecords, status, trackingById]);
  const pageCount = Math.max(1, Math.ceil(visibleRequests.length / PAGE_SIZE));
  const activePage = Math.min(currentPage, pageCount);
  const firstVisibleIndex = (activePage - 1) * PAGE_SIZE;
  const pageRequests = visibleRequests.slice(firstVisibleIndex, firstVisibleIndex + PAGE_SIZE);

  function clearFilters() {
    setFilter('All'); setCurrentPage(1); setDepartment('All departments'); setStatus('All statuses'); setSearch('');
    setNotice('Filters cleared. Showing all purchase requests.');
  }
  function selectFilter(next: RequestListFilter) { setFilter(next); setCurrentPage(1); setNotice(''); }
  function updateSearch(value: string) { setSearch(value); setCurrentPage(1); }
  function updateDepartment(value: string) { setDepartment(value); setCurrentPage(1); }
  function updateStatus(value: string) { setStatus(value); setCurrentPage(1); }
  function dismissNotice() { setNotice(''); }

  return {
    filter, currentPage, setCurrentPage, search, department, status, trackingById,
    loading, loadError, trackingWarning, notice, dismissNotice, setNotice,
    retry: () => setRetryToken((value) => value + 1),
    sourceRecords, approvalCount, departments, statuses,
    visibleRequests, pageCount, activePage, firstVisibleIndex, pageRequests,
    clearFilters, selectFilter, updateSearch, updateDepartment, updateStatus,
    requestListFilters, pageSize: PAGE_SIZE,
  };
}
