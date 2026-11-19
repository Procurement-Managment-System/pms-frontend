import { useEffect, useMemo, useState } from 'react';
import { CompetitiveSourcingWorkspace, SourcingDocumentRegister } from './procurement/CompetitiveSourcingWorkspace.tsx';
import type { SolicitationRecord } from '../api/procurement/solicitations.ts';
import { LuArrowLeft, LuSearch } from 'react-icons/lu';
import { requisitionsApi, type RequisitionRecord } from '../api/requisitions/requisitions.ts';
import { requestCode } from '../utils/recordCodes.ts';
import { DataTable } from '../components/data/index.ts';
import { Badge, Button } from '../design-system/ui/index.ts';

export type SourcingDraftRoute = 'RFQ' | 'RFP' | 'Tender' | 'Single-source';

const routeTabs: { label: string; route?: SourcingDraftRoute }[] = [
  { label: 'All' },
  { label: 'RFQ', route: 'RFQ' },
  { label: 'RFP', route: 'RFP' },
  { label: 'Tenders', route: 'Tender' },
  { label: 'Single-source', route: 'Single-source' },
];

function draftRoute(record: RequisitionRecord): SourcingDraftRoute {
  const method = `${record.procurement_method ?? ''} ${record.procurement_method_display ?? ''} ${record.procurement_rule_name ?? ''}`;
  if (/single|direct/i.test(method)) return 'Single-source';
  if (/rfp|proposal/i.test(method)) return 'RFP';
  if (/rfq|quotation/i.test(method)) return 'RFQ';
  return 'Tender';
}

function missingDetails(record: RequisitionRecord) {
  const missing: string[] = [];
  if (!record.proposed_supplier?.trim()) missing.push('supplier');
  if (record.estimated_procurement_amount == null || record.estimated_procurement_amount === '') missing.push('price');
  if (!record.single_source_reason_category?.trim()) missing.push('justification reason');
  if ((record.single_source_justification?.trim().length ?? 0) < 50) missing.push('justification');
  if (!record.single_source_evidence_url) missing.push('supporting document');
  return missing;
}

function savedLabel(value: string, now: number) {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not recorded';
  const today = new Date(now);
  const isToday = date.toDateString() === today.toDateString();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (isToday) {
    return `Today, ${new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(date)}`;
  }
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(date);
}

function olderThanThreeDays(value: string, now: number) {
  const timestamp = new Date(value).getTime();
  return Number.isFinite(timestamp) && now - timestamp >= 3 * 24 * 60 * 60 * 1000;
}

export default function SourcingDraftsPage({
  onBack,
  onCreate,
  onContinue,
  initialRoute = null,
}: {
  onBack: () => void;
  onCreate: () => void;
  onContinue: (draftId: number) => void;
  initialRoute?: SourcingDraftRoute | null;
}) {
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [openDocument, setOpenDocument] = useState<SolicitationRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [routeFilter, setRouteFilter] = useState<SourcingDraftRoute | null>(initialRoute);
  const [search, setSearch] = useState('');
  const [now] = useState(() => Date.now());

  useEffect(() => {
    const controller = new AbortController();
    void requisitionsApi.listAll(controller.signal)
      .then((items) => {
        setRecords(items.filter((record) => record.sourcing_status === 'DRAFT'));
        setError('');
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : 'Sourcing drafts could not be loaded.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const drafts = useMemo(() => records.map((record) => ({
    record,
    route: draftRoute(record),
    missing: missingDetails(record),
  })), [records]);
  const readyCount = drafts.filter(({ missing }) => missing.length === 0).length;
  const staleCount = drafts.filter(({ record }) => olderThanThreeDays(record.updated_at, now)).length;
  const visibleDrafts = drafts.filter(({ record, route }) => {
    const matchesRoute = !routeFilter || route === routeFilter;
    const term = search.trim().toLocaleLowerCase();
    const matchesSearch = !term || `${record.title} ${requestCode(record.id)} ${route}`.toLocaleLowerCase().includes(term);
    return matchesRoute && matchesSearch;
  });

  if (openDocument) return <CompetitiveSourcingWorkspace existing={openDocument} onBack={() => setOpenDocument(null)} />;
  return (
    <section className="mx-auto max-w-6xl space-y-4">
      <header>
        <p className="mb-1 text-[10px] font-semibold text-muted">Sourcing / My drafts</p>
        <h1 className="m-0 text-xl font-bold text-content">My drafts</h1>
        <p className="mb-0 mt-1 max-w-2xl text-xs text-muted">
          Sourcing work you started but have not sent for approval. Continue where you left off.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={onBack} className="inline-flex items-center gap-2 rounded-lg border border-line bg-panel px-4 py-2.5 text-xs font-semibold text-content hover:bg-surface">
            <LuArrowLeft size={14} aria-hidden="true" />
            Back to Sourcing Overview
          </button>
          <button type="button" onClick={onCreate} className="rounded-lg bg-brand-500 px-4 py-2.5 text-xs font-bold text-white hover:bg-[#5d3de0]">
            + Create Sourcing
          </button>
        </div>
      </header>
      {routeFilter !== 'Single-source' && <SourcingDocumentRegister onOpen={setOpenDocument} draftsOnly />}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Draft summary">
        {[
          { value: drafts.length, label: 'Drafts in progress' },
          { value: readyCount, label: 'Ready to publish' },
          { value: drafts.length - readyCount, label: 'Need something added' },
          { value: staleCount, label: 'Untouched for 3+ days' },
        ].map((metric) => (
          <article key={metric.label} className="rounded-xl border border-line bg-panel px-4 py-3">
            <p className="m-0 text-xl font-bold text-content">{loading ? '…' : metric.value}</p>
            <p className="mb-0 mt-1 text-[11px] text-muted">{metric.label}</p>
          </article>
        ))}
      </section>

      <section className="overflow-hidden rounded-xl border border-line bg-panel">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-5 overflow-x-auto" role="tablist" aria-label="Filter drafts by route">
            {routeTabs.map((tab) => {
              const active = routeFilter === (tab.route ?? null);
              const count = tab.route ? drafts.filter((draft) => draft.route === tab.route).length : drafts.length;
              return (
                <button
                  key={tab.label}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setRouteFilter(tab.route ?? null)}
                  className={`shrink-0 border-b-2 px-1 py-2 text-xs font-semibold ${active ? 'border-brand-500 text-brand-500' : 'border-transparent text-muted hover:text-content'}`}
                >
                  {tab.label} ({count})
                </button>
              );
            })}
          </div>
          <label className="relative block w-full sm:max-w-[280px]">
            <span className="sr-only">Search drafts by title or requisition</span>
            <LuSearch size={14} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by title or requisition"
              className="h-9 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-xs text-content"
            />
          </label>
        </div>

        <DataTable
          label="Sourcing drafts"
          framed={false}
          minWidthClass="min-w-180"
          loading={loading}
          error={error}
          rows={visibleDrafts}
          rowKey={({ record }) => record.id}
          empty={{ title: search || routeFilter ? 'No drafts match these filters.' : 'No sourcing drafts yet. Use Create Sourcing to get started.' }}
          columns={[
            { key: 'draft', header: 'Draft', cell: ({ record }) => <><strong className="block">{record.title || 'Untitled sourcing draft'}</strong><span className="mt-1 block text-[10px] text-muted">{requestCode(record.id)}</span></> },
            { key: 'route', header: 'Route', cell: ({ route }) => route },
            { key: 'missing', header: 'What is missing', cell: ({ missing }) => <Badge tone={missing.length ? 'warning' : 'success'}>{missing.length ? `Needs ${missing.join(', ')}` : 'Ready to publish'}</Badge> },
            { key: 'saved', header: 'Last saved', className: 'text-muted', cell: ({ record }) => savedLabel(record.updated_at, now) },
            { key: 'action', header: 'Action', cell: ({ record }) => <Button size="sm" onClick={() => onContinue(record.id)}>Continue</Button> },
          ]}
        />
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        <aside className="rounded-xl border border-line bg-panel p-4">
          <h2 className="m-0 text-sm font-bold text-content">What happens to the requisitions</h2>
          <p className="mb-0 mt-2 text-xs leading-5 text-muted">
            Requisitions in a draft stay held for that sourcing work. Nothing on the requisition itself changes.
          </p>
        </aside>
        <aside className="rounded-xl border border-line bg-panel p-4">
          <h2 className="m-0 text-sm font-bold text-content">Continue a draft</h2>
          <p className="mb-0 mt-2 text-xs leading-5 text-muted">
            Continue opens the saved sourcing details so you can complete them before sending for approval.
          </p>
        </aside>
      </div>
    </section>
  );
}
