import { useState } from 'react';
import { BudgetSubmissions } from '../components/budget-holder/BudgetSubmissions.tsx';
import { FinanceApprovalQueuePage } from './FinanceApprovalQueuePage.tsx';
import { FinanceCatalogueApprovalsPage } from './FinanceCatalogueApprovalsPage.tsx';
import { OrganisationApprovalRequests } from './NotificationsPage.tsx';

const sections = ['All approvals', 'Request approvals', 'Catalogue approvals', 'Budget approvals', 'Other approvals'] as const;
type ApprovalSection = (typeof sections)[number];

export function FinanceApprovalsPage() {
  const [section, setSection] = useState<ApprovalSection>('All approvals');
  const approvalViews = [
    { label: 'Request approvals', content: <FinanceApprovalQueuePage includeSupplementalApprovals={false} /> },
    { label: 'Catalogue approvals', content: <FinanceCatalogueApprovalsPage /> },
    { label: 'Budget approvals', content: <BudgetSubmissions financeVariant /> },
    { label: 'Other approvals', content: <OrganisationApprovalRequests financeVariant excludeCatalogue /> },
  ];

  return <div className="grid gap-4">
    <nav className="flex flex-wrap gap-2 border-b border-line pb-2" aria-label="Approval categories" role="tablist">
      {sections.map((item) => <button key={item} type="button" role="tab" aria-selected={section === item} onClick={() => setSection(item)} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${section === item ? 'border-accent bg-accent text-white' : 'border-line bg-panel text-content hover:bg-surface'}`}>{item}</button>)}
    </nav>
    {approvalViews.filter((view) => section === 'All approvals' || view.label === section).map((view) => (
      <section key={view.label} aria-label={view.label}>{view.content}</section>
    ))}
  </div>;
}
