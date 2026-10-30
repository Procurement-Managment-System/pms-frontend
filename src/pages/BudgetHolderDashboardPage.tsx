import { LuArrowRight, LuCheck, LuChevronDown, LuPlus, LuTriangleAlert } from 'react-icons/lu';
import '../styles/budget-holder/dashboard.css';

const budgetRows = [
  { code: 'OPS-2026', title: 'Operations budget', centre: 'CC-01-001', pending: 50900, utilization: 75, state: 'Healthy' },
  { code: 'FAC-ICT-2026', title: 'Facilities and ICT', centre: 'ITC-003', pending: 81500, utilization: 88, state: 'Near limit' },
  { code: 'ADMN-SUP-2026', title: 'Administration support', centre: 'CC-ADM-006', pending: 46800, utilization: 61, state: 'Healthy' },
  { code: 'TRN-OPS-2026', title: 'Operations training', centre: 'CC-OPS-008', pending: 63250, utilization: 42, state: 'Healthy' },
];

const approvalRows = [
  { ref: 'PO-104', title: 'Office supplies replenishment', amount: 24200, status: 'Approved', date: '11 Oct 2026', requester: 'Angela Tendo' },
  { ref: 'REQ-2208', title: 'Building maintenance materials', amount: 18710, status: 'Approved', date: '10 Oct 2026', requester: 'David Okello' },
  { ref: 'REQ-2205', title: 'Network switches and cabling', amount: 81500, status: 'Pending', date: '09 Oct 2026', requester: 'Sarah Namusoke' },
  { ref: 'PO-103', title: 'Printer toner and stationery', amount: 12600, status: 'Approved', date: '08 Oct 2026', requester: 'Michael Kato' },
];

const trend = [
  { month: 'May', amount: 48 }, { month: 'Jun', amount: 66 }, { month: 'Jul', amount: 53 },
  { month: 'Aug', amount: 78 }, { month: 'Sep', amount: 62 }, { month: 'Oct', amount: 84 },
];

const money = (value: number) => 'UGX ' + new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 }).format(value);

export function BudgetHolderDashboardPage({ onCreateRequest, onOpenApprovals, onOpenBudgets }: {
  onCreateRequest: () => void;
  onOpenApprovals: () => void;
  onOpenBudgets: () => void;
}) {
  return (
    <div className="budget-holder-dashboard">
      <div className="bh-heading-row">
        <div><p className="bh-breadcrumb">Budget Holder / Overview</p><h1>Overview</h1><p className="bh-description">Your budget, approvals and procurement activity at a glance.</p></div>
        <button type="button" className="bh-new-request" onClick={onCreateRequest}><LuPlus size={13} /> New Request</button>
      </div>
      <section className="bh-stat-grid" aria-label="Budget holder summary">
        <article className="bh-stat"><span>Pending Approvals</span><strong>8</strong><small className="bh-amber">UGX 250,900 waiting</small></article>
        <article className="bh-stat"><span>Approved This Month</span><strong>24</strong><small className="bh-green">↑ 4 vs last month</small></article>
        <article className="bh-stat"><span>Budget Used</span><strong>UGX 245,600</strong><small>82% of annual budget</small></article>
        <article className="bh-stat"><span>Open Purchase Orders</span><strong>7</strong><small>4 awaiting delivery</small></article>
      </section>
      <section className="bh-card">
        <div className="bh-card-heading"><div><h2>Budget Utilization</h2><p>Current allocations and committed spend across the selected department.</p></div><button type="button" className="bh-text-link" onClick={onOpenBudgets}>See budgets <LuArrowRight size={11} /></button></div>
        <div className="bh-budget-top">
          <div className="bh-donut-block"><strong>Budget Approval</strong><div className="bh-donut" aria-label="75 percent budget utilization"><div><b>75%</b><small>Utilized</small></div></div></div>
          <div className="bh-legend"><span><i className="bh-dot approved" /> Approved</span><span><i className="bh-dot pending" /> Pending</span><span><i className="bh-dot rejected" /> Rejected</span><small>12 cost centres</small></div>
          <div className="bh-budget-metric"><span>Pending Value</span><b>UGX 250,900</b><small>Awaiting your approval</small><button type="button" onClick={onOpenApprovals}>Review 8 items <LuArrowRight size={10} /></button></div>
          <div className="bh-budget-metric"><span>Budget Utilization</span><b>UGX 245,600</b><small>Total Budget</small></div>
          <div className="bh-authority"><span>Authority Status</span><small><LuCheck /> Active: Approvals</small><small><LuCheck /> Self approval: UGX 0</small><small className="warning"><LuTriangleAlert /> Limit: UGX 150,000 per item</small></div>
        </div>
        <div className="bh-budget-table-heading"><strong>Budget Codes</strong><button type="button">This financial year <LuChevronDown size={10} /></button></div>
        <div className="bh-table-scroll"><table className="bh-table"><thead><tr><th>Budget Code</th><th>Cost Centre</th><th>Pending Value</th><th>Budget Utilization</th><th>Authority Status</th></tr></thead><tbody>
          {budgetRows.map((row) => <tr key={row.code}><td><b>{row.code}</b><small>{row.title}</small></td><td>{row.centre}</td><td>{money(row.pending)}</td><td><span className="bh-progress"><i style={{ width: row.utilization + '%' }} /></span><b className="bh-percent">{row.utilization}%</b></td><td><span className={row.state === 'Healthy' ? 'bh-state healthy' : 'bh-state warning'}>{row.state}</span></td></tr>)}
        </tbody></table></div>
      </section>
      <section className="bh-card" id="budget-holder-approval-activity">
        <div className="bh-card-heading"><div><h2>Approval Activity</h2><p>Recent decisions and the current approval pipeline.</p></div><button type="button" className="bh-text-link" onClick={onOpenApprovals}>View all approvals <LuArrowRight size={11} /></button></div>
        <div className="bh-activity-stats"><div><span>Pending</span><b>8</b><small>awaiting your action</small></div><div><span>Approved</span><b>24</b><small>this month</small></div><div><span>Rejected</span><b>2</b><small>this month</small></div><div><span>Escalated</span><b>3</b><small>to Finance</small></div></div>
        <div className="bh-table-scroll"><table className="bh-table bh-approval-table"><thead><tr><th>Request</th><th>Amount</th><th>Status</th><th>Date</th><th>Requester</th><th /></tr></thead><tbody>
          {approvalRows.map((row) => <tr key={row.ref}><td><b>{row.ref}</b><small>{row.title}</small></td><td>{money(row.amount)}</td><td><span className={row.status === 'Approved' ? 'bh-pill approved' : 'bh-pill pending'}>{row.status}</span></td><td>{row.date}</td><td>{row.requester}</td><td>{row.status === 'Pending' ? <button className="bh-review" type="button" onClick={onOpenApprovals}>Review</button> : <LuCheck className="bh-approved-check" size={12} aria-label="Approved" />}</td></tr>)}
        </tbody></table></div>
      </section>
      <section className="bh-card bh-trends-card">
        <div className="bh-card-heading"><div><h2>Spending Trends</h2><p>Monthly spend from approved requests and purchase orders.</p></div><button type="button" className="bh-text-link">Last 6 months <LuChevronDown size={10} /></button></div>
        <div className="bh-trend-chart" role="img" aria-label="Spending trend from May to October"><div className="bh-axis"><span>UGX 300k</span><span>UGX 200k</span><span>UGX 100k</span><span>UGX 0</span></div><div className="bh-bars">{trend.map((item) => <div className="bh-bar-column" key={item.month}><i style={{ height: item.amount + '%' }} /><small>{item.month}</small></div>)}</div></div>
      </section>
    </div>
  );
}
