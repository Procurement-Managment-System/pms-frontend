import { useEffect, useMemo, useState } from 'react';
import { LuAward, LuFileCheck2, LuFileText, LuFilter, LuHistory, LuLayers, LuClock3 } from 'react-icons/lu';
import { DataTable } from '../components/data/index.ts';
import { StatusBadge } from '../components/status/StatusBadge.tsx';
import { Badge, Button, SearchInput } from '../design-system/ui/index.ts';
import { formatAmount } from '../lib/format/index.ts';
import { supplierAwardStatus } from '../lib/status/index.ts';
import { supplierPortalApi, type SupplierAward } from '../api/supplierPortal.ts';

type AwardRow = { id: number; ref: string; type: 'Award' | 'Contract'; title: string; value: number | null; issued: string; end: string; status: string; record: SupplierAward };
const dateLabel = (value?: string | null) => value ? new Date(value).toLocaleDateString() : 'Not provided';

function AwardDetail({ award, onClose }: { award: SupplierAward; onClose: () => void }) {
  return <div className="supplier-quote-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="supplier-quote-dialog supplier-quote-detail" role="dialog" aria-modal="true" aria-label={`Award ${award.reference}`}>
    <button type="button" className="supplier-quote-dialog-close" aria-label="Close award details" onClick={onClose}>×</button>
    <header className="supplier-quote-detail-heading"><h2>{award.reference}</h2><p>Award details</p></header>
    <div className="supplier-quote-detail-grid"><section><h3>Record</h3><dl><div><dt>Award reference</dt><dd>{award.reference}</dd></div><div><dt>Outcome</dt><dd>{award.outcome === 'NOT_SELECTED' ? 'Not selected' : award.status}</dd></div><div><dt>Awarded date</dt><dd>{dateLabel(award.awarded_at)}</dd></div><div><dt>Finalized date</dt><dd>{dateLabel(award.finalized_at)}</dd></div><div><dt>Associated RFQ / solicitation ID</dt><dd>{award.solicitation}</dd></div><div><dt>Associated requisition ID</dt><dd>{award.requisition}</dd></div></dl></section><section><h3>Related records</h3><dl><div><dt>Winning quotation</dt><dd>{award.winning_quote_reference ?? 'Not disclosed for this outcome'}</dd></div><div><dt>Purchase order</dt><dd>{award.purchase_order?.reference ?? 'Not provided'}</dd></div><div><dt>Contract value</dt><dd>Not provided by award API</dd></div><div><dt>Contract end date</dt><dd>Not provided by award API</dd></div></dl></section></div>
    {award.justification && <p>{award.justification}</p>}
  </section></div>;
}

export function SupplierContractsAwardsPage() {
  const [awards, setAwards] = useState<SupplierAward[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('All Records');
  const [search, setSearch] = useState('');
  const [selectedAward, setSelectedAward] = useState<SupplierAward | null>(null);
  const [detailError, setDetailError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    supplierPortalApi.awards(controller.signal).then((records) => { setAwards(records); setError(''); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Unable to load awards.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  const rows: AwardRow[] = awards.map((record) => ({ id: record.id, ref: record.reference, type: 'Award', title: record.solicitation ? `Solicitation ${record.solicitation}` : 'Award outcome', value: null, issued: dateLabel(record.finalized_at ?? record.awarded_at), end: 'Not provided', status: record.outcome === 'NOT_SELECTED' ? 'Not Awarded' : record.status === 'FINALIZED' ? 'Awarded' : record.status, record }));
  const visible = useMemo(() => rows.filter((item) => (tab === 'All Records' || item.type === tab.slice(0, -1)) && `${item.ref} ${item.title} ${item.status}`.toLowerCase().includes(search.toLowerCase())), [rows, tab, search]);
  const awardedCount = rows.filter((item) => item.status === 'Awarded').length;
  const contractTabs = tab === 'Contracts';
  async function openAward(row: AwardRow) {
    setDetailError('');
    try { setSelectedAward(await supplierPortalApi.award(row.id)); }
    catch (reason) { setDetailError(reason instanceof Error ? reason.message : 'Unable to load award details.'); }
  }
  return <section className="supplier-po-page supplier-contracts-page" aria-label="Supplier contracts and awards">
    <header className="supplier-contracts-heading"><div><h1>Contracts &amp; Awards</h1><p>Track awards visible to your supplier account and contract information when available.</p></div><button type="button" disabled title="Award history is available from the supplier awards list"><LuHistory/>View Award History</button></header>
    {error && <p role="alert" className="api-error-banner">{error}</p>}{detailError && <p role="alert" className="api-error-banner">{detailError}</p>}
    <div className="supplier-contracts-stats"><article className="total"><LuFileText/><strong>{rows.length}</strong><span>Total Records</span><small>Awards &amp; Contracts</small></article><article className="awards"><LuAward/><strong>{rows.length}</strong><span>Awards</span><small>{awardedCount} awarded · {rows.length - awardedCount} other outcomes</small></article><article className="contracts"><LuFileCheck2/><strong>—</strong><span>Contracts</span><small>Supplier contract API unavailable</small></article><article className="soon"><LuClock3/><strong>—</strong><span>Expiring Soon</span><small>End dates are not available</small></article></div>
    <div className="supplier-contracts-toolbar"><SearchInput value={search} onValueChange={setSearch} placeholder="Search by title, reference or RFQ…" /><button type="button" className="supplier-contracts-filter" onClick={() => setSearch('')}><LuFilter/>Reset</button></div>
    <div className="supplier-contracts-tabs">{(['All Records','Awards','Contracts'] as const).map((name)=><button type="button" className={tab===name?'active':''} onClick={()=>setTab(name)} key={name}>{name==='All Records'?<LuLayers/>:name==='Awards'?<LuAward/>:<LuFileCheck2/>}{name} ({name === 'Contracts' ? '—' : rows.length})</button>)}</div>
    {contractTabs && <p role="status" className="supplier-opportunity-count">The backend does not expose a supplier contract list or detail endpoint.</p>}
    <DataTable label="Awards and contracts" rows={contractTabs ? [] : visible} rowKey={(item) => item.ref} empty={{ title: loading ? 'Loading supplier awards…' : error ? 'Awards could not be loaded.' : contractTabs ? 'No supplier contract records are available.' : 'No records match your search.' }} columns={[
      { key: 'ref', header: 'Ref No.', className: 'font-semibold', cell: (item) => item.ref },
      { key: 'type', header: 'Type', cell: (item) => <Badge tone="brand">{item.type}</Badge> },
      { key: 'title', header: 'Title / Description', cell: (item) => <span className="block max-w-56 truncate" title={item.title}>{item.title}</span> },
      { key: 'value', header: 'Value (UGX)', align: 'end', cell: (item) => item.value == null ? 'Not provided' : formatAmount(item.value) },
      { key: 'issued', header: 'Date Issued', className: 'whitespace-nowrap', cell: (item) => item.issued },
      { key: 'end', header: 'End Date', className: 'whitespace-nowrap', cell: (item) => item.end },
      { key: 'status', header: 'Status', cell: (item) => <StatusBadge status={supplierAwardStatus(item.status)} className="role-status-pill" /> },
      { key: 'action', header: 'Action', cell: (item) => <Button size="sm" variant="outline" onClick={() => void openAward(item)}>View</Button> },
    ]}/>
    {selectedAward && <AwardDetail award={selectedAward} onClose={() => setSelectedAward(null)}/>}
  </section>;
}
