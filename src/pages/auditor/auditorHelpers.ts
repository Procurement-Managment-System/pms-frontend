import { useEffect, useEffectEvent, useState } from 'react';
import { auditUnavailableMessage, type Severity } from '../../api/audit/auditor.ts';
import type { IconType } from 'react-icons';
import { LuBanknote, LuFileText, LuPackage, LuReceipt } from 'react-icons/lu';
import type { BadgeTone } from '../../design-system/index.ts';
import { formatAmount, kampalaDate } from '../../lib/format/index.ts';

export const severityTone = (severity: Severity | string): BadgeTone =>
  severity === 'high' ? 'danger' : severity === 'medium' ? 'warning' : 'neutral';

export const severityLabel = (severity: Severity | string) =>
  severity ? severity.charAt(0).toUpperCase() + severity.slice(1) : '—';

/**
 * A badge tone for a status the backend labels. Status meaning, not position: approved and
 * completed are success, pending is warning, returned or rejected are danger.
 */
export function statusTone(status: string): BadgeTone {
  const value = status.toLowerCase();
  if (
    /(reject|return|cancel|fail|mismatch|variance|above|advance|overdue|not_met|missing)/.test(
      value,
    )
  )
    return 'danger';
  if (/(pending|open|await|draft_review|partly|partial)/.test(value)) return 'warning';
  if (
    /(approv|complet|paid|verified|active|award|closed|resolved|matched|received|met|issued_ok)/.test(
      value,
    )
  )
    return 'success';
  if (/(draft)/.test(value)) return 'neutral';
  return 'info';
}

/** "1d 4h", "23h 28m" or "35m", for approval timings. */
export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return '—';
  const minutes = Math.round(seconds / 60);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const rest = minutes % 60;
  if (days) return `${days}d ${hours}h`;
  if (hours) return `${hours}h ${rest}m`;
  return `${rest}m`;
}

/** A whole count with thousands separators: `18,402`. */
export const formatCount = (value: number) => formatAmount(String(Math.round(value)));

export const metricValue = (loading: boolean, value: number | string | null | undefined) =>
  loading
    ? '…'
    : value == null || value === ''
      ? '—'
      : typeof value === 'number'
        ? formatCount(value)
        : value;

/**
 * Loads one resource with cancellation, a readable error and a retry. `deps` restarts the load
 * (for example when a filter changes).
 */
export function useAuditResource<T>(
  load: (signal: AbortSignal) => Promise<T>,
  deps: readonly unknown[],
  subject: string,
) {
  const [revision, setRevision] = useState(0);
  const key = JSON.stringify([deps, revision, subject]);
  const [state, setState] = useState<{ key: string; data: T | null; error: string | null }>({
    key: '',
    data: null,
    error: null,
  });
  // The latest loader, without restarting the request every render.
  const run = useEffectEvent((signal: AbortSignal) => load(signal));

  useEffect(() => {
    const controller = new AbortController();
    run(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setState({ key, data, error: null });
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setState((current) => ({
            key,
            data: current.data,
            error: auditUnavailableMessage(reason, subject),
          }));
      });
    return () => controller.abort();
  }, [key, subject]);

  // While a new request runs, the previous answer stays visible.
  return {
    data: state.data,
    loading: state.key !== key,
    error: state.key === key ? state.error : null,
    reload: () => setRevision((value) => value + 1),
  };
}

/** Kampala date range for the current financial year (1 July – today). */
export function financialYearRange(today: Date = new Date()): {
  date_from: string;
  date_to: string;
} {
  const date = kampalaDate(today);
  const [year, month] = date.split('-').map(Number);
  const startYear = month >= 7 ? year : year - 1;
  return { date_from: `${startYear}-07-01`, date_to: date };
}

export const PERIOD_OPTIONS = [
  { value: 'year', label: 'This financial year' },
  { value: '90', label: 'Last 90 days' },
  { value: '30', label: 'Last 30 days' },
];

export function periodRange(period: string, today = new Date()) {
  if (period === 'year') return financialYearRange(today);
  const end = financialYearRange(today).date_to;
  const start = new Date(`${end}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - Number(period) + 1);
  return { date_from: start.toISOString().slice(0, 10), date_to: end };
}

/** The icon for each procurement record type. */
export const TYPE_ICONS: Record<string, IconType> = {
  requisition: LuFileText,
  rfq: LuFileText,
  quotation: LuFileText,
  contract: LuFileText,
  purchase_order: LuReceipt,
  goods_receipt: LuPackage,
  invoice: LuFileText,
  payment: LuBanknote,
};
