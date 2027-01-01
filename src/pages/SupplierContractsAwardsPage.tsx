import { useEffect, useMemo, useState } from 'react';
import { LuAward, LuFileCheck2, LuFileText, LuFilter, LuLayers, LuClock3 } from 'react-icons/lu';
import { DataTable } from '../components/data/index.ts';
import { StatusBadge } from '../components/status/StatusBadge.tsx';
import { Badge, Button, SearchInput, Textarea } from '../design-system/ui/index.ts';
import { formatDate, formatAmount } from '../lib/format/index.ts';
import { supplierAwardStatus } from '../lib/status/index.ts';
import { download } from '../api/client.ts';
import { supplierPortalApi, type SupplierAward, type SupplierContract } from '../api/supplierPortal.ts';

type Row = {
  key: string; id: number; ref: string; type: 'Award' | 'Contract'; title: string; value: number | null;
  issued: string; end: string; status: string;
};
const dateLabel = (value?: string | null) => formatDate(value, { missing: 'Not provided' });
const errorText = (reason: unknown, fallback: string) => (reason instanceof Error ? reason.message : fallback);

/** What the supplier still has to do comes first: an approved contract it has not acknowledged. */
const contractStatus = (contract: SupplierContract) =>
  contract.status === 'APPROVED' && !contract.supplier_acknowledged_at ? 'Awaiting acknowledgement' : contract.display_status;

function Dialog({ label, onClose, children }: { label: string; onClose: () => void; children: React.ReactNode }) {
  return <div className="supplier-quote-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="supplier-quote-dialog supplier-quote-detail" role="dialog" aria-modal="true" aria-label={label}>
      <button type="button" className="supplier-quote-dialog-close" aria-label="Close details" onClick={onClose}>×</button>
      {children}
    </section>
  </div>;
}

function AwardDetail({ award, contract, onClose }: { award: SupplierAward; contract?: SupplierContract; onClose: () => void }) {
  return <Dialog label={`Award ${award.reference}`} onClose={onClose}>
    <header className="supplier-quote-detail-heading"><h2>{award.reference}</h2><p>Award details</p></header>
    <div className="supplier-quote-detail-grid"><section><h3>Record</h3><dl><div><dt>Award reference</dt><dd>{award.reference}</dd></div><div><dt>Outcome</dt><dd>{award.outcome === 'NOT_SELECTED' ? 'Not selected' : award.status}</dd></div><div><dt>Awarded date</dt><dd>{dateLabel(award.awarded_at)}</dd></div><div><dt>Finalized date</dt><dd>{dateLabel(award.finalized_at)}</dd></div><div><dt>Associated RFQ / solicitation ID</dt><dd>{award.solicitation}</dd></div><div><dt>Associated requisition ID</dt><dd>{award.requisition}</dd></div></dl></section><section><h3>Related records</h3><dl><div><dt>Winning quotation</dt><dd>{award.winning_quote_reference ?? 'Not disclosed for this outcome'}</dd></div><div><dt>Purchase order</dt><dd>{award.purchase_order?.reference ?? 'Not provided'}</dd></div><div><dt>Contract</dt><dd>{contract?.reference ?? 'Not provided'}</dd></div><div><dt>Contract value</dt><dd>{contract ? `UGX ${formatAmount(Number(contract.value))}` : 'Not recorded'}</dd></div><div><dt>Contract end date</dt><dd>{contract ? dateLabel(contract.end_date) : 'Not recorded'}</dd></div></dl></section></div>
    {award.justification && <p>{award.justification}</p>}
  </Dialog>;
}

function ContractDetail({ contract, onClose, onAcknowledged }: { contract: SupplierContract; onClose: () => void; onAcknowledged: (contract: SupplierContract) => void }) {
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const canAcknowledge = contract.status === 'APPROVED' && !contract.supplier_acknowledged_at;
  async function acknowledge() {
    setSaving(true);
    setError('');
    try { onAcknowledged(await supplierPortalApi.acknowledgeContract(contract.id, note.trim())); }
    catch (reason) { setError(errorText(reason, 'The contract could not be acknowledged.')); }
    finally { setSaving(false); }
  }
  async function save(documentId: number, title: string) {
    setError('');
    try { await download(supplierPortalApi.contractDocumentPath(contract.id, documentId), title); }
    catch (reason) { setError(errorText(reason, 'The document could not be downloaded.')); }
  }
  return <Dialog label={`Contract ${contract.reference}`} onClose={onClose}>
    <header className="supplier-quote-detail-heading"><h2>{contract.reference}</h2><p>{contract.title}</p></header>
    <div className="supplier-quote-detail-grid">
      <section><h3>Contract</h3><dl>
        <div><dt>Status</dt><dd><StatusBadge status={supplierAwardStatus(contractStatus(contract))} className="role-status-pill" /></dd></div>
        <div><dt>Value</dt><dd>UGX {formatAmount(Number(contract.value))}</dd></div>
        <div><dt>Period</dt><dd>{dateLabel(contract.start_date)} – {dateLabel(contract.end_date)}</dd></div>
        <div><dt>Award</dt><dd>{contract.award_reference ?? 'Not provided'}</dd></div>
      </dl></section>
      <section><h3>Scope</h3><dl>
        <div><dt>Description</dt><dd>{contract.description || 'Not provided'}</dd></div>
        <div><dt>Terms and acceptance criteria</dt><dd>{contract.obligations || 'Not provided'}</dd></div>
      </dl></section>
    </div>
    <section aria-label="Milestones">
      <h3>Milestones</h3>
      {contract.milestones.length === 0 ? <p>No milestones are recorded.</p> : <ul className="grid gap-2 p-0">
        {contract.milestones.map((milestone) => <li key={milestone.id} className="list-none rounded-lg border border-line p-3">
          <strong>{milestone.title}</strong>
          <span className="block text-sm text-muted">Due {dateLabel(milestone.due_date)}{milestone.amount ? ` · UGX ${formatAmount(Number(milestone.amount))}` : ''} · {milestone.completed_at ? `Completed ${dateLabel(milestone.completed_at)}` : 'Not yet complete'}</span>
          {milestone.obligation && <span className="block text-sm">{milestone.obligation}</span>}
        </li>)}
      </ul>}
      <p className="text-sm text-muted">Invoice each milestone once GreenHill confirms it complete.</p>
    </section>
    <section aria-label="Contract documents">
      <h3>Documents</h3>
      {contract.documents.length === 0 ? <p>No documents are attached.</p> : <ul className="grid gap-2 p-0">
        {contract.documents.map((document) => <li key={document.id} className="flex list-none items-center justify-between gap-3">
          <span>{document.title} <small className="text-muted">· {dateLabel(document.uploaded_at)}</small></span>
          <Button size="sm" variant="outline" onClick={() => void save(document.id, document.title)}>Download</Button>
        </li>)}
      </ul>}
    </section>
    <section aria-label="Acknowledgement">
      <h3>Acknowledgement</h3>
      {contract.supplier_acknowledged_at
        ? <p role="status">You acknowledged this contract on {dateLabel(contract.supplier_acknowledged_at)}.{contract.supplier_acknowledgement_note ? ` Your note: ${contract.supplier_acknowledgement_note}` : ''}</p>
        : canAcknowledge
          ? <div className="grid gap-2">
            <p className="m-0">Confirm that you have read the contract and accept its terms, period and milestones.</p>
            <label className="grid gap-1 text-sm">Note to GreenHill (optional)<Textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={2000} rows={2} /></label>
            <div><Button loading={saving} disabled={saving} onClick={() => void acknowledge()}>Acknowledge contract</Button></div>
          </div>
          : <p>This contract is {contract.display_status.toLowerCase()}, so it can no longer be acknowledged.</p>}
      {error && <p role="alert" className="api-error-banner">{error}</p>}
    </section>
  </Dialog>;
}

export function SupplierContractsAwardsPage() {
  const [awards, setAwards] = useState<SupplierAward[]>([]);
  const [contracts, setContracts] = useState<SupplierContract[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'All Records' | 'Awards' | 'Contracts'>('All Records');
  const [search, setSearch] = useState('');
  const [selectedAward, setSelectedAward] = useState<SupplierAward | null>(null);
  const [selectedContract, setSelectedContract] = useState<SupplierContract | null>(null);
  const [detailError, setDetailError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([supplierPortalApi.awards(controller.signal), supplierPortalApi.contracts(controller.signal)])
      .then(([awardRecords, contractRecords]) => { setAwards(awardRecords); setContracts(contractRecords); setError(''); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setError(errorText(reason, 'Unable to load awards and contracts.')); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  const rows: Row[] = useMemo(() => [
    ...contracts.map((record): Row => ({
      key: `contract-${record.id}`, id: record.id, ref: record.reference, type: 'Contract', title: record.title,
      value: Number(record.value), issued: dateLabel(record.start_date), end: dateLabel(record.end_date), status: contractStatus(record),
    })),
    ...awards.map((record): Row => ({
      key: `award-${record.id}`, id: record.id, ref: record.reference, type: 'Award',
      title: record.solicitation ? `Solicitation ${record.solicitation}` : 'Award outcome', value: null,
      issued: dateLabel(record.finalized_at ?? record.awarded_at), end: 'Not provided',
      status: record.outcome === 'NOT_SELECTED' ? 'Not Awarded' : record.status === 'FINALIZED' ? 'Awarded' : record.status,
    })),
  ], [awards, contracts]);
  const visible = rows.filter((item) => (tab === 'All Records' || item.type === tab.slice(0, -1))
    && `${item.ref} ${item.title} ${item.status}`.toLowerCase().includes(search.toLowerCase()));
  const awardedCount = rows.filter((item) => item.status === 'Awarded').length;
  const toAcknowledge = contracts.filter((item) => item.status === 'APPROVED' && !item.supplier_acknowledged_at).length;
  const expiringSoon = contracts.filter((item) => item.display_status === 'Expiring soon').length;
  async function open(row: Row) {
    setDetailError('');
    try {
      if (row.type === 'Contract') setSelectedContract(await supplierPortalApi.contract(row.id));
      else setSelectedAward(await supplierPortalApi.award(row.id));
    } catch (reason) { setDetailError(errorText(reason, 'Unable to load the details.')); }
  }
  const count = (name: typeof tab) => (name === 'Contracts' ? contracts.length : name === 'Awards' ? awards.length : rows.length);
  return <section className="supplier-po-page supplier-contracts-page" aria-label="Supplier contracts and awards">
    <header className="supplier-contracts-heading"><div><h1>Contracts &amp; Awards</h1><p>Your awards and approved contracts with GreenHill.</p></div></header>
    {error && <p role="alert" className="api-error-banner">{error}</p>}{detailError && <p role="alert" className="api-error-banner">{detailError}</p>}
    <div className="supplier-contracts-stats">
      <article className="total"><LuFileText/><span>Total Records</span><strong>{rows.length}</strong><small>Awards &amp; Contracts</small></article>
      <article className="awards"><LuAward/><span>Awards</span><strong>{awards.length}</strong><small>{awardedCount} awarded · {awards.length - awardedCount} other outcomes</small></article>
      <article className="contracts"><LuFileCheck2/><span>Contracts</span><strong>{contracts.length}</strong><small>{toAcknowledge ? `${toAcknowledge} awaiting your acknowledgement` : 'All acknowledged'}</small></article>
      <article className="soon"><LuClock3/><span>Expiring Soon</span><strong>{expiringSoon}</strong><small>Within their notice period</small></article>
    </div>
    <div className="supplier-contracts-toolbar"><SearchInput value={search} onValueChange={setSearch} placeholder="Search by title, reference or RFQ…" /><button type="button" className="supplier-contracts-filter" onClick={() => setSearch('')}><LuFilter/>Reset</button></div>
    <div className="supplier-contracts-tabs">{(['All Records', 'Awards', 'Contracts'] as const).map((name) => <button type="button" className={tab === name ? 'active' : ''} onClick={() => setTab(name)} key={name}>{name === 'All Records' ? <LuLayers/> : name === 'Awards' ? <LuAward/> : <LuFileCheck2/>}{name} ({count(name)})</button>)}</div>
    <DataTable label="Awards and contracts" rows={visible} rowKey={(item) => item.key} empty={{ title: loading ? 'Loading awards and contracts…' : error ? 'Awards and contracts could not be loaded.' : tab === 'Contracts' && !contracts.length ? 'No approved contracts yet.' : 'No records match your search.' }} columns={[
      { key: 'ref', header: 'Ref No.', className: 'font-semibold', cell: (item) => item.ref },
      { key: 'type', header: 'Type', cell: (item) => <Badge tone={item.type === 'Contract' ? 'success' : 'brand'}>{item.type}</Badge> },
      { key: 'title', header: 'Title / Description', cell: (item) => <span className="block max-w-56 truncate" title={item.title}>{item.title}</span> },
      { key: 'value', header: 'Value (UGX)', align: 'end', cell: (item) => item.value == null ? 'Not provided' : formatAmount(item.value) },
      { key: 'issued', header: 'Date Issued', className: 'whitespace-nowrap', cell: (item) => item.issued },
      { key: 'end', header: 'End Date', className: 'whitespace-nowrap', cell: (item) => item.end },
      { key: 'status', header: 'Status', cell: (item) => <StatusBadge status={supplierAwardStatus(item.status)} className="role-status-pill" /> },
      { key: 'action', header: 'Action', cell: (item) => <Button size="sm" variant="outline" aria-label={`View ${item.ref}`} onClick={() => void open(item)}>View</Button> },
    ]}/>
    {selectedAward && <AwardDetail award={selectedAward} contract={contracts.find((item) => item.award === selectedAward.id)} onClose={() => setSelectedAward(null)}/>}
    {selectedContract && <ContractDetail
      contract={selectedContract}
      onClose={() => setSelectedContract(null)}
      onAcknowledged={(updated) => { setSelectedContract(updated); setContracts((current) => current.map((item) => (item.id === updated.id ? updated : item))); }}
    />}
  </section>;
}
