import { OverviewGauge, OverviewStatusChart } from '../components/layout/OverviewCharts.tsx';
import { useEffect, useState } from 'react';
import { RoleDashboardLayout } from '../components/layout/RoleDashboardLayout.tsx';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { EmergencyApprovalBanner } from '../components/approvals/EmergencyApprovalBanner.tsx';
import { EmergencyDueChip } from '../components/approvals/EmergencyDueChip.tsx';
import { isAwaitingExecutiveDecision } from '../utils/emergencyApproval.ts';
import { formatUGX } from '../utils/currency.ts';
import {
  LuArrowUpRight,
  LuCheck,
  LuClipboardList,
  LuClock3,
  LuTriangleAlert,
  LuWallet,
} from 'react-icons/lu';

const statusItems = [
  { name: 'Submitted', value: 7, colour: '#f5bd4f' },
  { name: 'Verification queue', value: 6, colour: '#9980fa' },
  { name: 'Finance review', value: 9, colour: '#ff9b7b' },
  { name: 'Executive approval', value: 12, colour: '#80b79b' },
  { name: 'PO signature', value: 4, colour: '#58a8e8' },
];

const spendMonths = [
  { month: 'Jan', value: 20, displayAmount: 'UGX 18.2M' },
  { month: 'Feb', value: 28, displayAmount: 'UGX 24.5M' },
  { month: 'Mar', value: 24, displayAmount: 'UGX 21.0M' },
  { month: 'Apr', value: 38, displayAmount: 'UGX 33.5M' },
  { month: 'May', value: 32, displayAmount: 'UGX 29.1M' },
  { month: 'Jun', value: 48, displayAmount: 'UGX 42.0M' },
  { month: 'Jul', value: 42, displayAmount: 'UGX 38.6M' },
  { month: 'Aug', value: 62, displayAmount: 'UGX 51.2M' },
  { month: 'Sep', value: 58, displayAmount: 'UGX 49.0M' },
  { month: 'Oct', value: 68, displayAmount: 'UGX 58.4M' },
  { month: 'Nov', value: 80, displayAmount: 'UGX 68.2M', projected: true },
  { month: 'Dec', value: 95, displayAmount: 'UGX 78.5M', projected: true },
];

const recentDecisions = [
  { id: 'REQ-2398', name: 'Laboratory reagents', detail: 'Procurement notified', status: 'Released', when: 'Today', tone: 'released' },
  { id: 'REQ-2402', name: 'Office furniture', detail: 'Returned with comment. Requester, Budget Holder and Finance notified', status: 'Returned', when: 'Today', tone: 'returned' },
  { id: 'REQ-2391', name: 'Vehicle servicing', detail: 'Rejected with reason. Requester, Budget Holder and Finance notified', status: 'Rejected', when: 'Yesterday', tone: 'rejected' },
];

const awaitingDecisions = [
  { id: 'REQ-2418', name: 'Medical supplies · Ward A', type: 'J. Okello · Medical', amount: 'UGX 12.4M', status: 'Within budget', note: 'Final decision · Verified, finance reviewed' },
  { id: 'REQ-2431', name: 'Oxygen concentrators · ICU', type: 'S. Namukasa · Clinical', amount: 'UGX 31.2M', status: 'Within budget', note: 'Emergency request', emergency: true },
  { id: 'REQ-2426', name: 'Laboratory equipment · Main lab', type: 'P. Atim · Clinical', amount: 'UGX 18.6M', status: 'Within budget', note: 'Finance reviewed' },
];

export function ExecutiveDashboardPage({
  onOpenApprovals,
  onOpenAuditTrail,
  onOpenBudget,
  onOpenPurchaseOrders,
}: {
  onOpenApprovals?: () => void;
  onOpenAuditTrail?: () => void;
  onOpenBudget?: () => void;
  onOpenPurchaseOrders?: () => void;
} = {}) {
  const [activeMonth, setActiveMonth] = useState<string | null>(null);
  const [emergencyRequests, setEmergencyRequests] = useState<RequisitionRecord[]>([]);
  useEffect(() => {
    let active = true;
    void requisitionsApi.listAll().then((records) => {
      if (active) {
        setEmergencyRequests(
          records.filter((record) => record.is_emergency && isAwaitingExecutiveDecision(record)),
        );
      }
    }).catch(() => {
      if (active) setEmergencyRequests([]);
    });
    return () => { active = false; };
  }, []);

  const awaitingList = [
    ...emergencyRequests.map((record) => ({
      id: `REQ-${String(record.id).padStart(4, '0')}`,
      name: record.title || 'Emergency request',
      type: `${record.requester_name || 'Requester'} · ${record.department_name || 'Department'}`,
      amount: record.estimated_total == null ? 'Amount unavailable' : formatUGX(Number(record.estimated_total)),
      status: 'Awaiting decision',
      note: 'Emergency request',
      emergency: true,
      requiredDate: record.required_date,
    })),
    ...awaitingDecisions.filter((request) => !request.emergency),
  ].slice(0, 3);
  const metrics = [
    { label: 'Monthly spend', value: 'UGX 486.5M', detail: 'Monthly trend · all units', icon: LuWallet, tone: 'green' as const, onClick: onOpenBudget },
    { label: 'Purchase orders', value: '4', detail: 'Awaiting your signature', icon: LuClipboardList, tone: 'amber' as const, onClick: onOpenPurchaseOrders },
    { label: 'Awaiting your decision', value: '12', detail: 'Executive approval queue', icon: LuClock3, tone: 'blue' as const, onClick: onOpenApprovals },
    { label: 'Exceptions', value: '2', detail: '1 over budget, 1 blocked quotation', icon: LuTriangleAlert, tone: 'amber' as const, onClick: onOpenApprovals },
  ];

  return (
    <RoleDashboardLayout
      eyebrow="Home / Dashboard"
      title="Overview"
      description="Monitor institutional spend, approvals, suppliers and procurement performance."
      className="executive-dashboard"
      metrics={metrics}
    >
      <EmergencyApprovalBanner requests={emergencyRequests} onReview={() => onOpenApprovals?.()} />
      <section className="overview-charts" aria-label="Spend and activity overview">
        <article className="executive-panel rounded-xl border border-line bg-panel p-4">
          <div className="mb-3 flex items-start justify-between gap-3">
            <h2 className="m-0 text-base font-semibold">Activity status</h2>
          </div>
          <OverviewStatusChart
            label="Requests by activity status"
            value={statusItems.reduce((sum, item) => sum + item.value, 0)}
            items={statusItems}
          />
        </article>

        <article className="executive-panel rounded-xl border border-line bg-panel p-4">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <h2 className="m-0 text-base font-semibold">Spend by month</h2>
              <p className="mb-0 mt-1 text-xs text-muted">Actual spend · UGX</p>
            </div>
            <span className="text-xs font-semibold text-muted">FY 2026/27</span>
          </div>
          <div className="overflow-x-auto">
            <div className="executive-chart flex h-32 min-w-0 items-end justify-between gap-1 px-1 pt-6 sm:gap-2" aria-label="Monthly procurement spend bar chart" role="group">
              {spendMonths.map((item) => {
                const isActive = activeMonth === item.month;
                return (
                  <button
                    key={item.month}
                    type="button"
                    className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    aria-label={`${item.month}: ${item.displayAmount}${item.projected ? ', projected' : ''}`}
                    onMouseEnter={() => setActiveMonth(item.month)}
                    onMouseLeave={() => setActiveMonth(null)}
                    onFocus={() => setActiveMonth(item.month)}
                    onBlur={() => setActiveMonth(null)}
                  >
                    {isActive && (
                      <span className="pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap rounded bg-slate-900 px-2 py-1 text-[10px] font-semibold text-white shadow-lg" style={{ left: '50%', bottom: `calc(${item.value}% + 8px)` }} aria-hidden="true">
                        {item.displayAmount}{item.projected ? ' · Projected' : ''}
                      </span>
                    )}
                    <span
                      className={`w-full rounded-t-sm transition-colors duration-200 ${item.projected && item.month === 'Dec' ? 'bg-sky-700 group-hover:bg-sky-600' : 'bg-sky-600 group-hover:bg-sky-500'}`}
                      style={{ height: `${item.value}%` }}
                      aria-hidden="true"
                    />
                    <span className={`mt-2 text-[11px] font-medium ${isActive ? 'text-content' : 'text-muted'}`}>{item.month}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <p className="mb-0 mt-2 text-center text-[10px] text-muted">Illustrative preview figures</p>
        </article>

        <article className="executive-panel rounded-xl border border-line bg-panel p-4">
          <div className="mb-3 flex items-start justify-between gap-3">
            <h2 className="m-0 text-base font-semibold">Budget utilization</h2>
          </div>
          <OverviewGauge
            percent={76}
            caption="Utilized"
            left={{ value: '76%', label: 'Used' }}
            right={{ value: '100%', label: 'Total' }}
          />
        </article>
      </section>

      <div className="overview-bottom executive-dashboard-bottom">
        <section className="executive-activity overflow-hidden rounded-xl border border-line bg-panel">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <h2 className="m-0 text-base font-semibold">Recent decisions</h2>
            <button type="button" className="executive-dashboard-action" onClick={onOpenAuditTrail}>
              Open audit trail <LuArrowUpRight size={13} aria-hidden="true" />
            </button>
          </div>
          <ul className="executive-decision-list">
            {recentDecisions.map((decision) => (
              <li key={decision.id}>
                <span className={`executive-decision-status executive-decision-status--${decision.tone}`}>{decision.status}</span>
                <div className="min-w-0 flex-1">
                  <strong>{decision.id} · {decision.name}</strong>
                  <small>{decision.detail}</small>
                </div>
                <time>{decision.when}</time>
              </li>
            ))}
          </ul>
        </section>

        <section className="executive-panel overflow-hidden rounded-xl border border-line bg-panel">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <h2 className="m-0 text-base font-semibold">Awaiting your decision</h2>
            <span className="rounded bg-sky-50 px-2 py-1 text-[9px] font-bold text-sky-700">12 in queue</span>
          </div>
          <ul className="executive-awaiting-list">
            {awaitingList.map((request) => (
              <li key={request.id}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <strong>{request.name}</strong>
                    <small>{request.id} · {request.type}</small>
                  </div>
                  <strong className="whitespace-nowrap text-xs">{request.amount}</strong>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="executive-request-tag">{request.status}</span>
                  {request.emergency && <span className="executive-request-tag executive-request-tag--emergency">Emergency</span>}
                  <span className="text-[10px] text-muted">{request.note}</span>
                  {request.emergency && <EmergencyDueChip requiredDate={'requiredDate' in request ? request.requiredDate : undefined} />}
                </div>
                <button type="button" className="executive-request-view" onClick={onOpenApprovals}>
                  <LuCheck size={12} aria-hidden="true" /> View request
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </RoleDashboardLayout>
  );
}
