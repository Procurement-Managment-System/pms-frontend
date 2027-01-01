import { useState, type FormEvent } from 'react';
import { LuFileCheck, LuPlus, LuTrash2 } from 'react-icons/lu';
import { ApiError } from '../../api/client.ts';
import type { RequisitionRecord } from '../../api/requisitions/requisitions.ts';
import {
  requisitionContractsApi,
  type ContractMilestoneInput,
  type RequisitionContractRecord,
} from '../../api/procurement/requisitionContracts.ts';
import { Badge, Button, FormField, Input, SearchableSelect, Textarea } from '../../design-system/ui/index.ts';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import { formatDate, formatMoney } from '../../lib/format/index.ts';
import { requestCode } from '../../utils/recordCodes.ts';
import { download } from '../../api/client.ts';
import { contractItems, sumAmounts } from '../../utils/contractLines.ts';

const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024;

const lineName = (item: RequisitionRecord['items'][number], index: number) =>
  item.item_name || item.catalogue_item_name || item.custom_name || `Service ${index + 1}`;

/** Estimated price of a line: the awarded or estimated unit price times its duration. */
function linePrice(record: RequisitionRecord, item: RequisitionRecord['items'][number]) {
  const unit = Number(record.purchase_order_award?.line_prices?.[item.id] ?? item.unit_price ?? item.estimated_unit_cost);
  return Number.isFinite(unit) && unit > 0 ? unit * item.quantity : 0;
}

const blankMilestone = (): ContractMilestoneInput => ({ title: '', due_date: '', amount: '' });

const message = (reason: unknown, fallback: string) =>
  reason instanceof Error && (!(reason instanceof ApiError) || reason.status) ? reason.message : fallback;

interface ContractPreparationFormProps {
  /** An approved request with a contract award or legacy service lines. */
  record: RequisitionRecord;
  onCancel: () => void;
  /** `warnings` lists milestones that could not be added after the contract was saved. */
  onSaved: (contract: RequisitionContractRecord, warnings: string[]) => void;
}

/**
 * Prepares a draft contract from an approved requisition, the way Prepare PO does for
 * goods. The backend sets the supplier and value from the award; milestones are added afterwards.
 */
export function ContractPreparationForm({ record, onCancel, onSaved }: ContractPreparationFormProps) {
  const lines = contractItems(record);
  const mixed = record.request_type === 'mixed' && !record.contract_award?.next_document;
  const goodsLines = mixed ? record.items.length - lines.length : 0;
  const supplierName = record.contract_award?.supplier_name || record.single_source_purchase?.supplier_name || record.proposed_supplier || 'Awarded supplier';
  const servicesTotal = sumAmounts(lines.map((item) => linePrice(record, item)));
  const [title, setTitle] = useState(record.title || '');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [location, setLocation] = useState('');
  const [terms, setTerms] = useState('');
  const [officer, setOfficer] = useState('');
  const officers = useApiCollection<{ id: number; name: string }>('/api/contracts/lookups/officers/');
  const [milestones, setMilestones] = useState<ContractMilestoneInput[]>([blankMilestone()]);
  const [document, setDocument] = useState<File | null>(null);
  const [reviewReady, setReviewReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const milestonesTotal = sumAmounts(milestones.map((milestone) => milestone.amount));
  const totalsMatch = servicesTotal > 0 && servicesTotal === milestonesTotal;
  const changed = () => {
    setReviewReady(false);
    setError('');
  };
  const updateMilestone = (index: number, patch: Partial<ContractMilestoneInput>) => {
    setMilestones((current) => current.map((item, at) => (at === index ? { ...item, ...patch } : item)));
    changed();
  };

  const validate = () => {
    if (!lines.length) return 'This requisition has no approved lines.';
    if (!record.contract_award) return 'The award is not finalized yet.';
    if (!title.trim()) return 'Enter the contract title.';
    if (!startDate || !endDate) return 'Enter the contract start and end dates.';
    if (endDate < startDate) return 'The end date must be on or after the start date.';
    if (!location.trim()) return 'Enter the delivery or service location.';
    if (!terms.trim()) return 'Enter the contract terms and acceptance criteria.';
    if (!officer) return 'Choose the contract officer who will manage this contract.';
    if (milestones.some((item) => !item.title.trim() || !item.due_date || !(Number(item.amount) > 0)))
      return 'Give each milestone a name, a due date and a positive amount.';
    if (milestones.some((item) => item.due_date < startDate || item.due_date > endDate))
      return 'Each milestone must be due within the contract period.';
    if (!document) return 'Attach the signed contract document.';
    if (document.size > MAX_DOCUMENT_SIZE) return 'The signed contract document must be 10 MB or smaller.';
    return '';
  };

  const review = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const problem = validate();
    setError(problem);
    setReviewReady(!problem);
  };

  async function generate() {
    if (!reviewReady || saving || !document) return;
    setSaving(true);
    setError('');
    let saved: RequisitionContractRecord;
    try {
      saved = await requisitionContractsApi.generate(record.id, {
        title: title.trim(),
        description: `Delivery or service location: ${location.trim()}`,
        start_date: startDate,
        end_date: endDate,
        obligations: terms.trim(),
        contract_officer: Number(officer),
        file: document,
      });
    } catch (reason) {
      setError(message(reason, 'The contract could not be generated.'));
      setSaving(false);
      return;
    }
    // The contract exists now; a milestone that fails is reported, not retried as a new contract.
    const warnings: string[] = [];
    for (const milestone of milestones) {
      try {
        await requisitionContractsApi.addMilestone(saved.id, { ...milestone, title: milestone.title.trim(), amount: Number(milestone.amount).toFixed(2), obligation: terms.trim() });
      } catch (reason) {
        warnings.push(`Milestone “${milestone.title.trim()}” was not added: ${message(reason, 'try again from the contract.')}`);
      }
    }
    window.dispatchEvent(new CustomEvent('greenhill:records-changed', { detail: { path: '/api/contracts/' } }));
    setSaving(false);
    onSaved(saved, warnings);
  }

  return (
    <form className="grid gap-4 p-4" onSubmit={review} noValidate>
      <div className="rounded-lg border border-line bg-surface p-3">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Approved requisition</p>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-muted">Reference</dt><dd className="mb-0 mt-1 font-semibold text-content">{requestCode(record.id)}</dd></div>
          <div><dt className="text-muted">Description</dt><dd className="mb-0 mt-1 font-semibold text-content">{record.title}</dd></div>
          <div><dt className="text-muted">Department</dt><dd className="mb-0 mt-1 font-semibold text-content">{record.department_name || '—'}</dd></div>
          <div><dt className="text-muted">Supplier</dt><dd className="mb-0 mt-1 font-semibold text-content">{supplierName}{record.procurement_method_display ? ` · ${record.procurement_method_display}` : ''}</dd></div>
        </dl>
        <Button type="button" variant="outline" className="mt-3" onClick={() => {
          void download(`/api/contracts/generate/${record.id}/`, `Contract-${requestCode(record.id)}.docx`)
            .catch((reason) => setError(message(reason, 'Could not download the contract draft.')));
        }}>Download contract draft</Button>
        {mixed && (
          <p className="mb-0 mt-3 rounded-lg border border-line bg-panel px-3 py-2 text-sm text-content">
            This requisition has goods and services. Its {goodsLines} goods {goodsLines === 1 ? 'line goes' : 'lines go'} to a purchase order; this contract covers the {lines.length} service {lines.length === 1 ? 'line' : 'lines'}.
          </p>
        )}
      </div>

      <section className="overflow-hidden rounded-lg border border-line" aria-label="Items in this contract">
        <div className="hidden grid-cols-5 gap-4 bg-table px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted sm:grid">
          <span>Item or service</span><span className="col-span-2">Scope of work</span><span>Quantity</span><span className="text-right">Price (UGX)</span>
        </div>
        {lines.map((item, index) => (
          <div key={item.id} className="grid items-center gap-2 border-t border-line px-3 py-3 text-sm text-content sm:grid-cols-5 sm:gap-4">
            <span className="font-semibold">{lineName(item, index)}</span>
            <span className="text-muted sm:col-span-2">{item.custom_details || item.notes || 'No scope recorded'}</span>
            <span>{item.quantity} {item.unit || ''}</span>
            <span className="sm:text-right">{formatMoney(linePrice(record, item))}</span>
          </div>
        ))}
        <p className="m-0 border-t border-line bg-surface px-3 py-2 text-xs text-muted">
          Estimated total <strong className="text-content">{formatMoney(servicesTotal)}</strong>. The contract value is set from the award when it is saved.
        </p>
      </section>

      <FormField label="Contract title" required><Input value={title} onChange={(event) => { setTitle(event.target.value); changed(); }} maxLength={200} /></FormField>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Start date" required><Input type="date" value={startDate} onChange={(event) => { setStartDate(event.target.value); changed(); }} /></FormField>
        <FormField label="End date" required><Input type="date" value={endDate} onChange={(event) => { setEndDate(event.target.value); changed(); }} /></FormField>
      </div>
      <FormField label="Contract officer" required hint="They manage this contract: approval, milestones, evidence and closing. Choose someone other than yourself so they can approve it.">
        <SearchableSelect aria-label="Contract officer" searchThreshold={0} value={officer} onChange={(event) => { setOfficer(event.target.value); changed(); }}>
          <option value="">{officers.loading ? 'Loading staff…' : 'Choose a staff member'}</option>
          {officers.records.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
        </SearchableSelect>
      </FormField>
      <FormField label="Delivery or service location" required><Input value={location} onChange={(event) => { setLocation(event.target.value); changed(); }} placeholder="School, campus and site" /></FormField>
      <FormField label="Contract terms and acceptance criteria" required hint="How the requester will judge each milestone as delivered.">
        <Textarea value={terms} onChange={(event) => { setTerms(event.target.value); changed(); }} placeholder="Standards to meet, certificates to provide, payment terms" />
      </FormField>

      <section className="rounded-lg border border-line" aria-labelledby="contract-milestones-heading">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-3">
          <div>
            <h3 id="contract-milestones-heading" className="m-0 text-sm font-semibold text-content">Payment milestones</h3>
            <p className="mb-0 mt-1 text-xs text-muted">Each milestone is paid after the requester confirms delivery.</p>
          </div>
          <Button type="button" variant="outline" size="sm" iconStart={<LuPlus aria-hidden="true" />} onClick={() => { setMilestones((current) => [...current, blankMilestone()]); changed(); }}>Add milestone</Button>
        </div>
        <div className="grid gap-3 p-3">
          {milestones.map((milestone, index) => (
            <div key={index} className="grid items-end gap-3 sm:grid-cols-4">
              <FormField label={`Milestone ${index + 1}`} className="sm:col-span-2"><Input value={milestone.title} onChange={(event) => updateMilestone(index, { title: event.target.value })} placeholder="e.g. Rewiring complete, test certificate issued" /></FormField>
              <FormField label="Due date"><Input type="date" value={milestone.due_date} onChange={(event) => updateMilestone(index, { due_date: event.target.value })} /></FormField>
              <div className="flex items-end gap-2">
                <FormField label="Amount (UGX)" className="flex-1"><Input type="number" min="0.01" step="0.01" value={milestone.amount} onChange={(event) => updateMilestone(index, { amount: event.target.value })} /></FormField>
                <Button type="button" variant="ghost" size="sm" aria-label={`Remove milestone ${index + 1}`} disabled={milestones.length === 1} onClick={() => { setMilestones((current) => current.filter((_, at) => at !== index)); changed(); }}><LuTrash2 aria-hidden="true" /></Button>
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-2 text-sm">
          <Badge tone={totalsMatch ? 'success' : 'warning'}>{totalsMatch ? 'Matches the estimated total' : 'Differs from the estimated total'}</Badge>
          <span className="text-content">Milestones total <strong>{formatMoney(milestonesTotal)}</strong></span>
        </div>
      </section>

      <FormField label="Signed contract document" required hint="PDF or Word, up to 10 MB. Needed before the contract can go for approval.">
        <Input type="file" accept=".pdf,.doc,.docx" onChange={(event) => { setDocument(event.target.files?.[0] ?? null); changed(); }} />
      </FormField>

      {error && <p className="m-0 text-sm text-danger-text" role="alert">{error}</p>}

      {reviewReady && (
        <section className="rounded-lg border border-accent/40 bg-accent/5 p-4" aria-live="polite" aria-labelledby="contract-review-heading">
          <div className="flex items-center justify-between gap-3">
            <h3 id="contract-review-heading" className="m-0 text-sm font-semibold text-content">Contract review</h3>
            <Badge tone="info">Ready to save</Badge>
          </div>
          <dl className="mt-3 grid gap-2 text-sm text-content sm:grid-cols-2">
            <div><dt className="text-muted">Official contract reference</dt><dd className="mb-0 mt-1 font-semibold">Assigned on save</dd></div>
            <div><dt className="text-muted">Supplier</dt><dd className="mb-0 mt-1 font-semibold">{supplierName}</dd></div>
            <div><dt className="text-muted">Contract period</dt><dd className="mb-0 mt-1 font-semibold">{formatDate(startDate)} – {formatDate(endDate)}</dd></div>
            <div><dt className="text-muted">Milestones</dt><dd className="mb-0 mt-1 font-semibold">{milestones.length} · {formatMoney(milestonesTotal)}</dd></div>
          </dl>
          <p className="mb-0 mt-3 border-t border-line pt-3 text-xs text-muted">The contract is saved as a draft. The contract officer reviews it and sends it for approval.</p>
        </section>
      )}

      <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-3">
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="secondary">Review contract</Button>
        {reviewReady && <Button type="button" loading={saving} disabled={saving} iconStart={<LuFileCheck aria-hidden="true" />} onClick={() => void generate()}>Generate contract</Button>}
      </div>
    </form>
  );
}
