import { emitToast } from '../../hooks/useToast.ts';
import { useCurrentTime } from '../../hooks/useCurrentTime.ts';
import { Input } from '../../design-system/ui/index.ts';
import { RfqSupplierInvitees } from '../../components/procurement/RfqSupplierInvitees.tsx';
import { useEffect, useMemo, useState } from 'react';
import { LuDownload, LuFileText, LuRefreshCw, LuSend } from 'react-icons/lu';
import { DashboardPageLayout } from '../../components/layout/DashboardPageLayout.tsx';
import {
  solicitationsApi,
  type SolicitationRecord,
  type SolicitationPayload,
  type SourcingKind,
  type SourcingLot,
} from '../../api/procurement/solicitations.ts';
import { requisitionsApi, type RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import { suppliersApi, type ProcurementSupplier } from '../../api/suppliers.ts';
import { requestCode } from '../../utils/recordCodes.ts';
import '../../styles/procurement/competitiveSourcing.css';
import { formatMoney } from '../../lib/format/index.ts';
import { SearchInput, SearchableSelect } from '../../design-system/ui/index.ts';
import { RfqClarificationsPanel } from '../../components/procurement/RfqClarificationsPanel.tsx';
import type { QuotationFile } from '../../api/procurement/quotationFiles.ts';
import { sourcingLabels } from './sourcingLabels.ts';
const errorText = (reason: unknown) =>
  reason instanceof Error ? reason.message : 'The sourcing document could not be saved.';
const changed = () =>
  window.dispatchEvent(
    new CustomEvent('greenhill:records-changed', {
      detail: { path: '/api/requisitions/solicitations/' },
    }),
  );
function confirmInvitationDelivery(documents: SolicitationRecord[]) {
  if (!documents.length || !documents.every((doc) =>
    doc.status === 'PUBLISHED' && doc.invitations?.length &&
    doc.invitations.every((invite) => invite.delivery_status === 'SENT')
  )) return false;
  const label = documents.length === 1 ? documents[0].reference || 'Supplier request' : 'Supplier requests';
  emitToast(`${label} sent successfully.`);
  return true;
}

function sourcingMethod(document: SolicitationRecord): SourcingKind {
  if (!document.prepared_quotation || !document.invitation_mode) return document.kind;
  switch (document.invitation_mode) {
    case 'DIRECT': return 'DIRECT';
    case 'OPEN': return 'OPEN_TENDER';
    case 'INVITED': return 'RESTRICTED_TENDER';
  }
}

/** Suppliers are only stored when a document is published, so remember a saved draft's picks here. */
const supplierDraftKey = (id: number) => `greenhill:sourcing-suppliers:${id}`;
const rememberedSuppliers = (id?: number): number[] => {
  if (!id) return [];
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(supplierDraftKey(id)) || '[]');
    return Array.isArray(value) ? value.filter((entry): entry is number => Number.isInteger(entry)) : [];
  } catch {
    return [];
  }
};
const rememberSuppliers = (ids: number[], supplierIds: number[]) => {
  for (const id of ids) {
    if (supplierIds.length) sessionStorage.setItem(supplierDraftKey(id), JSON.stringify(supplierIds));
    else sessionStorage.removeItem(supplierDraftKey(id));
  }
};
const eatIso = (value: string) => new Date(`${value}:00+03:00`).toISOString();
const eatInput = (value?: string | null) => {
  if (!value) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Kampala',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(value));
  const part = (name: string) => parts.find((p) => p.type === name)?.value;
  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`;
};

export function SourcingDocumentLots({ lots }: { lots: SourcingLot[] }) {
  return (
    <div className="sourcing-lots">
      {lots.map((lot) => (
        <article key={lot.requisition_id}>
          <h3>
            Lot {lot.number}: {lot.title}
          </h3>
          <p>
            {lot.reference} · {lot.department}
          </p>
          <div className="sourcing-table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Item / specification</th>
                  <th>Quantity</th>
                  <th>Unit</th>
                </tr>
              </thead>
              <tbody>
                {lot.items.map((item, index) => (
                  <tr key={index}>
                    <td>
                      <strong>{item.name}</strong>
                      {item.details && <small>{item.details}</small>}
                    </td>
                    <td>{item.quantity}</td>
                    <td>{item.unit || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {lot.specifications && <p className="sourcing-preserve">{lot.specifications}</p>}
          {lot.attachments.length > 0 && (
            <p>Shared files: {lot.attachments.map((a) => a.name).join(', ')}</p>
          )}
        </article>
      ))}
    </div>
  );
}

export function SourcingDocumentRegister({
  onOpen,
  filter,
  draftsOnly = false,
}: {
  onOpen: (document: SolicitationRecord) => void;
  filter?: 'competitive' | 'tender';
  draftsOnly?: boolean;
}) {
  const now = useCurrentTime();
  const [records, setRecords] = useState<SolicitationRecord[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState<number>();
  const [search, setSearch] = useState('');
  const [responses, setResponses] = useState<Awaited<ReturnType<typeof solicitationsApi.quotes>>>(
    [],
  );
  const [responseDocument, setResponseDocument] = useState<SolicitationRecord>();
  const [questionsDocument, setQuestionsDocument] = useState<SolicitationRecord>();
  useEffect(() => {
    const controller = new AbortController();
    void solicitationsApi
      .list(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setRecords(items);
      })
      .catch((reason) => {
        if (!controller.signal.aborted) setError(errorText(reason));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [revision]);
  const visible = records.filter(
    (r) =>
      (!draftsOnly || r.status === 'DRAFT') &&
      (!filter || ((filter === 'tender') === sourcingMethod(r).includes('TENDER'))) &&
      `${r.reference} ${r.title} ${r.requisition_title}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  async function act(item: SolicitationRecord, discard = false) {
    setBusy(item.id);
    setError('');
    try {
      if (discard) await solicitationsApi.discard(item.id);
      else {
        await solicitationsApi.retry(item.id);
        confirmInvitationDelivery([await solicitationsApi.get(item.id)]);
      }
      setRevision((v) => v + 1);
      changed();
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(undefined);
    }
  }
  async function closeEarly(item: SolicitationRecord) {
    if (!window.confirm(`Close ${item.reference || 'this RFQ'} now? Every invited supplier has responded. Bids can then be opened and evaluated.`)) return;
    setBusy(item.id);
    setError('');
    try {
      await solicitationsApi.closeEarly(item.id);
      setRevision((v) => v + 1);
      changed();
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(undefined);
    }
  }
  async function showResponses(item: SolicitationRecord) {
    setBusy(item.id);
    setError('');
    try {
      const result = await solicitationsApi.quotes(item.id);
      setResponses(result);
      setResponseDocument(item);
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(undefined);
    }
  }
  return (
    <>
    <section
      className="sourcing-document-register sourcing-workspace"
      aria-label="Saved sourcing documents"
    >
      <header>
        <div>
          <h2>Sourcing documents</h2>
          <p>Saved drafts, published documents and supplier invitation delivery.</p>
        </div>
        <button type="button" disabled={loading} onClick={() => setRevision((v) => v + 1)}>
          <LuRefreshCw /> Refresh
        </button>
      </header>
      <div className="min-w-0"><SearchInput value={search} onValueChange={setSearch} placeholder="Search reference or title" aria-label="Search sourcing documents" /></div>
      {error && (
        <p role="alert" className="sourcing-error">
          {error}
        </p>
      )}
      {loading && <p role="status">Loading sourcing documents…</p>}
      <div className="sourcing-table-scroll">
        <table>
          <thead>
            <tr>
              <th>Document</th>
              <th>Requests</th>
              <th>Status / closing</th>
              <th>Supplier delivery</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((item) => (
              <tr key={item.id}>
                <td>
                  <strong>{item.title || item.requisition_title}</strong>
                  <small>
                    {item.reference || `${item.kind}-${item.id}`} · {sourcingLabels[item.kind]}
                  </small>
                </td>
                <td>{(item.requisition_ids || [item.requisition]).map(requestCode).join(', ')}</td>
                <td>
                  {item.effective_status}
                  <small>
                    {new Date(item.closing_at).toLocaleString('en-GB', {
                      timeZone: 'Africa/Kampala',
                    })}{' '}
                    EAT
                  </small>
                </td>
                <td>
                  {item.invitations?.length
                    ? `${item.invitations.filter((i) => i.delivery_status === 'SENT').length} sent / ${item.invitations.length}`
                    : 'Not sent'}
                  {item.invitations?.some((i) => i.delivery_status === 'FAILED') && (
                    <button
                      type="button"
                      disabled={busy === item.id || item.effective_status !== 'PUBLISHED'}
                      onClick={() => void act(item)}
                    >
                      Retry failed invitations
                    </button>
                  )}
                </td>
                <td>
                  <div className="sourcing-actions">
                    {item.public_link && item.effective_status === 'PUBLISHED' && <button type="button" onClick={() => void navigator.clipboard.writeText(item.public_link!)}>Copy public link</button>}
                    {item.can_close_early && (
                      <button
                        type="button"
                        disabled={busy === item.id}
                        onClick={() => void closeEarly(item)}
                        title="Every invited supplier has responded"
                      >
                        Close now
                      </button>
                    )}
                    <button type="button" onClick={() => onOpen(item)}>
                      {item.status === 'DRAFT' ? 'Continue draft' : 'View document'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void solicitationsApi
                          .download(item, 'pdf')
                          .catch((e) => setError(errorText(e)))
                      }
                    >
                      PDF
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void solicitationsApi
                          .download(item, 'docx')
                          .catch((e) => setError(errorText(e)))
                      }
                    >
                      Word
                    </button>
                    {item.status === 'DRAFT' && (
                      <button
                        type="button"
                        disabled={busy === item.id}
                        onClick={() => void act(item, true)}
                      >
                        Discard draft
                      </button>
                    )}
                    {item.status === 'PUBLISHED' && (
                      <button
                        type="button"
                        disabled={
                          busy === item.id ||
                          item.effective_status !== 'CLOSED' ||
                          Boolean(
                            item.opening_at && new Date(item.opening_at).getTime() > now,
                          )
                        }
                        onClick={() => void showResponses(item)}
                      >
                        View responses
                      </button>
                    )}
                    {item.status === 'PUBLISHED' && (
                      <button type="button" onClick={() => setQuestionsDocument(item)}>
                        Supplier questions
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!loading && !visible.length && !error && (
        <p className="sourcing-empty">No sourcing documents match this view.</p>
      )}
      {responseDocument && (
        <article className="sourcing-document">
          <header>
            <h3>Supplier responses: {responseDocument.reference}</h3>
            <button type="button" onClick={() => setResponseDocument(undefined)}>
              Close responses
            </button>
          </header>
          {responses.length ? (
            <div className="sourcing-table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Supplier</th>
                    <th>Amount</th>
                    <th>Quotation / proposal</th>
                  </tr>
                </thead>
                <tbody>
                  {responses.map((q) => (
                    <tr key={q.id}>
                      <td>{q.supplier_name}</td>
                      <td>
                        {formatMoney(q.amount, { currency: q.currency })}
                      </td>
                      <td className="sourcing-preserve">{q.response}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>No supplier responses were received.</p>
          )}
        </article>
      )}
    </section>
      {questionsDocument && (
        <RfqClarificationsPanel
          key={questionsDocument.id}
          solicitationId={questionsDocument.id}
          reference={questionsDocument.reference || `${questionsDocument.kind}-${questionsDocument.id}`}
          onClose={() => setQuestionsDocument(undefined)}
        />
      )}
    </>
  );
}

export function CompetitiveSourcingWorkspace({
  initialKind = 'RFQ',
  initialIds = [],
  preparedQuotation,
  existing,
  onBack,
  variant = 'page',
  onPublished,
}: {
  initialKind?: SourcingKind;
  initialIds?: number[];
  preparedQuotation?: QuotationFile;
  existing?: SolicitationRecord;
  onBack: () => void;
  /** 'dialog' renders the composer without the page header so a dialog can host it. */
  variant?: 'page' | 'dialog';
  onPublished?: (documents: SolicitationRecord[]) => void;
}) {
  const [records, setRecords] = useState<RequisitionRecord[]>([]);
  const [suppliers, setSuppliers] = useState<ProcurementSupplier[]>([]);
  const [allDocuments, setAllDocuments] = useState<SolicitationRecord[]>([]);
  const [documents, setDocuments] = useState<SolicitationRecord[]>(existing ? [existing] : []);
  const [kind, setKind] = useState<SourcingKind>(existing ? sourcingMethod(existing) : initialKind);
  const [selected, setSelected] = useState<number[]>(
    existing?.requisition_ids || (existing ? [existing.requisition] : initialIds),
  );
  const [title, setTitle] = useState(existing?.title || preparedQuotation?.title || existing?.requisition_title || '');
  const [instructions, setInstructions] = useState(
    existing?.instructions || (preparedQuotation ? preparedQuotation.content.instructions :
      'Please quote for the listed requirements. State your delivery timeframe, quotation validity, applicable taxes and payment terms. Identify any lot you are not quoting for.'),
  );
  const [closing, setClosing] = useState(eatInput(existing?.closing_at));
  const [opening, setOpening] = useState(eatInput(existing?.opening_at));
  const [shared, setShared] = useState<number[]>(existing?.shared_attachment_ids || []);
  const [supplierIds, setSupplierIds] = useState<number[]>(() => rememberedSuppliers(existing?.id));
  const [step, setStep] = useState(existing ? 3 : preparedQuotation ? 2 : 1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [revision, setRevision] = useState(0);
  const [supplierSearch, setSupplierSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [changingSuppliers, setChangingSuppliers] = useState(false);
  const published = documents.length > 0 && documents.every((d) => d.status === 'PUBLISHED');
  const tender = kind.includes('TENDER');
  useEffect(() => {
    if (documents.length && !published) rememberSuppliers(documents.map((d) => d.id), supplierIds);
  }, [documents, published, supplierIds]);
  useEffect(() => {
    const controller = new AbortController();
    void Promise.all([
      requisitionsApi.listAll(controller.signal),
      suppliersApi.listActive(controller.signal),
      solicitationsApi.list(controller.signal),
    ])
      .then(([requests, vendors, issued]) => {
        if (!controller.signal.aborted) {
          setRecords(requests);
          setSuppliers(vendors);
          setAllDocuments(issued);
        }
      })
      .catch((reason) => {
        if (!controller.signal.aborted) setError(errorText(reason));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [revision]);
  const chosen = useMemo(
    () =>
      selected
        .map((id) => records.find((r) => r.id === id))
        .filter((r): r is RequisitionRecord => Boolean(r)),
    [selected, records],
  );
  const minimum = kind === 'DIRECT' ? 1 : 3;
  const restricted = kind === 'RESTRICTED_TENDER';
  const supplierCountValid = kind === 'OPEN_TENDER' || (restricted || kind === 'DIRECT'
    ? supplierIds.length === minimum : supplierIds.length >= minimum);
  const occupied = new Set(
    allDocuments
      .filter((d) => !documents.some((current) => current.id === d.id))
      .flatMap((d) => d.requisition_ids || [d.requisition]),
  );
  const available = records.filter(
    (r) =>
      r.status === 'APPROVED' &&
      r.procurement_method !== 'single_source' &&
      (Boolean(preparedQuotation) || !occupied.has(r.id)) &&
      (!categoryFilter || (r.category || '').trim() === categoryFilter) &&
      `${requestCode(r.id)} ${r.title} ${r.department_name}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const categories = Array.from(new Set(records.map((r) => (r.category || '').trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b));
  const files = chosen.flatMap((r) => r.attachments || []);

  async function save() {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (
        !selected.length ||
        chosen.length !== selected.length ||
        !title.trim() ||
        (!preparedQuotation && !instructions.trim()) ||
        !closing
      )
        throw Error(
          'Choose approved requests, a title, instructions and a future closing date.',
        );
      if (new Date(eatIso(closing)).getTime() <= Date.now())
        throw Error('The closing date must be in the future.');
      if (tender && (!opening || eatIso(opening) < eatIso(closing)))
        throw Error('Set the tender opening time at or after closing.');
      const groups = [chosen];
      const payloads: SolicitationPayload[] = groups.map((group) => ({
        prepared_quotation: preparedQuotation?.id ?? existing?.prepared_quotation ?? undefined,
        requisitions: group.map((r) => r.id),
        title:
          groups.length > 1
            ? `${title.trim()} - ${requestCode(group[0].id)}`.slice(0, 150)
            : title.trim(),
        kind,
        instructions: instructions.trim() || 'Refer to the prepared supplier document.',
        closing_at: eatIso(closing),
        opening_at: tender ? eatIso(opening) : null,
        shared_attachment_ids: shared.filter((id) =>
          group.some((r) => r.attachments?.some((a) => a.id === id)),
        ),
      }));
      const saved = await solicitationsApi.createBatch(
        payloads.map((payload, index) =>
          documents[index] ? { ...payload, id: documents[index].id } : payload,
        ),
      );
      setDocuments(saved);
      setStep(3);
      setNotice('Draft saved. Review the generated document before sending.');
      changed();
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }
  function showDeliveryResult(updated: SolicitationRecord[]) {
    setDocuments(updated);
    changed();
    if (confirmInvitationDelivery(updated)) {
      if (onPublished) onPublished(updated);
      else onBack();
      return;
    }
    const invites = updated.flatMap((doc) => doc.invitations ?? []);
    const failed = invites.filter((invite) => invite.delivery_status === 'FAILED').length;
    if (failed) setError(`${failed} invitation${failed === 1 ? '' : 's'} failed to send. Retry below.`);
    else setNotice(invites.length ? 'Published. Delivery is awaiting confirmation.' : 'Published. No supplier invitations were confirmed.');
  }

  async function publish() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const ids = kind === 'OPEN_TENDER' ? [] : supplierIds;
      const issued = await solicitationsApi.publishBatch(
        documents.map((d) => d.id),
        ids,
      );
      const refreshed = await Promise.all(issued.map((d) => solicitationsApi.get(d.id)));
      rememberSuppliers(issued.map((d) => d.id), []);
      showDeliveryResult(refreshed);
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }
  async function retry(item: SolicitationRecord) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await solicitationsApi.retry(item.id);
      const updated = await solicitationsApi.get(item.id);
      showDeliveryResult(documents.map((d) => (d.id === item.id ? updated : d)));
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }
  const supplierPicker = (
    <div>
      <label>
        Search suppliers
        <input
          value={supplierSearch}
          onChange={(e) => setSupplierSearch(e.target.value)}
          placeholder="Name or email"
        />
      </label>
      <div className="sourcing-supplier-grid">
        {suppliers
          .filter((s) =>
            `${s.name} ${s.email}`.toLowerCase().includes(supplierSearch.toLowerCase()),
          )
          .map((s) => (
            <label key={s.id} className="sourcing-checkbox">
              <input
                type={kind === 'DIRECT' ? 'radio' : 'checkbox'}
                name={kind === 'DIRECT' ? 'direct-supplier' : undefined}
                checked={supplierIds.includes(s.id)}
                disabled={restricted && supplierIds.length >= minimum && !supplierIds.includes(s.id)}
                onChange={(e) =>
                  setSupplierIds((ids) =>
                    e.target.checked ? (kind === 'DIRECT' ? [s.id] : [...ids, s.id]) : ids.filter((id) => id !== s.id),
                  )
                }
              />
              <span>
                <strong>{s.name}</strong>
                <small>{s.email}</small>
              </span>
            </label>
          ))}
      </div>
    </div>
  );
  const chosenSuppliers = supplierIds.map((id) => suppliers.find((s) => s.id === id)?.name).filter(Boolean);
  const composer = (
      <div className="sourcing-workspace sourcing-composer">
        {error && (
          <p role="alert" className="sourcing-error">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="sourcing-notice">
            {notice}
          </p>
        )}
        {loading && <p role="status">Loading approved requests and suppliers…</p>}
        {!loading && error && !records.length && (
          <button type="button" onClick={() => setRevision((v) => v + 1)}>
            Retry loading
          </button>
        )}
        <nav className="sourcing-steps" aria-label="Sourcing document steps">
          {(preparedQuotation ? ['Document & suppliers', 'Review & send'] : ['Select requests', 'Document & suppliers', 'Review & send']).map((label, index) => (
            <button
              type="button"
              key={label}
              aria-current={step === index + (preparedQuotation ? 2 : 1) ? 'step' : undefined}
              disabled={
                busy || published || index + (preparedQuotation ? 2 : 1) > step || (!preparedQuotation && documents.length > 0 && index === 0)
              }
              onClick={() => setStep(index + (preparedQuotation ? 2 : 1))}
            >
              <span>{index + 1}</span>
              {label}
            </button>
          ))}
        </nav>
        {step === 1 && (
          <section>
            <header>
              <div>
                <h2>Approved requests</h2>
                <p>
                  Select as many eligible approved requests as you need. Each becomes a separate
                  lot.
                </p>
              </div>
              <div className="sourcing-actions">
                <strong>{selected.length} selected</strong>
                <button
                  type="button"
                  disabled={Boolean(preparedQuotation)}
                  onClick={() =>
                    setSelected((ids) => [...new Set([...ids, ...available.map((r) => r.id)])])
                  }
                >
                  Select all matches
                </button>
                <button type="button" disabled={Boolean(preparedQuotation)} onClick={() => setSelected([])}>
                  Clear selection
                </button>
              </div>
            </header>
            <div className="sourcing-fields">
              <label>
                Request category
                <SearchableSelect value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
                  <option value="">All categories</option>
                  {categories.map((category) => <option key={category} value={category}>{category}</option>)}
                </SearchableSelect>
              </label>
              <label>
                Sourcing route
                <SearchableSelect
                  value={kind}
                  onChange={(e) => {
                    setKind(e.target.value as SourcingKind);
                  }}
                >
                  {Object.entries(sourcingLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </SearchableSelect>
              </label>
            </div>
            <div className="min-w-0"><SearchInput value={search} onValueChange={setSearch} placeholder="Search reference, title or department" aria-label="Search approved requests" /></div>
            <div className="sourcing-table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Select</th>
                    <th>Approved request</th>
                    <th>Department</th>
                    <th>Category</th>
                    <th>Items</th>
                  </tr>
                </thead>
                <tbody>
                  {available.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <input
                          type="checkbox"
                          disabled={Boolean(preparedQuotation)}
                          aria-label={`Select ${requestCode(r.id)}`}
                          checked={selected.includes(r.id)}
                          onChange={(e) =>
                            setSelected((ids) =>
                              e.target.checked ? [...ids, r.id] : ids.filter((id) => id !== r.id),
                            )
                          }
                        />
                      </td>
                      <td>
                        <strong>{r.title}</strong>
                        <small>{requestCode(r.id)}</small>
                      </td>
                      <td>{r.department_name}</td>
                      <td>{r.category || 'Not specified'}</td>
                      <td>{r.items.length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!loading && !available.length && (
              <p className="sourcing-empty">
                No eligible approved requests match. Requests already in another sourcing document
                cannot be selected again.
              </p>
            )}
            <div className="sourcing-footer">
              <span>
                One document ·{' '}
                {selected.length} requests
              </span>
              <button
                type="button"
                className="primary-button"
                disabled={loading || !selected.length}
                onClick={() => {
                  setError('');
                  setStep(2);
                  if (!title)
                    setTitle(
                      chosen.length === 1
                        ? chosen[0].title.slice(0, 150)
                        : `${sourcingLabels[kind]} - ${chosen.length} requests`,
                    );
                }}
              >
                Continue
              </button>
            </div>
          </section>
        )}
        {step === 2 && (
          <section>
              <h2>{sourcingLabels[kind]} details</h2>
            <div className="sourcing-fields">
              <label>
                Document title
                <input
                  required
                  maxLength={150}
                  disabled={Boolean(preparedQuotation)}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>
              <label>
                Closing date and time (EAT)
                <input
                  required
                  type="datetime-local"
                  value={closing}
                  onChange={(e) => setClosing(e.target.value)}
                />
              </label>
              {tender && (
                <label>
                  Opening date and time (EAT)
                  <input
                    required
                    type="datetime-local"
                    value={opening}
                    onChange={(e) => setOpening(e.target.value)}
                  />
                </label>
              )}
            </div>
            <label>
              Instructions and delivery requirements
              <textarea
                required
                disabled={Boolean(preparedQuotation)}
                rows={5}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
              />
            </label>
            {!preparedQuotation && files.length > 0 && (
              <div>
                <h3>Choose files to share with suppliers</h3>
                <p>Files stay internal unless you select them here.</p>
                {files.map((a) => (
                  <label key={a.id} className="sourcing-checkbox">
                    <input
                      type="checkbox"
                      checked={shared.includes(a.id)}
                      onChange={(e) =>
                        setShared((ids) =>
                          e.target.checked ? [...ids, a.id] : ids.filter((id) => id !== a.id),
                        )
                      }
                    />
                    {a.original_name}
                  </label>
                ))}
              </div>
            )}
            <h3>
              {kind === 'OPEN_TENDER'
                ? 'Supplier distribution'
                : kind === 'DIRECT' ? 'Select one supplier' : `Select suppliers (${restricted ? 'exactly' : 'at least'} ${minimum})`}
            </h3>
            {kind === 'OPEN_TENDER' ? (
              <p>
                The notice and private response link will be sent to all active registered suppliers
                with an email address.
                A public registration link will be available after publishing.
              </p>
            ) : (
              supplierPicker
            )}
            <div className="sourcing-footer">
              <button
                type="button"
                disabled={busy || documents.length > 0}
                onClick={() => preparedQuotation ? onBack() : setStep(1)}
              >
                Back
              </button>
              <button
                type="button"
                className="primary-button"
                disabled={busy || loading}
                onClick={() => void save()}
              >
                {busy ? 'Saving…' : 'Save & review document'}
              </button>
            </div>
          </section>
        )}
        {step === 3 && (
          <section>
            <header>
              <div>
                <h2>{published ? 'Published documents' : 'Review generated documents'}</h2>
                <p>
                  {published
                    ? 'Published contents are fixed. Delivery status is recorded for every supplier.'
                    : 'Check each lot and download a draft PDF or Word copy before sending.'}
                </p>
              </div>
              {!published && (
                <button type="button" disabled={busy} onClick={() => setStep(2)}>
                  Edit details
                </button>
              )}
            </header>
            {documents.map((item) => (
              <article key={item.id} className="sourcing-document">
                <header>
                  <div>
                    <h3>{item.title || item.requisition_title}</h3>
                    {item.public_link && item.effective_status === 'PUBLISHED' && (
                      <label>Public tender link
                        <Input readOnly value={item.public_link} onFocus={(event) => event.target.select()} />
                      </label>
                    )}
                    <p>
                      {item.reference} · {item.effective_status}
                    </p>
                  </div>
                  <div className="sourcing-actions">
                    <button
                      type="button"
                      onClick={() =>
                        void solicitationsApi
                          .download(item, 'pdf')
                          .catch((e) => setError(errorText(e)))
                      }
                    >
                      <LuDownload /> PDF
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void solicitationsApi
                          .download(item, 'docx')
                          .catch((e) => setError(errorText(e)))
                      }
                    >
                      <LuFileText /> Word
                    </button>
                  </div>
                </header>
                <p className="sourcing-preserve">{item.instructions}</p>
                {item.public_link && <p>Public tender link: <a href={item.public_link} target="_blank" rel="noreferrer">{item.public_link}</a> <button type="button" onClick={() => void navigator.clipboard.writeText(item.public_link!)}>Copy link</button></p>}
                <SourcingDocumentLots lots={item.document?.lots || []} />
                {item.invitations && item.invitations.length > 0 && (
                  <div>
                    <h3>Supplier invitations</h3>
                    {item.invitations.map((invite, i) => (
                      <p key={i}>
                        {invite.supplier_name}: {invite.delivery_status}
                        {invite.last_error && <small>{invite.last_error}</small>}
                      </p>
                    ))}
                    {item.invitations.some((i) => i.delivery_status === 'FAILED') && (
                      <button
                        type="button"
                        disabled={busy || item.effective_status !== 'PUBLISHED'}
                        onClick={() => void retry(item)}
                      >
                        Retry failed invitations
                      </button>
                    )}
                  </div>
                )}
              </article>
            ))}
            {!published && kind !== 'OPEN_TENDER' && documents.length > 0 && (
              <div>
                <h3>{kind === 'DIRECT' ? 'Supplier to invite' : `Suppliers to invite (${restricted ? 'exactly' : 'at least'} ${minimum})`}</h3>
                {supplierCountValid && !changingSuppliers ? (
                  <p>
                    {chosenSuppliers.join(', ')}{' '}
                    <button type="button" disabled={busy} onClick={() => setChangingSuppliers(true)}>
                      Change suppliers
                    </button>
                  </p>
                ) : (
                  supplierPicker
                )}
              </div>
            )}
            {documents.filter((item) => !item.prepared_quotation && ['RFQ', 'RFP'].includes(item.kind)).map((item, index) => (
              <div key={item.id} className="min-w-0">
                {index === 0 && !published && kind !== 'OPEN_TENDER' && (
                  <div className="my-3 flex items-center gap-3 text-sm text-muted" role="separator" aria-label="or">
                    <span className="h-px flex-1 bg-line" />
                    or
                    <span className="h-px flex-1 bg-line" />
                  </div>
                )}
                {documents.length > 1 && <h3>{item.reference}</h3>}
                <RfqSupplierInvitees solicitation={item.id} canInvite={item.effective_status !== 'CLOSED'} />
              </div>
            ))}
            {!published && (
              <div className="sourcing-footer">
                <p>
                  {kind === 'OPEN_TENDER'
                    ? 'Send to all active registered suppliers.'
                    : kind === 'DIRECT' ? `${supplierIds.length} supplier selected; exactly one required.` : `${supplierIds.length} suppliers selected; ${restricted ? 'exactly' : 'at least'} ${minimum} required.`}{' '}
                  The PDF is attached automatically.
                </p>
                <button
                  type="button"
                  className="primary-button"
                  disabled={
                    busy ||
                    !documents.length ||
                    !supplierCountValid
                  }
                  onClick={() => void publish()}
                >
                  <LuSend /> {busy ? 'Sending…' : 'Publish & send to suppliers'}
                </button>
              </div>
            )}
          </section>
        )}
      </div>
  );
  if (variant === 'dialog') return composer;
  return (
    <DashboardPageLayout
      eyebrow="Sourcing / Create document"
      title={
        existing?.status === 'PUBLISHED'
          ? 'Sourcing document'
          : `Create ${sourcingLabels[kind].toLowerCase()}`
      }
      description={preparedQuotation ? `Use the prepared ${preparedQuotation.content.kind || 'RFQ'} for ${sourcingLabels[kind].toLowerCase()}.` : 'Combine approved requests as separate lots, review the generated document, then download it or send it to suppliers.'}
      controls={
        <button type="button" className="secondary-button" disabled={busy} onClick={onBack}>
          Back to sourcing
        </button>
      }
    >
      {composer}
    </DashboardPageLayout>
  );
}
