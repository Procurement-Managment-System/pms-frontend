import { useEffect, useMemo, useState } from 'react';
import { LuAward, LuBuilding2, LuClock3, LuFileCheck2, LuFileText, LuSearch, LuShoppingCart } from 'react-icons/lu';
import { supplierDashboardApi, type SupplierDashboardData, type SupplierDashboardDocument } from '../api/supplierDashboard.ts';
import { DashboardLayout } from '../components/admin-dashboard/DashboardLayout.tsx';
import { DashboardFilters } from '../components/admin-dashboard/DashboardFilters.tsx';
import { DashboardStats } from '../components/admin-dashboard/DashboardStats.tsx';
import { ActivityChart } from '../components/admin-dashboard/ActivityChart.tsx';
import { AdminActivityCharts } from '../components/admin-dashboard/AdminActivityCharts.tsx';
import { DashboardPanel } from '../components/dashboard/index.ts';
import { formatMoney } from '../lib/format/index.ts';

const requiredDocumentTypes = [
  ['REGISTRATION_CERTIFICATE', 'Registration certificate'],
  ['TAX_CLEARANCE', 'Tax clearance'],
  ['TRADING_LICENSE', 'Trading license'],
  ['BANK_LETTER', 'Bank letter'],
] as const;

function localISODate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function startDate() {
  const date = new Date();
  date.setDate(date.getDate() - 29);
  return localISODate(date);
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

export function SupplierDashboard() {
  const [data, setData] = useState<SupplierDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [from, setFrom] = useState(startDate);
  const [to, setTo] = useState(() => localISODate(new Date()));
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
    const timestamp = new Date(quote.submitted_at).getTime();
    const lowerBound = from ? new Date(`${from}T00:00:00`).getTime() : -Infinity;
    const upperBound = to ? new Date(`${to}T23:59:59`).getTime() : Infinity;
    return (!quoteFilter || quoteFilter === 'All statuses' || quote.status.toUpperCase() === quoteFilter) && timestamp >= lowerBound && timestamp <= upperBound;
  }), [quotations, from, to, quoteFilter]);

  const activity = useMemo(() => {
    const counts = new Map<string, number>();
    for (const quote of filteredQuotes) {
      const date = localISODate(new Date(quote.submitted_at));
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

  const resetFilters = () => { setFrom(startDate()); setTo(localISODate(new Date())); setQuoteFilter('All statuses'); setRfqFilter('All types'); };
  const dataError = error && !data ? error : '';
  const notice = loading ? <span role="status">Refreshing supplier data…</span> : error ? <span className="supplier-dashboard-retry"><span>{error}</span><button type="button" onClick={() => setRevision((value) => value + 1)}>Retry</button></span> : <span>Live data</span>;
  const documentRows = requiredDocumentTypes.map(([type, label]) => {
    const document = data?.documents.find((item) => item.document_type === type);
    return { label, status: documentStatus(document), tone: document ? documentStatus(document).toLowerCase().replaceAll(' ', '-') : 'missing' };
  });
  const supplierProfileFields = data ? [data.profile.contact_person, data.profile.email, data.profile.phone, data.profile.registration_number, data.profile.tax_id] : [];
  const profileCompleteCount = supplierProfileFields.filter((value) => Boolean(String(value ?? '').trim())).length;

  return <DashboardLayout title="Supplier dashboard" className="supplier-dashboard" panels={{
    filters: <DashboardFilters notice={notice} onReset={resetFilters}>
      <label><span>From</span><div className="supplier-filter-field"><input type="date" aria-label="From date" value={from} onChange={(event) => setFrom(event.target.value)}/></div></label>
      <label><span>To</span><div className="supplier-filter-field"><input type="date" aria-label="To date" value={to} onChange={(event) => setTo(event.target.value)}/></div></label>
      <label><span>RFQ type</span><div className="supplier-filter-field"><select aria-label="RFQ type" value={rfqFilter} onChange={(event) => setRfqFilter(event.target.value)}><option>All types</option>{[...new Set(rfqs.map((rfq) => rfq.kind))].map((kind) => <option key={kind}>{kind}</option>)}</select></div></label>
      <label><span>Quote status</span><div className="supplier-filter-field"><select aria-label="Quotation status" value={quoteFilter} onChange={(event) => setQuoteFilter(event.target.value)}><option>All statuses</option>{[...new Set(quotations.map((quote) => quote.status))].map((status) => <option key={status} value={status}>{quoteStatusLabel(status)}</option>)}</select></div></label>
      <label><span>Supplier</span><div className="supplier-filter-field"><input aria-label="Supplier account" value={data?.profile.name ?? (isLoading ? 'Loading…' : 'Unavailable')} readOnly/></div></label>
    </DashboardFilters>,
    statistics: <DashboardStats cards={[
      { label: 'Total Quotes', value: statValue(quotations.length), icon: LuFileText, note: 'Your submitted quotations' },
      { label: 'Open RFQs', value: statValue(openRFQs), icon: LuSearch, note: 'Available for your supplier account' },
      { label: 'Active Purchase Orders', value: statValue(activeOrders), icon: LuShoppingCart, note: 'Not yet fully received' },
      { label: 'Awards', value: statValue(awards.filter((award) => award.outcome !== 'NOT_SELECTED').length), icon: LuAward, note: 'Finalized awards for your supplier account' },
    ]}/>,
    activity: <ActivityChart activity={data ? activity : { total: 0, changePercent: null, points: [], records: [] }} from={from} to={to} title="Quote Submissions" metricLabel="Submitted quotes" valueLabel="Quote submissions" summaryUnavailable={!data}/>,
    modules: data ? <AdminActivityCharts records={[]} points={[]} total={rfqs.length} variant="procurement-module" title="RFQs by type" metricLabel="RFQs" groupsOverride={rfqTypeCounts}/> : <DashboardPanel title="RFQs by type"><SummaryState message={isLoading ? 'Loading RFQ data…' : dataError}/></DashboardPanel>,
    overview: data ? <AdminActivityCharts records={[]} points={[]} total={quotations.length} variant="procurement-overview" title="Quotation Status" metricLabel="quotes" barsOverride={quoteStateCounts}/> : <DashboardPanel title="Quotation Status"><SummaryState message={isLoading ? 'Loading quotation data…' : dataError}/></DashboardPanel>,
    users: <DashboardPanel title="Supplier Account"><div className="supplier-account-summary">{data ? <><strong>{data.profile.name}</strong><span>{data.profile.contact_person || 'Contact person not set'}</span><span>{data.profile.email}</span><span>Account status <b className={`supplier-account-status ${data.profile.status.toLowerCase()}`}>{data.profile.status}</b></span><small>{profileCompleteCount} of {supplierProfileFields.length} key profile details recorded</small></> : <SummaryState message={isLoading ? 'Loading supplier profile…' : dataError}/>}</div></DashboardPanel>,
    recent: <DashboardPanel title="Purchase Order Summary">{data ? orders.length ? <div className="supplier-order-list">{orders.slice(0, 4).map((order) => { const received = order.receiving_status.toUpperCase() === 'RECEIVED'; return <article key={order.id}><div><strong>{order.reference}</strong><span>{order.lines?.length ? `${order.lines.length} order lines` : 'Purchase order'}</span></div><div><b>{formatMoney(Number(order.total), { currency: order.currency })}</b><small className={received ? 'delivered' : 'in-progress'}>{received ? 'Received' : order.receiving_status.replaceAll('_', ' ')}</small></div></article>; })}</div> : <SummaryState message="No purchase orders are linked to this supplier account."/> : <SummaryState message={isLoading ? 'Loading purchase orders…' : dataError}/>}</DashboardPanel>,
    accounts: <DashboardPanel title="Required Documents">{data ? <div className="supplier-document-checklist">{documentRows.map(({ label, status, tone }) => <div key={label}><span><LuFileCheck2/>{label}</span><b className={tone}>{status}</b></div>)}<small>{data.documents.length} document records on the supplier account</small></div> : <SummaryState message={isLoading ? 'Loading document status…' : dataError}/>}</DashboardPanel>,
    configuration: <DashboardPanel title="Supplier Summary" action={<button type="button" className="supplier-summary-refresh" aria-label="Refresh supplier summary" onClick={() => setRevision((value) => value + 1)}>Refresh</button>}>{data ? <SupplierSummary data={data} openRFQs={openRFQs} activeOrders={activeOrders} awaitingQuotes={awaitingQuotes}/> : <SummaryState message={isLoading ? 'Loading supplier summary…' : dataError}/>}</DashboardPanel>,
  }}/>
}
