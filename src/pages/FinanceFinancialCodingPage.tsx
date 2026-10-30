import { useState } from 'react';
import {
  LuArrowRight,
  LuBadgeCheck,
  LuBookOpen,
  LuBuilding2,
  LuCheck,
  LuChevronRight,
  LuCircleAlert,
  LuClock3,
  LuFileCheck2,
  LuFileText,
  LuLandmark,
  LuWorkflow,
} from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';

type CodingTab = 'Coding Rules' | 'Cost Centres' | 'Ledger Accounts' | 'Default Mappings' | 'Invoice Verification';
type InvoiceStatus = 'Pending' | 'Verified' | 'On Hold' | 'Rejected';
type Invoice = {
  number: string;
  supplier: string;
  purchaseOrder: string;
  date: string;
  amount: number;
  status: InvoiceStatus;
};

const tabs: { label: CodingTab; icon: typeof LuWorkflow }[] = [
  { label: 'Coding Rules', icon: LuWorkflow },
  { label: 'Cost Centres', icon: LuBuilding2 },
  { label: 'Ledger Accounts', icon: LuLandmark },
  { label: 'Default Mappings', icon: LuBookOpen },
  { label: 'Invoice Verification', icon: LuFileCheck2 },
];

const invoices: Invoice[] = [
  { number: 'INV-2026-101', supplier: 'ABC Suppliers Ltd', purchaseOrder: 'PO-2026-055', date: '25 Oct 2026', amount: 12_500_000, status: 'Pending' },
  { number: 'INV-2026-100', supplier: 'SchoolTech Ltd', purchaseOrder: 'PO-2026-053', date: '24 Oct 2026', amount: 8_750_000, status: 'Verified' },
  { number: 'INV-2026-099', supplier: 'Edu Supplies Ltd', purchaseOrder: 'PO-2026-052', date: '22 Oct 2026', amount: 5_200_000, status: 'On Hold' },
];

const money = new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 });
const tabDescriptions: Record<CodingTab, string> = {
  'Coding Rules': 'Review the coding rules used to validate financial entries.',
  'Cost Centres': 'Review cost-centre references used during invoice processing.',
  'Ledger Accounts': 'Review ledger accounts available for financial coding.',
  'Default Mappings': 'Review default mappings applied during coding.',
  'Invoice Verification': 'Review invoice and purchase-order information before verification.',
};

export function FinanceFinancialCodingPage() {
  const [activeTab, setActiveTab] = useState<CodingTab>('Invoice Verification');
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);

  function openInvoice(invoice: Invoice) {
    setSelectedInvoice(invoice);
    setActiveTab('Invoice Verification');
  }

  return (
    <DashboardPageLayout
      eyebrow="Finance / Financial Coding"
      title="Financial Coding"
      description="Manage cost centres, account codes and invoice verification for financial processing."
      className="finance-dashboard"
      controls={
        <button
          type="button"
          onClick={() => { setSelectedInvoice(null); setActiveTab('Invoice Verification'); }}
          className="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg bg-accent px-3.5 text-xs font-semibold text-white hover:brightness-95"
        >
          Go to Invoice Verification <LuArrowRight size={14} aria-hidden="true" />
        </button>
      }
    >
      <nav aria-label="Financial coding sections" className="overflow-x-auto rounded-xl border border-line bg-panel p-1.5">
        <div className="grid min-w-[650px] grid-cols-5 gap-1">
          {tabs.map(({ label, icon: Icon }) => (
            <button
              key={label}
              type="button"
              onClick={() => { setActiveTab(label); setSelectedInvoice(null); }}
              aria-current={activeTab === label ? 'page' : undefined}
              className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border-b-2 px-2.5 text-xs font-semibold transition-colors ${activeTab === label ? 'border-accent bg-accent/5 text-accent' : 'border-transparent text-muted hover:bg-surface hover:text-content'}`}
            >
              <Icon size={15} aria-hidden="true" />{label}
            </button>
          ))}
        </div>
      </nav>

      <section aria-label="Invoice summary" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Pending Verification" count="28" amount="UGX 245,600,000" icon={<LuFileText size={18} />} />
        <MetricCard label="Verified Invoices" count="42" amount="UGX 480,350,000" icon={<LuBadgeCheck size={18} />} />
        <MetricCard label="On Hold" count="6" amount="UGX 72,300,000" icon={<LuClock3 size={18} />} />
        <MetricCard label="Rejected" count="4" amount="UGX 18,750,000" icon={<LuCircleAlert size={18} />} />
      </section>

      <section className="rounded-xl border border-line bg-panel p-4 sm:p-5" aria-live="polite">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="m-0 text-base font-semibold text-content">{activeTab}</h2>
            <p className="mb-0 mt-1 text-xs text-muted">{tabDescriptions[activeTab]}</p>
          </div>
          <span className="rounded-full border border-line bg-surface px-2.5 py-1 text-[10px] font-medium text-muted">Frontend preview</span>
        </div>
        {selectedInvoice ? (
          <div className="grid gap-3 rounded-lg border border-line bg-surface/60 p-3 sm:grid-cols-2 lg:grid-cols-4">
            <Detail label="Invoice number" value={selectedInvoice.number} />
            <Detail label="Supplier" value={selectedInvoice.supplier} />
            <Detail label="Purchase order" value={selectedInvoice.purchaseOrder} />
            <Detail label="Invoice date" value={selectedInvoice.date} />
            <Detail label="Amount" value={money.format(selectedInvoice.amount)} />
            <Detail label="Status" value={selectedInvoice.status} />
            <div className="flex items-center gap-2 text-xs text-muted sm:col-span-2"><LuCircleAlert size={15} />Verification actions will be connected when the finance API is ready.</div>
          </div>
        ) : (
          <div className="flex items-start gap-3 rounded-lg border border-line bg-surface/60 p-3 text-xs text-muted">
            <LuFileCheck2 className="mt-0.5 shrink-0 text-accent" size={16} aria-hidden="true" />
            <p className="m-0">{activeTab === 'Invoice Verification' ? 'Select an invoice below to review its details.' : `${activeTab} is available here as a frontend section. Live records and editing are not connected yet.`}</p>
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border border-line bg-panel" aria-labelledby="recent-invoices-title">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 sm:px-5">
          <div>
            <h2 id="recent-invoices-title" className="m-0 text-base font-semibold text-content">Recent Invoices</h2>
            <p className="mb-0 mt-1 text-xs text-muted">Invoices available for finance review</p>
          </div>
          <span className="text-xs text-muted">{invoices.length} invoices</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead className="bg-surface text-[10px] font-semibold uppercase tracking-wide text-muted">
              <tr>{['Invoice No.', 'Supplier', 'PO Reference', 'Invoice Date', 'Amount (UGX)', 'Status', 'Action'].map((heading) => <th key={heading} className={`px-4 py-2.5 ${heading === 'Amount (UGX)' ? 'text-right' : ''}`}>{heading}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {invoices.map((invoice) => (
                <tr key={invoice.number} className="text-content hover:bg-surface/60">
                  <td className="whitespace-nowrap px-4 py-3"><button type="button" className="font-semibold text-accent underline-offset-2 hover:underline" onClick={() => openInvoice(invoice)}>{invoice.number}</button></td>
                  <td className="whitespace-nowrap px-4 py-3">{invoice.supplier}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted">{invoice.purchaseOrder}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted">{invoice.date}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-medium">{money.format(invoice.amount)}</td>
                  <td className="px-4 py-3"><StatusBadge status={invoice.status} /></td>
                  <td className="px-4 py-3"><button type="button" className="inline-flex items-center gap-1 rounded-md border border-line bg-panel px-2.5 py-1.5 font-semibold text-content hover:bg-surface" onClick={() => openInvoice(invoice)}>View <LuChevronRight size={13} aria-hidden="true" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="m-0 border-t border-line px-4 py-2.5 text-[10px] text-muted sm:px-5">Example invoice records for layout preview. No backend requests or verification changes are made.</p>
      </section>
    </DashboardPageLayout>
  );
}

function MetricCard({ label, count, amount, icon }: { label: string; count: string; amount: string; icon: React.ReactNode }) {
  return (
    <article className="executive-kpi rounded-xl border border-line bg-panel p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0"><p className="workspace-metric-label m-0 text-xs font-semibold text-muted">{label}</p><p className="workspace-metric-value mb-0 mt-2 text-2xl font-bold tracking-tight text-content">{count}</p></div>
        <span className="rounded-lg bg-surface p-2.5 text-accent">{icon}</span>
      </div>
      <p className="workspace-metric-note mb-0 mt-3 text-xs font-medium text-muted">{amount}</p>
    </article>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div><p className="m-0 text-[10px] font-semibold uppercase tracking-wide text-muted">{label}</p><p className="mb-0 mt-1 text-xs font-medium text-content">{value}</p></div>;
}

function StatusBadge({ status }: { status: InvoiceStatus }) {
  const styles: Record<InvoiceStatus, string> = {
    Pending: 'bg-amber-50 text-amber-800',
    Verified: 'bg-emerald-50 text-emerald-800',
    'On Hold': 'bg-slate-100 text-slate-700',
    Rejected: 'bg-rose-50 text-rose-800',
  };
  const Icon = status === 'Verified' ? LuCheck : status === 'On Hold' ? LuClock3 : LuCircleAlert;
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-semibold ${styles[status]}`}><Icon size={12} aria-hidden="true" />{status}</span>;
}
