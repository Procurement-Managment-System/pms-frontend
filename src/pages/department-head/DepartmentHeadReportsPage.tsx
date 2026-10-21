import { useState } from 'react';
import { LuCalendarDays, LuDownload, LuFileText, LuListFilter, LuSearch } from 'react-icons/lu';
import { PurchaseRequestsSidebar } from '../../components/department-head/PurchaseRequestsSidebar.tsx';
import { PurchaseRequestsHeader } from '../../components/department-head/PurchaseRequestsHeader.tsx';
import '../../styles/department-head/createPurchaseRequest.css';

type ReportsNavigationTarget = 'dashboard' | 'requests' | 'budgets' | 'delegated' | 'reports';

export function DepartmentHeadReportsPage({ dark, toggleTheme, onNavigate }: {
  dark: boolean;
  toggleTheme: () => void;
  onNavigate: (view: ReportsNavigationTarget) => void;
}) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [search, setSearch] = useState('');

  function navigate(label: string) {
    setMobileNavOpen(false);
    if (label === 'Overview') onNavigate('dashboard');
    else if (label === 'Purchase Requests') onNavigate('requests');
    else if (label === 'Budgets') onNavigate('budgets');
    else if (label === 'Technical specifications') onNavigate('delegated');
    else if (label === 'Reports') onNavigate('reports');
  }

  return <div className={`purchase-screen department-head-screen dh-purchase-requests ${dark ? 'theme-dark dark' : 'theme-light'}`}>
    <PurchaseRequestsSidebar dark={dark} approvalCount={0} currentPage="Reports" mobileOpen={mobileNavOpen} onToggleTheme={toggleTheme} onNavigate={navigate} onCloseMobile={() => setMobileNavOpen(false)} />
    <div className="purchase-content">
      <PurchaseRequestsHeader onOpenMenu={() => setMobileNavOpen((open) => !open)} onNotice={() => undefined} onOpenProfile={() => undefined} searchValue={search} onSearch={setSearch} />
      <main className="purchase-main department-head-requests flex min-w-0 flex-col gap-4 dh-reports-main">
        <section className="dh-reports-page-heading" aria-labelledby="department-reports-title">
          <div className="min-w-0">
            <p className="department-head-breadcrumb">Department Head / Reports</p>
            <h1 id="department-reports-title">Reports</h1>
            <p>Review your department’s procurement activity for a selected reporting period.</p>
          </div>
          <div className="dh-reports-export-actions" aria-label="Report export options">
            <button type="button" aria-disabled="true" title="PDF export will be available later" className="dh-reports-placeholder-button"><LuDownload size={13} aria-hidden="true" />Export PDF</button>
            <button type="button" aria-disabled="true" title="CSV export will be available later" className="dh-reports-placeholder-button"><LuDownload size={13} aria-hidden="true" />Export CSV</button>
          </div>
        </section>

        <section className="dh-reports-toolbar" aria-label="Report filters">
          <label className="dh-reports-search">
            <LuSearch size={14} aria-hidden="true" />
            <span className="sr-only">Search reports</span>
            <input type="search" placeholder="Search report name or record..." />
          </label>
          <label className="sr-only" htmlFor="reports-period">Reporting period</label>
          <div className="dh-reports-select-wrap"><LuCalendarDays size={13} aria-hidden="true" /><select id="reports-period" defaultValue=""><option value="">Select period</option><option>This month</option><option>Last month</option><option>This quarter</option><option>This year</option></select></div>
          <label className="sr-only" htmlFor="reports-department">Department</label>
          <select id="reports-department" className="dh-reports-select" defaultValue=""><option value="">Select department</option><option>My department</option></select>
          <label className="sr-only" htmlFor="reports-category">Category</label>
          <select id="reports-category" className="dh-reports-select" defaultValue=""><option value="">All categories</option></select>
          <button type="button" aria-disabled="true" title="Filtering will be available later" className="dh-reports-filter-button"><LuListFilter size={14} aria-hidden="true" />Filter</button>
        </section>

        <section className="dh-reports-empty-state" aria-labelledby="department-reports-empty-title">
          <LuFileText size={19} aria-hidden="true" />
          <div><h2 id="department-reports-empty-title">No reports available</h2><p>Department procurement reports will appear here when available.</p></div>
        </section>
      </main>
    </div>
  </div>;
}
