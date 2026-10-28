import { useState } from 'react';
import { DepartmentHeadSidebar, type DepartmentHeadNavPage } from '../../components/layout/DepartmentHeadSidebar.tsx';
import { PurchaseRequestsHeader } from '../../components/department-head/PurchaseRequestsHeader.tsx';
import { BudgetEmptyState, BudgetErrorState, BudgetLoadingState, BudgetPageHeader } from '../../components/department-head/budgets/BudgetComponents.tsx';
import type { BudgetMetric } from '../../api/budgets/budgetTypes.ts';
import { formatBudgetAmount } from '../../utils/budgets/budgetFormatters.ts';
import { useDepartmentBudget } from '../../hooks/department-head/budgets/useDepartmentBudget.ts';
import '../../styles/department-head/budgets/budgets.css';
import '../../styles/department-head/compactWorkspaceTypography.css';

const metricCopy: Record<BudgetMetric, { title: string; description: string }> = {
  allocation: { title: 'Total budget', description: 'The approved allocation for this department and budget period.' },
  available: { title: 'Available balance', description: 'The approved allocation remaining after reserved commitments.' },
  commitments: { title: 'Commitments', description: 'Amounts reserved by approved and pending department requests.' },
  utilization: { title: 'Budget utilization', description: 'Reserved commitments as a percentage of the approved allocation.' },
};

export function DepartmentHeadBudgetDetailsPage({
  metric,
  dark,
  toggleTheme,
  onBack,
  onOpenDashboard,
  onOpenApprovals,
  onOpenRequests,
  onOpenReports,
  onOpenPurchaseOrders,
  onOpenHelp,
  onOpenProfile,
}: {
  metric: BudgetMetric;
  dark: boolean;
  toggleTheme: () => void;
  onBack: () => void;
  onOpenDashboard: () => void;
  onOpenApprovals?: () => void;
  onOpenRequests?: () => void;
  onOpenReports: () => void;
  onOpenPurchaseOrders?: () => void;
  onOpenHelp?: () => void;
  onOpenProfile?: () => void;
}) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [navigationNotice, setNavigationNotice] = useState('');
  const [search, setSearch] = useState('');
  const { data: budget, loading, error, reload } = useDepartmentBudget();
  const copy = metricCopy[metric];
  const commitments = budget?.commitments.reduce((sum, item) => sum + item.amount, 0) ?? 0;
  const available = budget?.allocation == null ? null : budget.allocation - commitments;
  const values: Record<BudgetMetric, string> = {
    allocation: formatBudgetAmount(budget?.allocation ?? null),
    available: formatBudgetAmount(available),
    commitments: formatBudgetAmount(commitments),
    utilization: budget?.allocation ? `${Math.round(commitments / budget.allocation * 100)}%` : 'Unavailable',
  };
  const commitmentsList = (budget?.commitments ?? []).filter((item) =>
    `${item.reference} ${item.requester} ${item.costCentre} ${item.status}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );

  function navigate(page: DepartmentHeadNavPage) {
    setMobileNavOpen(false);
    setNavigationNotice('');
    if (page === 'budgets') onBack();
    else if (page === 'requests') (onOpenRequests ?? onBack)();
    else if (page === 'overview') onOpenDashboard();
    else if (page === 'approvals') onOpenApprovals ? onOpenApprovals() : setNavigationNotice('Approvals are not available here.');
    else if (page === 'reports') onOpenReports();
    else if (page === 'purchase-orders') onOpenPurchaseOrders ? onOpenPurchaseOrders() : setNavigationNotice('Purchase Orders are not available here.');
    else if (page === 'help') onOpenHelp ? onOpenHelp() : setNavigationNotice('Help & Support is not available here.');
    else if (page === 'profile') onOpenProfile ? onOpenProfile() : setNavigationNotice('Profile is not available here.');
  }

  return <div className={`purchase-screen department-head-screen dh-budget-page dh-budget-detail-page ${dark ? 'theme-dark dark' : 'theme-light'}`}>
    <DepartmentHeadSidebar activePage="budgets" dark={dark} approvalCount={0} mobileOpen={mobileNavOpen} onCloseMobile={() => setMobileNavOpen(false)} toggleTheme={toggleTheme} onNavigate={navigate} />
    <div className="purchase-content">
      <PurchaseRequestsHeader
        onOpenMenu={() => setMobileNavOpen((open) => !open)}
        onNotice={() => undefined}
        onOpenProfile={onOpenProfile ?? (() => navigate('profile'))}
        searchValue={search}
        onSearch={setSearch}
      />
      <main className="purchase-main department-head-requests flex min-w-0 animate-[budgetFadeIn_.28s_ease-out_both] flex-col gap-3.5">
        <BudgetPageHeader title={copy.title} onBack={onBack} backLabel="Budgets" />
        {navigationNotice && <p className="m-0 rounded-lg border border-line bg-panel px-3 py-2 text-[10px] text-muted" role="status">{navigationNotice}</p>}
        {loading && !budget ? <BudgetLoadingState /> : error ? <BudgetErrorState status={error.status} message={error.message} onRetry={reload} /> : budget && <>
          <section className="grid gap-2 rounded-xl border border-line bg-panel p-4 text-content shadow-sm" role="status"><h2 className="m-0 text-[11px] font-medium text-muted">{copy.title}</h2><p className="m-0 max-w-[650px] text-[11px] leading-relaxed text-muted">{copy.description}</p><strong className="text-[22px]">{values[metric]}</strong><p className="m-0 text-[10px] text-muted">{budget.department.name} department · Live requisition data</p>{budget.allocationUnavailableReason && <p className="m-0 text-[10px] text-muted">{budget.allocationUnavailableReason}</p>}</section>
          <div className="overflow-hidden rounded-xl border border-line bg-panel"><h2 className="px-4 py-3 text-[13px]">Related commitments</h2>{commitmentsList.length ? <div className="overflow-x-auto"><table className="w-full text-left text-[10px]"><thead className="bg-table text-muted"><tr>{['Request', 'Requester', 'Cost centre', 'Status', 'Amount', 'Updated'].map((heading) => <th className="px-3 py-2" key={heading}>{heading}</th>)}</tr></thead><tbody>{commitmentsList.map((item) => <tr className="border-t border-line" key={item.id}>{[item.reference, item.requester, item.costCentre, item.status, formatBudgetAmount(item.amount), item.date].map((value, index) => <td className="px-3 py-2" key={index}>{value}</td>)}</tr>)}</tbody></table></div> : <BudgetEmptyState title="No live commitments found" detail="Submitted and approved requisitions for your department will appear here." />}</div>
        </>}
      </main>
    </div>
  </div>;
}
