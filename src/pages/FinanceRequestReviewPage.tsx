import { useMemo, useState } from 'react';
import { LuArrowDownToLine, LuCalendarDays, LuCheck, LuChevronLeft, LuChevronRight, LuCircleCheck, LuCircleX, LuClock3, LuFileText, LuFilter, LuLandmark, LuSearch, LuUserRound, LuWallet, LuX } from 'react-icons/lu';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import '../styles/finance-request-review.css';

type ReviewState = 'In Review' | 'Verified' | 'Returned';
type RequestRow = { id: string; description: string; department: string; value: number; budget: string; state: ReviewState; date: string; requester: string };

const requests: RequestRow[] = [
  { id: 'REQ-2026-0147', description: 'Laboratory chemicals and reagents', department: 'Science', value: 12_500_000, budget: 'Within Budget', state: 'In Review', date: '12 Nov 2026', requester: 'Mugisha Sandra' },
  { id: 'REQ-2026-0146', description: 'ICT equipment (Laptops - 5)', department: 'ICT', value: 25_000_000, budget: 'Near Limit', state: 'In Review', date: '12 Nov 2026', requester: 'Daniel Okello' },
  { id: 'REQ-2026-0144', description: 'Classroom desks (20 units)', department: 'Administration', value: 8_000_000, budget: 'Within Budget', state: 'In Review', date: '11 Nov 2026', requester: 'Amina Nansubuga' },
  { id: 'REQ-2026-0143', description: 'Sports equipment (balls, cones, jerseys)', department: 'Sports', value: 4_500_000, budget: 'Within Budget', state: 'Verified', date: '11 Nov 2026', requester: 'Peter Ssemanda' },
  { id: 'REQ-2026-0141', description: 'Canteen supplies (food items)', department: 'Catering', value: 6_200_000, budget: 'Within Budget', state: 'Returned', date: '10 Nov 2026', requester: 'Joan Atim' },
];
const currency = new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 });
const tabs = ['All Requests', 'In Review', 'Verified', 'Returned'] as const;

export function FinanceRequestReviewPage() {
  const [activeTab, setActiveTab] = useState<(typeof tabs)[number]>('All Requests');
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('All departments');
  const [budgetStatus, setBudgetStatus] = useState('All statuses');
  const [selected, setSelected] = useState<RequestRow | null>(null);
  const [page, setPage] = useState(1);
  const filtered = useMemo(() => requests.filter((request) => {
    const matchesTab = activeTab === 'All Requests' || request.state === activeTab;
    const matchesSearch = `${request.id} ${request.description} ${request.department} ${request.requester}`.toLowerCase().includes(search.toLowerCase());
    const matchesDepartment = department === 'All departments' || request.department === department;
    const matchesBudget = budgetStatus === 'All statuses' || request.budget === budgetStatus;
    return matchesTab && matchesSearch && matchesDepartment && matchesBudget;
  }), [activeTab, budgetStatus, department, search]);
  const counts: Record<(typeof tabs)[number], number> = { 'All Requests': 18, 'In Review': 7, Verified: 36, Returned: 4 };
  const rowStatus = (state: ReviewState) => state === 'Verified' ? 'verified' : state === 'Returned' ? 'returned' : 'review';

  return <DashboardPageLayout eyebrow="Finance" title="Request Review" description="Review approved requisitions, verify financial details, budget impact and supporting documents before payment." className="finance-request-review-page" controls={<button type="button" className="frr-export"><LuArrowDownToLine size={14}/> Export <span>⌄</span></button>}>
    <div className="frr-summary" aria-label="Request summary">
      <article className="frr-summary-card frr-summary-purple"><span className="frr-summary-icon"><LuFileText/></span><div><strong>18</strong><b>Requests for Finance</b><small>Dept. approved &amp; awaiting finance</small></div></article>
      <article className="frr-summary-card frr-summary-amber"><span className="frr-summary-icon"><LuClock3/></span><div><strong>7</strong><b>In Review</b><small>Currently under verification</small></div></article>
      <article className="frr-summary-card frr-summary-green"><span className="frr-summary-icon"><LuCircleCheck/></span><div><strong>36</strong><b>Verified</b><small>Financially verified</small></div></article>
      <article className="frr-summary-card frr-summary-red"><span className="frr-summary-icon"><LuCircleX/></span><div><strong>4</strong><b>Returned</b><small>Returned for clarification</small></div></article>
    </div>
    <div className="frr-tabs" role="tablist" aria-label="Request status">
      {tabs.map((tab) => <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} className={activeTab === tab ? 'is-active' : ''} onClick={() => setActiveTab(tab)}>{tab} ({counts[tab]})</button>)}
    </div>
    <div className="frr-review-layout">
      <section className="frr-list-panel" aria-label="Finance requests">
        <div className="frr-filters">
          <label className="frr-search"><LuSearch size={14}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by reference, description or department…" aria-label="Search requests"/></label>
          <select value={department} onChange={(event) => setDepartment(event.target.value)} aria-label="Filter department"><option>All departments</option>{[...new Set(requests.map((item) => item.department))].map((item) => <option key={item}>{item}</option>)}</select>
          <select value={budgetStatus} onChange={(event) => setBudgetStatus(event.target.value)} aria-label="Filter budget status"><option>All statuses</option><option>Within Budget</option><option>Near Limit</option></select>
          <button className="frr-filter-button" type="button" aria-label="More filters"><LuFilter size={14}/></button>
        </div>
        <div className="frr-table-wrap"><table className="frr-table"><thead><tr><th><input type="checkbox" aria-label="Select all requests"/></th><th>Request No.</th><th>Description</th><th>Department</th><th>Value (UGX)</th><th>Budget Status</th><th>Status</th><th>Received</th></tr></thead><tbody>
          {filtered.map((request) => <tr key={request.id} className={selected?.id === request.id ? 'is-selected' : ''} onClick={() => setSelected(request)}><td><input type="checkbox" aria-label={`Select ${request.id}`} onClick={(event) => event.stopPropagation()}/></td><td><button type="button" className="frr-request-link" onClick={(event) => { event.stopPropagation(); setSelected(request); }}>{request.id}</button></td><td>{request.description}</td><td><span className="frr-department"><LuLandmark size={12}/>{request.department}</span></td><td>{currency.format(request.value)}</td><td><span className={`frr-pill ${request.budget === 'Near Limit' ? 'near' : 'within'}`}>{request.budget}</span></td><td><span className={`frr-pill ${rowStatus(request.state)}`}>{request.state}</span></td><td>{request.date}</td></tr>)}
          {!filtered.length && <tr><td colSpan={8} className="frr-empty">No requests match these filters.</td></tr>}
        </tbody></table></div>
        <footer className="frr-pagination"><span>Showing 1–{filtered.length} of {filtered.length || 0} requests</span><div><button type="button" aria-label="Previous page" onClick={() => setPage(Math.max(1, page - 1))}><LuChevronLeft size={14}/></button>{[1, 2, 3, 4].map((number) => <button type="button" key={number} className={page === number ? 'is-current' : ''} onClick={() => setPage(number)}>{number}</button>)}<button type="button" aria-label="Next page" onClick={() => setPage(page + 1)}><LuChevronRight size={14}/></button></div></footer>
      </section>
    </div>
    {selected && <div className="frr-modal-backdrop" onMouseDown={() => setSelected(null)}><aside className="frr-detail frr-detail-modal" role="dialog" aria-modal="true" aria-labelledby="frr-detail-title" onMouseDown={(event) => event.stopPropagation()}>
        <header><div><h2 id="frr-detail-title">Request Details</h2><span className="frr-pill review">For Review</span></div><button type="button" aria-label="Close request details" onClick={() => setSelected(null)}><LuX size={15}/></button></header>
        <strong className="frr-selected-id">{selected.id}</strong><p className="frr-selected-description">{selected.description}</p>
        <dl className="frr-request-facts"><div><dt><LuLandmark/>Department</dt><dd>{selected.department}</dd></div><div><dt><LuUserRound/>Requested by</dt><dd>{selected.requester}</dd></div><div><dt><LuCalendarDays/>Date Submitted</dt><dd>11 Nov 2026</dd></div><div><dt><LuCheck/>Dept. Approval</dt><dd><span className="frr-pill within">Approved</span> <small>12 Nov 2026</small></dd></div><div><dt><LuWallet/>Request Value</dt><dd>{currency.format(selected.value)}</dd></div></dl>
        <section className="frr-detail-section"><header><h3>Budget Impact</h3><button type="button">View Details</button></header><div className="frr-budget-stats"><div><small>Allocated</small><strong>UGX 50,000,000</strong></div><div><small>Committed</small><strong>UGX 18,000,000</strong></div><div><small>Available</small><strong className="available">UGX 32,000,000</strong></div></div></section>
        <section className="frr-detail-section"><header><h3>Supporting Documents (3)</h3></header><ul className="frr-documents">{[['Quotation - ChemSupplies Ltd.pdf', '1.2 MB'], ['Department Approval.pdf', '540 KB'], ['Specifications.pdf', '860 KB']].map(([name, size]) => <li key={name}><span className="frr-pdf">PDF</span><span>{name}<small>{size}</small></span><button type="button" aria-label={`Download ${name}`}><LuArrowDownToLine size={13}/></button></li>)}</ul></section>
        <div className="frr-actions"><button type="button" className="return"><LuChevronLeft size={13}/> Return</button><button type="button" className="verify"><LuCheck size={13}/> Verify &amp; Approve</button><button type="button" className="clarify">Request clarification</button></div>
      </aside></div>}
  </DashboardPageLayout>;
}
