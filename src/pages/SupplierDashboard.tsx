import { useEffect, useMemo, useState } from 'react';
import { LuArrowUpRight, LuAward, LuBell, LuBuilding2, LuCheck, LuClock3, LuFileCheck2, LuFileText, LuLayers, LuPackage, LuSearch, LuShoppingCart, LuTruck } from 'react-icons/lu';
import { supplierDashboardApi, type SupplierDashboardData, type SupplierDashboardDocument } from '../api/supplierDashboard.ts';
import { DashboardFilters } from '../components/admin-dashboard/DashboardFilters.tsx';
import { DashboardStats } from '../components/admin-dashboard/DashboardStats.tsx';
import { ActivityChart } from '../components/admin-dashboard/ActivityChart.tsx';
import { AdminActivityCharts } from '../components/admin-dashboard/AdminActivityCharts.tsx';
import { DashboardPanel } from '../components/dashboard/index.ts';
import { formatMoney, kampalaDate, todayInKampala } from '../lib/format/index.ts';
import { DashboardFrame } from '../design-system/layout/index.ts';
import type { Navigate } from '../types';
import './supplierDashboard.css';

const requiredDocumentTypes = [
  ['REGISTRATION_CERTIFICATE', 'Registration certificate'],
  ['TAX_CLEARANCE', 'Tax clearance'],
  ['TRADING_LICENSE', 'Trading license'],
  ['BANK_LETTER', 'Bank letter'],
] as const;

function startDate() {
  return kampalaDate(Date.now() - 29 * 86_400_000);
}

function isVerified(document?: SupplierDashboardDocument) {
  return (document?.effective_status || document?.status || '').toUpperCase() === 'VERIFIED';
}

function documentStatus(document?: SupplierDashboardDocument) {
  const status = (document?.effective_status || document?.status || '').toUpperCase();
  if (!document) return 'Missing';
  if (status === 'VERIFIED') return 'Verified';
  if (status === 'EXPIRED') return 'Expired';
  if (status === 'REJECTED') return 'Needs replacement';
  return 'Under review';
}

function quoteStatusLabel(value: string) {
  const labels: Record<string, string> = {
    SUBMITTED: 'Submitted', UNDER_EVALUATION: 'Under evaluation', AWARDED: 'Awarded', NOT_SELECTED: 'Not selected',
  };
  return labels[value.toUpperCase()] ?? value.replaceAll('_', ' ');
}

function SupplierSummary({ data, openRFQs, activeOrders, awaitingQuotes }: { data: SupplierDashboardData; openRFQs: number; activeOrders: number; awaitingQuotes: number }) {
  const profileFields = [data.profile.registration_number, data.profile.tax_id, data.profile.business_type, data.profile.contact_person, data.profile.email, data.profile.phone, data.profile.address];
  const completeProfile = profileFields.filter((value) => Boolean(String(value ?? '').trim())).length;
  const verifiedRequired = requiredDocumentTypes.filter(([type]) => isVerified(data.documents.find((document) => document.document_type === type))).length;
  const accountActive = data.profile.status.toUpperCase() === 'ACTIVE';
  const entries = [
    { icon: LuBuilding2, label: 'Supplier account', value: accountActive ? 'Active' : data.profile.status, ratio: accountActive ? 100 : 0, tone: accountActive ? 'success' : 'warning' },
    { icon: LuFileText, label: 'Company profile', value: `${completeProfile} / ${profileFields.length} complete`, ratio: completeProfile / profileFields.length * 100, tone: completeProfile === profileFields.length ? 'success' : 'warning' },
    { icon: LuFileCheck2, label: 'Required documents', value: `${verifiedRequired} / ${requiredDocumentTypes.length} verified`, ratio: verifiedRequired / requiredDocumentTypes.length * 100, tone: verifiedRequired === requiredDocumentTypes.length ? 'success' : 'warning' },
    { icon: LuSearch, label: 'Open requisitions', value: String(openRFQs), ratio: openRFQs ? 100 : 0, tone: openRFQs ? 'success' : 'neutral' },
    { icon: LuShoppingCart, label: 'Active purchase orders', value: String(activeOrders), ratio: activeOrders ? 100 : 0, tone: activeOrders ? 'success' : 'neutral' },
    { icon: LuClock3, label: 'Quotes under review', value: String(awaitingQuotes), ratio: awaitingQuotes ? 100 : 0, tone: awaitingQuotes ? 'warning' : 'success' },
  ];
  return <div className="supplier-summary-list">{entries.map(({ icon: Icon, label, value, ratio, tone }) => <article className={`supplier-summary-row ${tone}`} key={label}><div><span><Icon/>{label}</span><strong>{value}</strong></div><i><b style={{ width: `${ratio}%` }}/></i></article>)}</div>;
}

function SummaryState({ message }: { message: string }) {
  return <p className="supplier-dashboard-empty" role="status">{message}</p>;
}

export function SupplierDashboard({ navigate }: { navigate: Navigate }) {
  const [data, setData] = useState<SupplierDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [from, setFrom] = useState(startDate);
  const [to, setTo] = useState(todayInKampala);
  const [quoteFilter, setQuoteFilter] = useState('All statuses');
  const [rfqFilter, setRfqFilter] = useState('All types');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    supplierDashboardApi.load(controller.signal)
      .then((result) => { if (!controller.signal.aborted) setData(result); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Supplier dashboard data could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [revision]);

  const rfqs = data?.rfqs ?? [];
  const quotations = data?.quotations ?? [];
  const orders = data?.purchaseOrders ?? [];
  const awards = data?.awards ?? [];
  const openRFQs = rfqs.filter((rfq) => rfq.effective_status.toUpperCase() === 'PUBLISHED' && new Date(rfq.closing_at).getTime() > Date.now()).length;
  const activeOrders = orders.filter((order) => order.receiving_status.toUpperCase() !== 'RECEIVED').length;
  const awaitingQuotes = quotations.filter((quote) => ['SUBMITTED', 'UNDER_EVALUATION'].includes(quote.status.toUpperCase())).length;
  const isLoading = loading && !data;
  const statValue = (value: number) => error && !data ? '—' : isLoading ? '…' : value;

  const filteredQuotes = useMemo(() => quotations.filter((quote) => {
    const date = kampalaDate(quote.submitted_at);
    return Boolean(date) && (!from || date >= from) && (!to || date <= to) &&
      (quoteFilter === 'All statuses' || !quoteFilter || quote.status.toUpperCase() === quoteFilter);
  }), [quotations, from, to, quoteFilter]);

  const activity = useMemo(() => {
    const counts = new Map<string, number>();
    for (const quote of filteredQuotes) {
      const date = kampalaDate(quote.submitted_at);
      counts.set(date, (counts.get(date) ?? 0) + 1);
    }
    const points = [...counts].map(([date, value]) => ({ date, label: date, value }));
    return { total: filteredQuotes.length, changePercent: null, points, records: [] };
  }, [filteredQuotes]);

  const rfqTypeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const rfq of rfqs) if (rfqFilter === 'All types' || rfq.kind === rfqFilter) counts.set(rfq.kind, (counts.get(rfq.kind) ?? 0) + 1);
    return [...counts].map(([label, value]) => ({ label: label.replaceAll('_', ' '), value }));
  }, [rfqs, rfqFilter]);

  const quoteStateCounts = useMemo(() => {
    const states = ['SUBMITTED', 'UNDER_EVALUATION', 'AWARDED', 'NOT_SELECTED'];
    return states.map((status) => ({ label: quoteStatusLabel(status), value: quotations.filter((quote) => quote.status.toUpperCase() === status).length, tooltipLabel: `${quoteStatusLabel(status)} quotations` }));
  }, [quotations]);

  const resetFilters = () => { setFrom(startDate()); setTo(todayInKampala()); setQuoteFilter('All statuses'); setRfqFilter('All types'); };
  const dataError = error && !data ? error : '';
  const notice = loading ? <span role="status">Refreshing supplier data…</span> : error ? <span className="supplier-dashboard-retry"><span>{error}</span><button type="button" onClick={() => setRevision((value) => value + 1)}>Retry</button></span> : <span>Live data</span>;
  const documentRows = requiredDocumentTypes.map(([type, label]) => {
    const document = data?.documents.find((item) => item.document_type === type);
    return { label, status: documentStatus(document), tone: document ? documentStatus(document).toLowerCase().replaceAll(' ', '-') : 'missing' };
  });
  const supplierProfileFields = data ? [data.profile.contact_person, data.profile.email, data.profile.phone, data.profile.registration_number, data.profile.tax_id] : [];
  const profileCompleteCount = supplierProfileFields.filter((value) => Boolean(String(value ?? '').trim())).length;

  const orderStatusCounts = [
    { label: 'Completed', value: orders.filter((order) => ['RECEIVED', 'DELIVERED', 'COMPLETED'].includes(order.receiving_status.toUpperCase())).length, tone: 'complete' },
    { label: 'In Progress', value: orders.filter((order) => ['IN_PROGRESS', 'IN TRANSIT', 'IN_TRANSIT', 'PARTIALLY_RECEIVED', 'PARTIALLY DELIVERED'].includes(order.receiving_status.toUpperCase())).length, tone: 'progress' },
    { label: 'Pending Delivery', value: orders.filter((order) => !['RECEIVED', 'DELIVERED', 'COMPLETED', 'IN_PROGRESS', 'IN TRANSIT', 'IN_TRANSIT', 'PARTIALLY_RECEIVED', 'PARTIALLY DELIVERED'].includes(order.receiving_status.toUpperCase())).length, tone: 'pending' },
  ];
  const orderTotal = orders.length;
  const statusDegrees = orderStatusCounts.map(({ value }) => orderTotal ? value / orderTotal * 360 : 0);
  const orderRing = `conic-gradient(var(--supplier-chart-green) 0deg ${statusDegrees[0]}deg, var(--supplier-chart-yellow) ${statusDegrees[0]}deg ${statusDegrees[0] + statusDegrees[1]}deg, var(--supplier-chart-gray) ${statusDegrees[0] + statusDegrees[1]}deg 360deg)`;
  const recentEvents = [
    ...quotations.map((quote) => ({ key: `quote-${quote.id}`, icon: LuFileText, tone: 'purple', title: 'Quotation submitted', detail: `${quote.reference} · ${quote.solicitation_title}`, date: quote.submitted_at })),
    ...awards.filter((award) => award.finalized_at).map((award) => ({ key: `award-${award.id}`, icon: LuCheck, tone: 'green', title: 'Award update', detail: `${award.reference} · ${quoteStatusLabel(award.outcome || award.status)}`, date: award.finalized_at as string })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 3);
  const displayDate = (value: string) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 'Date unavailable' : new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Africa/Kampala' }).format(date);
  };

  return (
    <DashboardFrame
      title={`Good morning, ${data?.profile.name ?? (isLoading ? 'Supplier' : 'Supplier workspace')}`}
      eyebrow={<span className="supplier-eyebrow">Supplier workspace <i /></span>}
      description="Your supplier workspace with GreenHill Schools. Submit quotations, track orders and manage payments."
      className="supplier-dashboard supplier-dashboard-refined"
    >
      <details className="supplier-filter-disclosure">
        <summary><LuSearch aria-hidden="true" /> Filters <span>{notice}</span></summary>
        <DashboardFilters notice={notice} onReset={resetFilters} title="Dashboard filters">
          <label><span>From</span><div className="supplier-filter-field"><input type="date" aria-label="From date" value={from} onChange={(event) => setFrom(event.target.value)} /></div></label>
          <label><span>To</span><div className="supplier-filter-field"><input type="date" aria-label="To date" value={to} onChange={(event) => setTo(event.target.value)} /></div></label>
          <label><span>RFQ type</span><div className="supplier-filter-field"><select aria-label="RFQ type" value={rfqFilter} onChange={(event) => setRfqFilter(event.target.value)}><option>All types</option>{[...new Set(rfqs.map((rfq) => rfq.kind))].map((kind) => <option key={kind}>{kind}</option>)}</select></div></label>
          <label><span>Quote status</span><div className="supplier-filter-field"><select aria-label="Quotation status" value={quoteFilter} onChange={(event) => setQuoteFilter(event.target.value)}><option>All statuses</option>{[...new Set(quotations.map((quote) => quote.status))].map((status) => <option key={status} value={status}>{quoteStatusLabel(status)}</option>)}</select></div></label>
          <label><span>Supplier</span><div className="supplier-filter-field"><input aria-label="Supplier account" value={data?.profile.name ?? (isLoading ? 'Loading…' : 'Unavailable')} readOnly /></div></label>
        </DashboardFilters>
      </details>
      <DashboardStats presentation="reference" cards={[
        { label: 'Open Opportunities', value: statValue(openRFQs), icon: LuSearch },
        { label: 'Quotations Submitted', value: statValue(quotations.length), icon: LuFileText },
        { label: 'Active Orders', value: statValue(activeOrders), icon: LuPackage },
        { label: 'Awards', value: statValue(awards.filter((award) => award.outcome !== 'NOT_SELECTED').length), icon: LuAward },
      ]} />
      <div className="supplier-dashboard-grid supplier-dashboard-grid--charts">
        <ActivityChart activity={data ? activity : { total: 0, changePercent: null, points: [], records: [] }} from={from} to={to} title="Quotations Trend" metricLabel="Submitted quotes" valueLabel="Quote submissions" summaryUnavailable={!data} />
        <DashboardPanel title="Orders by Status" className="supplier-order-status-panel">
          {data ? <div className="supplier-order-status-content">
            <div className="supplier-order-donut" style={{ background: orderRing }} role="img" aria-label={`${orderTotal} purchase orders by receiving status`}><div><strong>{orderTotal}</strong><span>Orders</span></div></div>
            <div className="supplier-order-legend">{orderStatusCounts.map(({ label, value, tone }) => <div key={label}><span className={`supplier-order-dot ${tone}`} /><span>{label}</span><strong>{value} ({orderTotal ? Math.round(value / orderTotal * 100) : 0}%)</strong></div>)}</div>
          </div> : <SummaryState message={isLoading ? 'Loading purchase orders…' : dataError} />}
        </DashboardPanel>
      </div>
      <div className="supplier-dashboard-grid supplier-dashboard-grid--main">
        <DashboardPanel title="Opportunities worth exploring" action={<button className="supplier-dashboard-link" type="button" onClick={() => navigate('Opportunities / RFQs')}>View all <LuArrowUpRight aria-hidden="true" /></button>} className="supplier-opportunities-panel">
          {data ? rfqs.length ? <div className="supplier-dashboard-table-wrap"><table className="supplier-dashboard-table"><thead><tr><th>RFQ No.</th><th>Description</th><th>Deadline</th><th>Status</th><th><span className="sr-only">View opportunity</span></th></tr></thead><tbody>{rfqs.slice(0, 4).map((rfq) => {
            const isOpen = rfq.effective_status.toUpperCase() === 'PUBLISHED' && new Date(rfq.closing_at).getTime() > Date.now();
            const isClosingSoon = isOpen && new Date(rfq.closing_at).getTime() - Date.now() < 7 * 86_400_000;
            const status = !isOpen ? (rfq.effective_status.toUpperCase() === 'PUBLISHED' ? 'Closed' : quoteStatusLabel(rfq.effective_status)) : isClosingSoon ? 'Closing Soon' : 'Open';
            return <tr key={rfq.invitation_id}><td><span className="supplier-dashboard-reference">{rfq.reference}</span></td><td>{rfq.title}</td><td>{displayDate(rfq.closing_at)}</td><td><span className={`supplier-dashboard-status ${status === 'Open' ? 'open' : status === 'Closed' ? 'closed' : 'soon'}`}>{status}</span></td><td><button type="button" className="supplier-dashboard-row-link" aria-label={`View ${rfq.reference}`} onClick={() => navigate('Opportunities / RFQs')}><LuArrowUpRight aria-hidden="true" /></button></td></tr>;
          })}</tbody></table></div> : <SummaryState message="No opportunities are currently linked to this supplier account." /> : <SummaryState message={isLoading ? 'Loading opportunities…' : dataError} />}
        </DashboardPanel>
        <div className="supplier-dashboard-rail">
          <DashboardPanel title="Recent Updates" action={<LuBell aria-hidden="true" className="supplier-dashboard-heading-icon" />} className="supplier-updates-panel">
            {data ? recentEvents.length ? <div className="supplier-update-list">{recentEvents.map(({ key, icon: Icon, tone, title, detail, date }) => <article className="supplier-update-row" key={key}><span className={`supplier-update-icon ${tone}`}><Icon aria-hidden="true" /></span><div><strong>{title}</strong><span>{detail}</span></div><time>{displayDate(date)}</time></article>)}</div> : <SummaryState message="No quotation or award updates are available yet." /> : <SummaryState message={isLoading ? 'Loading recent updates…' : dataError} />}
          </DashboardPanel>
          <DashboardPanel title="Quick Actions" className="supplier-quick-actions-panel"><div className="supplier-quick-action-list">
            <button type="button" onClick={() => navigate('Opportunities / RFQs')}><LuFileText aria-hidden="true" /><span>Create<br />Quotation</span><LuArrowUpRight aria-hidden="true" /></button>
            <button type="button" onClick={() => navigate('Deliveries')}><LuTruck aria-hidden="true" /><span>Update<br />Delivery</span><LuArrowUpRight aria-hidden="true" /></button>
            <button type="button" onClick={() => navigate('Purchase Orders')}><LuPackage aria-hidden="true" /><span>Track<br />Orders</span><LuArrowUpRight aria-hidden="true" /></button>
          </div></DashboardPanel>
        </div>
      </div>
      <details className="supplier-dashboard-more"><summary><LuLayers aria-hidden="true" /> Supplier account and more analytics</summary>
        <div className="supplier-dashboard-grid supplier-dashboard-grid--details">
          <DashboardPanel title="RFQs by type">{data ? <AdminActivityCharts records={[]} points={[]} total={rfqs.length} variant="procurement-module" title="RFQs by type" metricLabel="RFQs" groupsOverride={rfqTypeCounts} /> : <SummaryState message={isLoading ? 'Loading RFQ data…' : dataError} />}</DashboardPanel>
          <DashboardPanel title="Quotation Status">{data ? <AdminActivityCharts records={[]} points={[]} total={quotations.length} variant="procurement-overview" title="Quotation Status" metricLabel="quotes" barsOverride={quoteStateCounts} /> : <SummaryState message={isLoading ? 'Loading quotation data…' : dataError} />}</DashboardPanel>
          <DashboardPanel title="Supplier Account"><div className="supplier-account-summary">{data ? <><strong>{data.profile.name}</strong><span>{data.profile.contact_person || 'Contact person not set'}</span><span>{data.profile.email}</span><span>Account status <b className={`supplier-account-status ${data.profile.status.toLowerCase()}`}>{data.profile.status}</b></span><small>{profileCompleteCount} of {supplierProfileFields.length} key profile details recorded</small></> : <SummaryState message={isLoading ? 'Loading supplier profile…' : dataError} />}</div></DashboardPanel>
          <DashboardPanel title="Purchase Order Summary">{data ? orders.length ? <div className="supplier-order-list">{orders.slice(0, 4).map((order) => { const received = order.receiving_status.toUpperCase() === 'RECEIVED'; return <article key={order.id}><div><strong>{order.reference}</strong><span>{order.lines?.length ? `${order.lines.length} order lines` : 'Purchase order'}</span></div><div><b>{formatMoney(Number(order.total), { currency: order.currency })}</b><small className={received ? 'delivered' : 'in-progress'}>{received ? 'Received' : order.receiving_status.replaceAll('_', ' ')}</small></div></article>; })}</div> : <SummaryState message="No purchase orders are linked to this supplier account." /> : <SummaryState message={isLoading ? 'Loading purchase orders…' : dataError} />}</DashboardPanel>
          <DashboardPanel title="Required Documents">{data ? <div className="supplier-document-checklist">{documentRows.map(({ label, status, tone }) => <div key={label}><span><LuFileCheck2 />{label}</span><b className={tone}>{status}</b></div>)}<small>{data.documents.length} document records on the supplier account</small></div> : <SummaryState message={isLoading ? 'Loading document status…' : dataError} />}</DashboardPanel>
          <DashboardPanel title="Supplier Summary" action={<button type="button" className="supplier-summary-refresh" aria-label="Refresh supplier summary" onClick={() => setRevision((value) => value + 1)}>Refresh</button>}>{data ? <SupplierSummary data={data} openRFQs={openRFQs} activeOrders={activeOrders} awaitingQuotes={awaitingQuotes} /> : <SummaryState message={isLoading ? 'Loading supplier summary…' : dataError} />}</DashboardPanel>
        </div>
      </details>
    </DashboardFrame>
  );

}
