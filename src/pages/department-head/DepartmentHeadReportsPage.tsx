import { useState } from 'react';
import { LuChartColumn, LuFileText } from 'react-icons/lu';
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
      <main className="purchase-main department-head-requests flex min-w-0 flex-col gap-4">
        <div className="purchase-heading">
          <div>
            <p className="department-head-breadcrumb">Department Head / Reports</p>
            <h1>Department Reports</h1>
            <p>Generate and review department procurement reports.</p>
          </div>
          <LuChartColumn className="hidden text-[#635bdb] sm:block dark:text-[#aaa3ff]" size={22} aria-hidden="true" />
        </div>

        <section className="rounded-xl border border-line bg-panel p-6 text-content shadow-sm sm:p-8" aria-labelledby="department-reports-empty-title">
          <div className="mx-auto flex max-w-xl flex-col items-center text-center">
            <span className="mb-3 inline-flex size-11 items-center justify-center rounded-full bg-[#635bdb]/10 text-[#635bdb] dark:bg-[#aaa3ff]/15 dark:text-[#aaa3ff]">
              <LuFileText size={21} aria-hidden="true" />
            </span>
            <h2 id="department-reports-empty-title" className="m-0 text-[15px] font-semibold text-content">Your department reports will appear here</h2>
            <p className="mt-2 max-w-lg text-[12px] leading-relaxed text-muted">You can generate and review procurement reports for your department from this page. There are no reports to display yet.</p>
          </div>
        </section>
      </main>
    </div>
  </div>;
}
