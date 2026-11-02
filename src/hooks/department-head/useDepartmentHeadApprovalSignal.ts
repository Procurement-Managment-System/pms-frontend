import { useEffect, useMemo, useState } from 'react';
import { requisitionsApi, type RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { getReviewableApprovals } from '../../utils/departmentHeadApprovals.ts';

const viewedKey = 'greenhill.department-head.viewed-approvals.v1';
const changedEvent = 'greenhill:department-head-approval-viewed';

function readViewedIds() {
  try {
    const value: unknown = JSON.parse(window.sessionStorage.getItem(viewedKey) ?? '[]');
    return new Set(Array.isArray(value) ? value.map(Number).filter(Number.isFinite) : []);
  } catch {
    return new Set<number>();
  }
}

export function markDepartmentHeadApprovalViewed(id: number) {
  const ids = readViewedIds();
  ids.add(id);
  try {
    window.sessionStorage.setItem(viewedKey, JSON.stringify([...ids]));
  } catch {
    // The shared badge still updates for this page session through the event below.
  }
  window.dispatchEvent(new Event(changedEvent));
}

export function useDepartmentHeadApprovalSignal(fallbackCount = 0) {
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [viewedIds, setViewedIds] = useState<Set<number>>(readViewedIds);

  useEffect(() => {
    const controller = new AbortController();
    void requisitionsApi.listReview('', 100, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setRecords(items);
      })
      .catch(() => {
        if (!controller.signal.aborted) setRecords([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoaded(true);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const refreshViewed = () => setViewedIds(readViewedIds());
    window.addEventListener(changedEvent, refreshViewed);
    window.addEventListener('storage', refreshViewed);
    return () => {
      window.removeEventListener(changedEvent, refreshViewed);
      window.removeEventListener('storage', refreshViewed);
    };
  }, []);

  const pending = useMemo(() => getReviewableApprovals(records), [records]);
  const approvalCount = loaded
    ? pending.filter((record) => !viewedIds.has(record.id)).length
    : fallbackCount;
  const emergencyCount = pending.filter((record) => record.is_emergency).length;

  return { approvalCount, emergencyCount };
}
