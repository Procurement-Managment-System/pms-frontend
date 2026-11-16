import { useState } from 'react';
import { BudgetSubmissions } from '../components/budget-holder/BudgetSubmissions.tsx';
import { FinanceApprovalQueuePage } from './FinanceApprovalQueuePage.tsx';
import { FinanceCatalogueApprovalsPage } from './FinanceCatalogueApprovalsPage.tsx';
import { OrganisationApprovalRequests } from './NotificationsPage.tsx';

const sections = ['All approvals', 'Catalogue approvals', 'Budget approvals', 'Other approvals'] as const;
type ApprovalSection = (typeof sections)[number];

export function FinanceApprovalsPage() {
  const [section, setSection] = useState<ApprovalSection>('All approvals');

  return <div className="grid gap-4">
    <nav className="flex flex-wrap gap-2 border-b border-line pb-2" aria-label="Approval categories" role="tablist">
      {sections.map((item) => <button key={item} type="button" role="tab" aria-selected={section === item} onClick={() => setSection(item)} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${section === item ? 'border-accent bg-accent text-white' : 'border-line bg-panel text-content hover:bg-surface'}`}>{item}</button>)}
    </nav>
    {section === 'All approvals' ? <FinanceApprovalQueuePage includeSupplementalApprovals={false}/>
      : section === 'Catalogue approvals' ? <FinanceCatalogueApprovalsPage/>
        : section === 'Budget approvals' ? <BudgetSubmissions financeVariant/>
          : <OrganisationApprovalRequests financeVariant/>}
  </div>;
}
