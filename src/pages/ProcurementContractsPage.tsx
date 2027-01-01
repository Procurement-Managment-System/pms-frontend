import { useEffect, useMemo, useState } from 'react';
import { LuArrowRight, LuClipboardList, LuClock, LuFileCheck, LuTrendingUp } from 'react-icons/lu';
import { ApiError } from '../api/client.ts';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import {
  requisitionContractsApi,
  type RequisitionContractRecord,
} from '../api/procurement/requisitionContracts.ts';
import { DashboardPageLayout } from '../components/layout/DashboardPageLayout.tsx';
import { DataTable } from '../components/data/index.ts';
import { StatCard } from '../components/dashboard/index.ts';
import { ContractPreparationForm } from '../components/procurement/ContractPreparationForm.tsx';
import { Badge, Button, SearchInput, Tabs } from '../design-system/ui/index.ts';
import { formatDate, formatMoney } from '../lib/format/index.ts';
import { requestKindLabel } from '../types/requisition.ts';
import type { Navigate } from '../types';
import { requestCode } from '../utils/recordCodes.ts';
import { contractItems, needsContract, sumAmounts, withContractItems } from '../utils/contractLines.ts';
import { useRequestResult } from '../hooks/useRequestResult.ts';
import { ContractOfficerWorkspace } from './ContractOfficerWorkspace.tsx';

type QueueTab = 'ready' | 'contracts';

const errorText = (reason: unknown, fallback: string) =>
  reason instanceof ApiError && !reason.status ? fallback : reason instanceof Error ? reason.message : fallback;

/** Estimated value of the service lines, from awarded or estimated unit prices. */
const servicesValue = (record: RequisitionRecord) =>
  sumAmounts(contractItems(record).map((item) =>
    Number(record.purchase_order_award?.line_prices?.[item.id] ?? item.unit_price ?? item.estimated_unit_cost ?? 0) * item.quantity));
const loadApprovedRequisitions = (signal: AbortSignal) => requisitionsApi.listApproved(signal);


const contractTone = (status: string) =>
  status === 'APPROVED' ? 'success' : status === 'REJECTED' ? 'danger' : status === 'PENDING' ? 'warning' : 'info';

/**
 * The procurement officer's Contracts page: approved requests waiting for a contract, the
 * contracts prepared from requisitions, and (in create mode) the contract preparation screen.
 */
export function ProcurementContractsPage({ navigate, createMode = false }: { navigate: Navigate; createMode?: boolean }) {
  const [reloadVersion, setReloadVersion] = useState(0);
  const { data: records = [], loading, error } = useRequestResult(loadApprovedRequisitions, 'Approved requisitions could not be loaded.', true, reloadVersion);
  const [contracts, setContracts] = useState<RequisitionContractRecord[]>([]);
  const [contractsError, setContractsError] = useState('');
  const [tab, setTab] = useState<QueueTab>('ready');
  const [search, setSearch] = useState('');
  // An award's "Prepare contract" opens this page with ?request=<id>, straight into that request's form.
  const [selectedId, setSelectedId] = useState<number | null>(() => {
    const requested = Number(new URLSearchParams(window.location.search).get('request'));
    return createMode && requested > 0 ? requested : null;
  });
  const [chosen, setChosen] = useState<RequisitionRecord | null>(null);
  const [saved, setSaved] = useState<RequisitionContractRecord | null>(null);
  const [savedWarnings, setSavedWarnings] = useState<string[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    void requisitionContractsApi.list(controller.signal)
      .then(setContracts)
      .catch((reason: unknown) => { if (!controller.signal.aborted) setContractsError(errorText(reason, 'Contracts could not be loaded.')); });
    return () => controller.abort();
  }, [reloadVersion]);
  const retry = () => { setContractsError(''); setReloadVersion((version) => version + 1); };
  // A contract saved here or on another screen changes both lists, so load them again.
  useEffect(() => {
    const changed = (event: Event) => {
      const path = (event as CustomEvent<{ path?: string }>).detail?.path ?? '';
      if (!path || path.startsWith('/api/contracts/') || path.startsWith('/api/requisitions/')) retry();
    };
    window.addEventListener('greenhill:records-changed', changed);
    return () => window.removeEventListener('greenhill:records-changed', changed);
  }, []);

  const ready = useMemo(
    () => records.filter((record) => record.status === 'APPROVED' && needsContract(record) && Boolean(record.contract_award)).map(withContractItems),
    [records],
  );
  // After saving, the reload drops the request from the ready list; keep it so the confirmation stays.
  const selected = ready.find((record) => record.id === selectedId) ?? (saved && chosen?.id === selectedId ? chosen : null);
  const query = search.trim().toLowerCase();
  const filteredReady = ready.filter((record) => !query || [requestCode(record.id), record.title, record.proposed_supplier ?? '', record.procurement_method_display ?? '']
    .some((value) => value.toLowerCase().includes(query)));
  const filteredContracts = contracts.filter((contract) => !query || [contract.reference, contract.title, contract.supplier_name]
    .some((value) => (value ?? '').toLowerCase().includes(query)));
  const approvedValue = sumAmounts(contracts.filter((contract) => contract.status === 'APPROVED').map((contract) => contract.value));

  const [openContractId, setOpenContractId] = useState<number | null>(null);

  const choose = (record: RequisitionRecord) => {
    setSaved(null);
    setSelectedId(record.id);
    setChosen(record);
  };
  const finish = () => {
    setSelectedId(null);
    setSaved(null);
    const url = new URL(window.location.href);
    if (url.searchParams.has('request')) {
      url.searchParams.delete('request');
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
    }
  };

  const preparation = selected && (
    <section className="overflow-hidden rounded-xl border border-line bg-panel" aria-labelledby="prepare-contract-heading">
      <div className="border-b border-line p-4">
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Contract preparation</p>
        <h2 id="prepare-contract-heading" className="m-0 text-base font-semibold text-content">Prepare contract · {requestCode(selected.id)}</h2>
      </div>
      {saved ? (
        <div className="grid gap-3 p-4">
          <div className="rounded-lg border border-line bg-surface p-4" role="status">
            <strong className="text-content">{saved.reference} saved</strong>
            <p className="mb-0 mt-1 text-sm text-muted">{saved.supplier_name} · {formatMoney(saved.value, { currency: saved.currency })} · {saved.display_status || saved.status}. {saved.contract_officer_name ? `${saved.contract_officer_name} manages it from here: review, approval, milestones and closing.` : 'The contract officer reviews the draft and sends it for approval.'}</p>
          </div>
          {savedWarnings.map((warning) => <p key={warning} className="m-0 text-sm text-danger-text" role="alert">{warning}</p>)}
          <div><Button variant="outline" onClick={() => (createMode ? navigate('Contracts') : finish())}>Back to contracts</Button></div>
        </div>
      ) : (
        <ContractPreparationForm
          key={selected.id}
          record={selected}
          onCancel={finish}
          onSaved={(contract, warnings) => { setChosen(selected); setSaved(contract); setSavedWarnings(warnings); setContracts((current) => [contract, ...current]); }}
        />
      )}
    </section>
  );

  return (
    <DashboardPageLayout
      eyebrow={createMode ? 'Home / Contracts / Create Contract' : 'Home / Contracts'}
      title={createMode ? 'Create Contract' : 'Contracts'}
      description={createMode ? (selected ? `Prepare the service contract for ${requestCode(selected.id)}.` : 'Choose an approved requisition to prepare its service contract.') : 'Prepare service contracts from approved requisitions and follow their approval.'}
      controls={createMode
        ? <Button variant="outline" onClick={() => navigate('Contracts')}>Back to Contracts</Button>
        : <Button onClick={() => navigate('Create Contract')}>+ Create from requisition</Button>}
    >
      {createMode && !selected && (
        <section className="overflow-hidden rounded-xl border border-line bg-panel" aria-labelledby="select-services-heading">
          <div className="border-b border-line p-4">
            <h2 id="select-services-heading" className="m-0 text-base font-semibold text-content">Select approved requests</h2>
            <p className="mb-0 mt-1 text-sm text-muted">Choose an approved requisition with an approved sourcing decision.</p>
          </div>
          {loading ? <p className="m-0 p-6 text-sm text-muted" role="status">Loading approved requisitions…</p>
            : error ? <div className="flex flex-wrap items-center justify-between gap-3 p-6" role="alert"><p className="m-0 text-sm text-danger-text">{error}</p><Button size="sm" variant="outline" onClick={retry}>Retry</Button></div>
              : ready.length === 0 ? <p className="m-0 p-6 text-sm text-muted">No approved requests are ready for a contract.</p>
                : <div className="divide-y divide-line">{ready.map((record) => (
                  <button key={record.id} type="button" onClick={() => choose(record)} className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left hover:bg-surface">
                    <span>
                      <strong className="block text-sm text-content">{requestCode(record.id)} · {record.title}</strong>
                      <span className="mt-1 block text-xs text-muted">{record.proposed_supplier || 'Awarded supplier'} · {record.procurement_method_display || 'Approved sourcing method'} · {record.items.length} service {record.items.length === 1 ? 'line' : 'lines'}</span>
                    </span>
                    <span className="text-sm font-semibold text-accent">Prepare contract <LuArrowRight className="inline" size={14} aria-hidden="true" /></span>
                  </button>
                ))}</div>}
        </section>
      )}

      {!createMode && (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Contract summary">
            <StatCard icon={LuClipboardList} tone="violet" label="Awaiting contract" value={ready.length} detail="Approved requests, ready" />
            <StatCard icon={LuClock} tone="violet" label="In review" value={contracts.filter((contract) => ['DRAFT', 'PENDING', 'RETURNED'].includes(contract.status)).length} detail="Draft or awaiting approval" />
            <StatCard icon={LuFileCheck} tone="violet" label="Contracts" value={contracts.length} detail="Prepared from requisitions" />
            <StatCard icon={LuTrendingUp} tone="violet" label="Approved value" value={formatMoney(approvedValue)} detail="Approved contracts" />
          </section>

          <section className="overflow-hidden rounded-xl border border-line bg-panel" aria-labelledby="contract-queue-heading">
            <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 id="contract-queue-heading" className="m-0 text-base font-semibold text-content">Contract queue</h2>
                <p className="mb-0 mt-1 text-sm text-muted">Select an approved request awarded for a contract.</p>
              </div>
              <SearchInput aria-label="Search contract queue" value={search} onValueChange={setSearch} placeholder="Search by reference, supplier…" className="w-full sm:max-w-xs" />
            </div>
            <Tabs
              label="Contract queue views"
              value={tab}
              onValueChange={(value) => setTab(value as QueueTab)}
              items={[
                {
                  value: 'ready', label: 'Ready for contract', count: ready.length,
                  content: <DataTable
                    label="Requisitions ready for a contract" framed={false} minWidthClass="min-w-195"
                    loading={loading} error={error} onRetry={retry} rows={filteredReady} rowKey={(record) => record.id}
                    empty={ready.length === 0
                      ? { title: 'No requests are ready for a contract', description: 'A requisition must be approved and have an approved sourcing decision.' }
                      : { title: 'No matching requisitions', description: 'Try another reference, supplier or sourcing method.' }}
                    columns={[
                      { key: 'requisition', header: 'Requisition', cell: (record) => <><div className="font-semibold">{requestCode(record.id)}</div><div className="mt-1 max-w-56 truncate text-muted" title={record.title}>{record.title}{record.request_type === 'mixed' ? ` · ${record.items.length} service ${record.items.length === 1 ? 'line' : 'lines'}` : ''}</div></> },
                      { key: 'type', header: 'Type', cell: (record) => <Badge tone={record.request_type === 'mixed' ? 'brand' : 'warning'}>{requestKindLabel(record.request_type)}</Badge> },
                      { key: 'supplier', header: 'Supplier', cell: (record) => record.single_source_purchase?.supplier_name || record.proposed_supplier || <span className="text-muted">Awarded supplier</span> },
                      { key: 'method', header: 'Method', className: 'text-muted', cell: (record) => record.procurement_method_display || 'Approved sourcing method' },
                      { key: 'value', header: 'Value (UGX)', align: 'end', className: 'whitespace-nowrap font-semibold', cell: (record) => formatMoney(servicesValue(record)) },
                      { key: 'status', header: 'Status', cell: () => <Badge tone="info">Awaiting contract</Badge> },
                      { key: 'action', header: 'Action', cell: (record) => <Button size="sm" iconEnd={<LuArrowRight aria-hidden="true" />} onClick={() => choose(record)}>Prepare</Button> },
                    ]}
                  />,
                },
                {
                  value: 'contracts', label: 'Contracts', count: contracts.length,
                  content: <DataTable
                    label="Contracts prepared from requisitions" framed={false} minWidthClass="min-w-195"
                    error={contractsError} onRetry={retry} rows={filteredContracts} rowKey={(contract) => contract.id}
                    empty={{ title: 'No contracts yet', description: 'Contracts you prepare from approved requisitions appear here.' }}
                    columns={[
                      { key: 'reference', header: 'Contract', className: 'font-semibold', cell: (contract) => contract.reference },
                      { key: 'supplier', header: 'Supplier', cell: (contract) => contract.supplier_name },
                      { key: 'requisition', header: 'Requisition', cell: (contract) => contract.requisition ? <>{requestCode(contract.requisition)}<div className="text-muted">{contract.title}</div></> : contract.title },
                      { key: 'value', header: 'Value', align: 'end', className: 'whitespace-nowrap', cell: (contract) => formatMoney(contract.value, { currency: contract.currency }) },
                      { key: 'end', header: 'End date', cell: (contract) => formatDate(contract.end_date) },
                      { key: 'officer', header: 'Contract officer', cell: (contract) => contract.contract_officer_name || <span className="text-muted">Not chosen</span> },
                      { key: 'status', header: 'Status', cell: (contract) => <Badge tone={contractTone(contract.status)}>{contract.display_status || contract.status}</Badge> },
                      { key: 'open', header: 'Action', cell: (contract) => <Button size="sm" variant="outline" aria-label={`Open ${contract.reference}`} onClick={() => setOpenContractId(contract.id)}>Open</Button> },
                    ]}
                  />,
                },
              ]}
            />
          </section>
        </>
      )}

      {preparation}
      {openContractId !== null && (
        <ContractOfficerWorkspace
          key={openContractId}
          page="Contract Register"
          navigate={navigate}
          contractId={openContractId}
          onClose={() => { setOpenContractId(null); retry(); }}
        />
      )}
    </DashboardPageLayout>
  );
}
