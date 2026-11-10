import { useState } from 'react';
import { LuCheck, LuChevronRight, LuCoins, LuLayers3, LuShoppingCart, LuCircleCheck, LuPlus } from 'react-icons/lu';
import './procurementDashboardDesign.css';

const projects = [
  { code: 'SC', title: 'Cloud Server Licenses', amount: 'UGX 12,500', status: 'Approved', date: 'Feb 18, 2025', tone: 'green' },
  { code: 'MS', title: 'Marketing Software', amount: 'UGX 8,900', status: 'Pending', date: 'Feb 17, 2025', tone: 'amber' },
  { code: 'OF', title: 'Office Furniture', amount: 'UGX 6,200', status: 'Approved', date: 'Feb 14, 2025', tone: 'green' },
];

export function ProcurementDashboardDesign({ audience, onNewRequest, onApprovals, onPurchaseOrders }: { audience: 'department' | 'finance'; onNewRequest?: () => void; onApprovals?: () => void; onPurchaseOrders?: () => void }) {
  const [completedTasks, setCompletedTasks] = useState([false, false, true]);
  const finance = audience === 'finance';
  return <div className="proc-dashboard">
    <header className="proc-dashboard-heading"><div><h1>Overview</h1><p>A quick look at your procurements, approvals and spend.</p></div>{!finance && <button className="proc-new-request" onClick={onNewRequest}><LuPlus /> New Request</button>}</header>
    <section className="proc-metrics" aria-label="Procurement summary">
      {[
        { label: finance ? 'Purchase Requests' : 'Purchase Requests', value: '24', note: '+14% from last month', icon: LuShoppingCart, tone: 'mint' },
        { label: 'Approvals', value: '8', note: '+33% from last month', icon: LuCircleCheck, tone: 'violet' },
        { label: 'Purchase Orders', value: '17', note: '+6% from last month', icon: LuLayers3, tone: 'yellow' },
        { label: 'Total Spend', value: 'UGX 63,400', note: '+12% from last month', icon: LuCoins, tone: 'purple' },
      ].map(({ label, value, note, icon: Icon, tone }) => <article className="proc-panel proc-metric" key={label}><span className={`proc-icon ${tone}`}><Icon /></span><div><small>{label}</small><strong>{value}</strong><em>⌃ {note}</em></div></article>)}
    </section>
    <section className="proc-charts" aria-label="Procurement charts">
      <article className="proc-panel proc-chart"><h2>Request Status</h2><div className="proc-status-chart"><div className="proc-donut"><strong>73%</strong></div><ul><li><i className="dot amber"/>Pending <b>3</b></li><li><i className="dot violet-dot"/>Approved <b>18</b></li><li><i className="dot coral"/>Rejected <b>3</b></li></ul></div></article>
      <article className="proc-panel proc-chart"><h2>Spend by Department</h2><div className="proc-bar-chart"><div className="axis"><span>30K</span><span>20K</span><span>10K</span><span>0</span></div>{[['IT', '38%'], ['Marketing', '83%'], ['Office', '55%']].map(([name, height], i) => <div className="proc-bar-wrap" key={name}><i className={`proc-bar bar-${i}`} style={{ height }}/><small>{name}</small></div>)}</div></article>
      <article className="proc-panel proc-chart"><h2>Budget Utilization</h2><div className="proc-gauge"><svg className="proc-gauge-arc" viewBox="0 0 160 90" role="img" aria-label="68 percent of budget utilized">{Array.from({ length: 19 }, (_, index) => <rect key={index} x="75" y="7" width="10" height="22" rx="4" transform={`rotate(${-180 + index * 10} 80 80)`} fill={index < 13 ? '#395340' : '#edf0ee'} />)}</svg><strong>68%</strong><small>Utilized</small></div><div className="proc-budget-values"><span><b>UGX 136,000</b><small>Used</small></span><span><b>UGX 200,000</b><small>Total</small></span></div></article>
    </section>
    <section className="proc-lower">
      <article className="proc-panel proc-projects"><div className="proc-section-heading"><h2>Recent Projects</h2><button onClick={finance ? onPurchaseOrders : onApprovals}>View all <LuChevronRight /></button></div><div className="proc-table-scroll"><table><thead><tr><th>Project</th><th>Value</th><th>Status</th><th>Updated</th><th/></tr></thead><tbody>{projects.map((p) => <tr key={p.code}><td><span className="proc-project-code">{p.code}</span>{p.title}</td><td>{p.amount}</td><td><span className={`proc-pill ${p.tone}`}><i/> {p.status}</span></td><td>{p.date}</td><td><button className="proc-more" aria-label={`More options for ${p.title}`}>···</button></td></tr>)}</tbody></table></div></article>
      <article className="proc-panel proc-tasks"><div className="proc-section-heading"><h2>My Tasks</h2><button onClick={onApprovals}>View all <LuChevronRight /></button></div><ul>{[['Review 3 pending requests', 'Due today'], ['Approve marketing software', 'Due Feb 20, 2025'], ['Update budget for Q2', 'Completed']].map(([title, due], index) => <li className={completedTasks[index] ? 'completed' : ''} key={title}><button type="button" className="proc-checkbox" role="checkbox" aria-checked={completedTasks[index]} aria-label={`${completedTasks[index] ? 'Mark incomplete' : 'Mark complete'}: ${title}`} onClick={() => setCompletedTasks((tasks) => tasks.map((value, taskIndex) => taskIndex === index ? !value : value))}>{completedTasks[index] && <LuCheck/>}</button><span>{title}<small>{completedTasks[index] ? 'Completed' : due}</small></span></li>)}</ul></article>
    </section>
  </div>;
}
