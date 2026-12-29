import { useEffect, useMemo, useState } from 'react';
import { LuArrowUpRight, LuAward, LuBell, LuBuilding2, LuCheck, LuClock3, LuFileCheck2, LuFileText, LuLayers, LuMegaphone, LuPackage, LuRefreshCw, LuSearch, LuShoppingCart, LuTruck, LuZap } from 'react-icons/lu';
import { supplierDashboardApi, type SupplierDashboardData, type SupplierDashboardDocument } from '../api/supplierDashboard.ts';
import { DashboardStats } from '../components/admin-dashboard/DashboardStats.tsx';
import { ActivityChart } from '../components/admin-dashboard/ActivityChart.tsx';
import { AdminActivityCharts } from '../components/admin-dashboard/AdminActivityCharts.tsx';
import { DashboardPanel } from '../components/dashboard/index.ts';
import { useCurrentSessionUser } from '../access/CurrentSessionContext.ts';
import { useCurrentTime } from '../hooks/useCurrentTime.ts';
import { formatGreeting, formatMoney, kampalaDate } from '../lib/format/index.ts';
import { DashboardFrame } from '../design-system/layout/index.ts';
import type { Navigate } from '../types';
import { REQUIRED_SUPPLIER_DOCUMENTS } from '../components/supplier/supplierDocumentTypes.ts';
import { rememberSupplierRfq } from '../services/supplierRfqSelection.ts';
import './supplierDashboard.css';

const requiredDocumentTypes = REQUIRED_SUPPLIER_DOCUMENTS.map(({ value, label }) => [value, label] as const);
const emptyRfqs: SupplierDashboardData['rfqs'] = [];
const emptyQuotations: SupplierDashboardData['quotations'] = [];

function documentStatus(document?: SupplierDashboardDocument) {
  const status = (document?.effective_status || document?.status || '').toUpperCase();
  if (!document) return 'Missing';
  if (status === 'VERIFIED') return 'Verified';
  if (status === 'EXPIRED') return 'Expired';
  if (status === 'REJECTED') return 'Needs replacement';
  return 'Under review';
}

function isVerified(document?: SupplierDashboardDocument) {
  return (document?.effective_status || document?.status || '').toUpperCase() === 'VERIFIED';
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
  return <div className="supplier-summary-list">{entries.map(({ icon: Icon, label, value, ratio, tone }) => <article className={`supplier-summary-row ${tone}`} key={label}><div><span><Icon />{label}</span><strong>{value}</strong></div><i><b style={{ width: `${ratio}%` }} /></i></article>)}</div>;
}

function SummaryState({ message }: { message: string }) {
  return <p className="supplier-dashboard-empty" role="status">{message}</p>;
}

export function SupplierDashboard({ navigate }: { navigate: Navigate }) {

  const now = useCurrentTime();
  const sessionUser = useCurrentSessionUser();
  const [data, setData] = useState<SupplierDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [periodDays, setPeriodDays] = useState(30);
  const from = kampalaDate(now - (periodDays - 1) * 86_400_000);
  const to = kampalaDate(now);
  const quoteFilter = 'All statuses';

  useEffect(() => {
    const controller = new AbortController();
    supplierDashboardApi.load(controller.signal)
      .then((result) => { if (!controller.signal.aborted) setData(result); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Supplier dashboard data could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [revision]);

  const rfqs = data?.rfqs ?? emptyRfqs;
  const quotations = data?.quotations ?? emptyQuotations;
  const orders = data?.purchaseOrders ?? [];
  const awards = data?.awards ?? [];
  const openRFQs = rfqs.filter((rfq) => rfq.effective_status.toUpperCase() === 'PUBLISHED' && new Date(rfq.closing_at).getTime() > now).length;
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
    for (const rfq of rfqs) counts.set(rfq.kind, (counts.get(rfq.kind) ?? 0) + 1);
    return [...counts].map(([label, value]) => ({ label: label.replaceAll('_', ' '), value }));
  }, [rfqs]);

  const quoteStateCounts = useMemo(() => {
    const states = ['SUBMITTED', 'UNDER_EVALUATION', 'AWARDED', 'NOT_SELECTED'];
    return states.map((status) => ({ label: quoteStatusLabel(status), value: quotations.filter((quote) => quote.status.toUpperCase() === status).length, tooltipLabel: `${quoteStatusLabel(status)} quotations` }));
  }, [quotations]);

  const dataError = error && !data ? error : '';
  const refreshDashboard = () => {
    setLoading(true);
    setError('');
    setRevision((value) => value + 1);
  };
  const documentRows = requiredDocumentTypes.map(([type, label]) => {
    const document = data?.documents.find((item) => item.document_type === type);
    return { label, status: documentStatus(document), tone: document ? documentStatus(document).toLowerCase().replaceAll(' ', '-') : 'missing' };
  });
  const supplierProfileFields = data ? [data.profile.contact_person, data.profile.email, data.profile.phone, data.profile.registration_number, data.profile.tax_id] : [];
  const profileCompleteCount = supplierProfileFields.filter((value) => Boolean(String(value ?? '').trim())).length;
  // Suppliers who are not approved yet see what they still need to do instead of empty RFQ and order panels.
  const accountStatus = data?.profile.status.toUpperCase() ?? '';
  const awaitingApproval = Boolean(data) && accountStatus !== 'ACTIVE';
  const documentsNeeded = documentRows.filter(({ status }) => ['Missing', 'Expired', 'Needs replacement'].includes(status)).length;
  const registrationMessage = accountStatus === 'PENDING'
    ? documentsNeeded
      ? `${documentsNeeded} of ${documentRows.length} required documents still needed. Procurement checks them before approving your account. You can respond to requests once you're approved.`
      : 'All required documents are uploaded. Procurement will review them and approve your account. You can respond to requests once you\'re approved.'
    : accountStatus === 'REJECTED'
      ? 'Your supplier registration was not approved. Contact procurement support for the reason and what to do next.'
      : `Your supplier account is ${accountStatus.toLowerCase()}. Contact procurement support to restore access.`;

  const orderStatusCounts = [
    { label: 'Completed', value: orders.filter((order) => ['RECEIVED', 'DELIVERED', 'COMPLETED'].includes(order.receiving_status.toUpperCase())).length, tone: 'complete' },
    { label: 'In progress', value: orders.filter((order) => ['IN_PROGRESS', 'IN TRANSIT', 'IN_TRANSIT', 'PARTIALLY_RECEIVED', 'PARTIALLY DELIVERED'].includes(order.receiving_status.toUpperCase())).length, tone: 'progress' },
    { label: 'Pending delivery', value: orders.filter((order) => !['RECEIVED', 'DELIVERED', 'COMPLETED', 'IN_PROGRESS', 'IN TRANSIT', 'IN_TRANSIT', 'PARTIALLY_RECEIVED', 'PARTIALLY DELIVERED'].includes(order.receiving_status.toUpperCase())).length, tone: 'pending' },
  ];
  const orderTotal = orders.length;
  const statusDegrees = orderStatusCounts.map(({ value }) => orderTotal ? value / orderTotal * 360 : 0);
  const orderRing = `conic-gradient(var(--supplier-chart-green) 0deg ${statusDegrees[0]}deg, var(--supplier-chart-yellow) ${statusDegrees[0]}deg ${statusDegrees[0] + statusDegrees[1]}deg, var(--supplier-chart-blue) ${statusDegrees[0] + statusDegrees[1]}deg 360deg)`;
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
      title={formatGreeting(now, sessionUser?.name.trim() || data?.profile.contact_person)}
      // eyebrow={<span className="supplier-eyebrow"> <i /></span>}
      description={undefined}
      actions={<div className="supplier-dashboard-header-actions">{error && <span role="alert">{error}</span>}<button type="button" onClick={refreshDashboard} disabled={loading}><LuRefreshCw className={loading ? 'is-spinning' : ''} aria-hidden="true" />Refresh</button></div>}
      className="supplier-dashboard supplier-dashboard-refined"
    >
      {awaitingApproval && <DashboardPanel title={accountStatus === 'PENDING' ? 'Finish your registration' : 'Supplier account not active'} className="supplier-registration-panel">
        <div className="supplier-registration-body">
          <p>{registrationMessage}</p>
          {accountStatus === 'PENDING' && <>
            <div className="supplier-document-checklist">{documentRows.map(({ label, status, tone }) => <div key={label}><span><LuFileCheck2 aria-hidden="true" />{label}</span><b className={tone}>{status}</b></div>)}</div>
            <button type="button" className="supplier-registration-action" onClick={() => navigate('Supporting Documents')}><LuFileCheck2 aria-hidden="true" />Upload documents</button>
          </>}
        </div>
      </DashboardPanel>}
      <DashboardStats presentation="reference" cards={[
        { label: 'Open opportunities', value: statValue(openRFQs), icon: LuSearch },
        { label: 'Quotations submitted', value: statValue(quotations.length), icon: LuFileText },
        { label: 'Active orders', value: statValue(activeOrders), icon: LuPackage },
        { label: 'Awards', value: statValue(awards.filter((award) => award.outcome !== 'NOT_SELECTED').length), icon: LuAward },
      ]} />
      <div className="supplier-dashboard-grid supplier-dashboard-grid--main">
        <DashboardPanel title="Opportunities" titleIcon={<LuMegaphone aria-hidden="true" />} action={<button className="supplier-dashboard-link" type="button" onClick={() => navigate('Opportunities / RFQs')}>View all <LuArrowUpRight aria-hidden="true" /></button>} className="supplier-opportunities-panel">
          {data ? rfqs.length ? <div className="supplier-dashboard-table-wrap"><table className="supplier-dashboard-table"><thead><tr><th>RFQ No.</th><th>Description</th><th>Deadline</th><th>Status</th><th><span className="sr-only">View opportunity</span></th></tr></thead><tbody>{rfqs.slice(0, 4).map((rfq) => {
            const isOpen = rfq.effective_status.toUpperCase() === 'PUBLISHED' && new Date(rfq.closing_at).getTime() > now;
            const isClosingSoon = isOpen && new Date(rfq.closing_at).getTime() - now < 7 * 86_400_000;
            const status = !isOpen ? (rfq.effective_status.toUpperCase() === 'PUBLISHED' ? 'Closed' : quoteStatusLabel(rfq.effective_status)) : isClosingSoon ? 'Closing soon' : 'Open';
            return <tr key={rfq.invitation_id}><td><span className="supplier-dashboard-reference">{rfq.reference}</span></td><td>{rfq.title}</td><td>{displayDate(rfq.closing_at)}</td><td><span className={`supplier-dashboard-status ${status === 'Open' ? 'open' : status === 'Closed' ? 'closed' : 'soon'}`}>{status}</span></td><td><button type="button" className="supplier-dashboard-row-link" aria-label={`View ${rfq.reference}`} onClick={() => { rememberSupplierRfq(sessionUser?.id, rfq.invitation_id); navigate('Supplier Requisition Details'); }}><LuArrowUpRight aria-hidden="true" /></button></td></tr>;
          })}</tbody></table></div> : <SummaryState message="No opportunities are currently linked to this supplier account." /> : <SummaryState message={isLoading ? 'Loading opportunities…' : dataError} />}
        </DashboardPanel>
        <div className="supplier-dashboard-rail">
          <DashboardPanel title="Recent updates" titleIcon={<LuBell aria-hidden="true" />} className="supplier-updates-panel">
            {data ? recentEvents.length ? <div className="supplier-update-list">{recentEvents.map(({ key, icon: Icon, tone, title, detail, date }) => <article className="supplier-update-row" key={key}><span className={`supplier-update-icon ${tone}`}><Icon aria-hidden="true" /></span><div><strong>{title}</strong><span>{detail}</span></div><time>{displayDate(date)}</time></article>)}</div> : <SummaryState message="No quotation or award updates are available yet." /> : <SummaryState message={isLoading ? 'Loading recent updates…' : dataError} />}
          </DashboardPanel>
          <DashboardPanel title="Quick actions" titleIcon={<LuZap aria-hidden="true" />} className="supplier-quick-actions-panel"><div className="supplier-quick-action-list">
            <button type="button" onClick={() => navigate('Opportunities / RFQs')}><LuFileText aria-hidden="true" /><span>Create<br />quotation</span><LuArrowUpRight aria-hidden="true" /></button>
            <button type="button" onClick={() => navigate('Deliveries')}><LuTruck aria-hidden="true" /><span>Update<br />delivery</span><LuArrowUpRight aria-hidden="true" /></button>
            <button type="button" onClick={() => navigate('Purchase Orders')}><LuPackage aria-hidden="true" /><span>Track<br />orders</span><LuArrowUpRight aria-hidden="true" /></button>
          </div></DashboardPanel>
        </div>
      </div>
      <div className="supplier-dashboard-grid supplier-dashboard-grid--charts">
        <ActivityChart activity={data ? activity : { total: 0, changePercent: null, points: [], records: [] }} from={from} to={to} days={periodDays} onPeriodChange={setPeriodDays} periodLabel={`${displayDate(from)} – ${displayDate(to)}`} title="Quotations trend" metricLabel="Submitted quotes" valueLabel="Quote submissions" summaryUnavailable={!data} referenceStyle />
        <DashboardPanel title="Orders by status" titleIcon={<LuPackage aria-hidden="true" />} className="supplier-order-status-panel">
          {data ? <div className="supplier-order-status-content">
            {orderTotal > 0 ? <div className="supplier-order-donut" style={{ background: orderRing }} role="img" aria-label={`${orderTotal} purchase orders by receiving status`}><div><strong>{orderTotal}</strong><span>Orders</span></div></div> : <SummaryState message="No purchase orders yet." /> }
            <div className="supplier-order-legend">{orderStatusCounts.map(({ label, value, tone }) => <div key={label}><span className={`supplier-order-dot ${tone}`} /><span>{label}</span><strong>{value} ({orderTotal ? Math.round(value / orderTotal * 100) : 0}%)</strong></div>)}</div>
          </div> : <SummaryState message={isLoading ? 'Loading purchase orders…' : dataError} />}
        </DashboardPanel>
      </div>
      <details className="supplier-dashboard-more">
        <summary><LuLayers aria-hidden="true" />Supplier account and more analytics</summary>
        <div className="supplier-dashboard-grid supplier-dashboard-grid--details">
          <DashboardPanel title="RFQs by type">{data ? <AdminActivityCharts records={[]} points={[]} total={rfqs.length} variant="procurement-module" title="RFQs by type" metricLabel="RFQs" groupsOverride={rfqTypeCounts} /> : <SummaryState message={isLoading ? 'Loading RFQ data…' : dataError} />}</DashboardPanel>
          <DashboardPanel title="Quotation status">{data ? <AdminActivityCharts records={[]} points={[]} total={quotations.length} variant="procurement-overview" title="Quotation status" metricLabel="quotes" barsOverride={quoteStateCounts} /> : <SummaryState message={isLoading ? 'Loading quotation data…' : dataError} />}</DashboardPanel>
          <DashboardPanel title="Supplier account"><div className="supplier-account-summary">{data ? <><strong>{data.profile.name}</strong><span>{data.profile.contact_person || 'Contact person not set'}</span><span>{data.profile.email}</span><span>Account status <b className={`supplier-account-status ${data.profile.status.toLowerCase()}`}>{data.profile.status}</b></span><small>{profileCompleteCount} of {supplierProfileFields.length} key profile details recorded</small></> : <SummaryState message={isLoading ? 'Loading supplier profile…' : dataError} />}</div></DashboardPanel>
          <DashboardPanel title="Purchase order summary">{data ? orders.length ? <div className="supplier-order-list">{orders.slice(0, 4).map((order) => { const received = order.receiving_status.toUpperCase() === 'RECEIVED'; return <article key={order.id}><div><strong>{order.reference}</strong><span>{order.lines?.length ? `${order.lines.length} order lines` : 'Purchase order'}</span></div><div><b>{formatMoney(Number(order.total), { currency: order.currency })}</b><small className={received ? 'delivered' : 'in-progress'}>{received ? 'Received' : order.receiving_status.replaceAll('_', ' ')}</small></div></article>; })}</div> : <SummaryState message="No purchase orders are linked to this supplier account." /> : <SummaryState message={isLoading ? 'Loading purchase orders…' : dataError} />}</DashboardPanel>
          <DashboardPanel title="Required documents">{data ? <div className="supplier-document-checklist">{documentRows.map(({ label, status, tone }) => <div key={label}><span><LuFileCheck2 />{label}</span><b className={tone}>{status}</b></div>)}<small>{data.documents.length} document records on the supplier account</small></div> : <SummaryState message={isLoading ? 'Loading document status…' : dataError} />}</DashboardPanel>
          <DashboardPanel title="Supplier summary" action={<button type="button" className="supplier-summary-refresh" aria-label="Refresh supplier summary" onClick={refreshDashboard}>Refresh</button>}>{data ? <SupplierSummary data={data} openRFQs={openRFQs} activeOrders={activeOrders} awaitingQuotes={awaitingQuotes} /> : <SummaryState message={isLoading ? 'Loading supplier summary…' : dataError} />}</DashboardPanel>
        </div>
      </details>
    </DashboardFrame>
  );

}
