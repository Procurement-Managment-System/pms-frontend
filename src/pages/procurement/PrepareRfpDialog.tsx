import { useRef, useState, type ReactNode } from 'react';
import { LuPlus, LuTrash2 } from 'react-icons/lu';
import { Button, Checkbox, Dialog, FormField, IconButton, Input, NumberInput, Select, Textarea } from '../../design-system/index.ts';
import type { QuotationFileInput, RfpDetails } from '../../api/procurement/quotationFiles.ts';
import { rfpDetailsLines, withInstructions } from './sourcingDocumentText.ts';
import { rfpProblems } from './rfpProblems.ts';

type Props = {
  itemIds: number[];
  defaultFinish: string;
  busy: boolean;
  error: string;
  onCancel: () => void;
  onSubmit: (data: QuotationFileInput) => void;
};
type Criterion = RfpDetails['criteria'][number];
type PartAItem = RfpDetails['submission_items'][number];
type Deliverable = RfpDetails['deliverables'][number];

const startingCriteria: Criterion[] = [{ id: 'c1', name: 'Method', weight: 35 }, { id: 'c2', name: 'Team', weight: 35 }];
const startingPartA: PartAItem[] = [
  { id: 'a1', name: 'How you will do the work, safely', required: true, criterion_id: 'c1' },
  { id: 'a2', name: 'Your team and licences', required: true, criterion_id: 'c2' },
  { id: 'a3', name: 'Your timetable', required: true, criterion_id: 'c1' },
  { id: 'a4', name: 'Two past clients we can call', required: true, criterion_id: 'c2' },
];

function Section({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <section className="grid gap-3 border-t border-line pt-4 first:border-t-0 first:pt-0" aria-labelledby={`rfp-section-${number}`}>
      <h3 id={`rfp-section-${number}`} className="m-0 text-sm font-semibold text-content">{number}. {title}</h3>
      {children}
    </section>
  );
}

/** Prepare RFP: the short form behind the one-page request for proposal. */
export function PrepareRfpDialog({ itemIds, defaultFinish, busy, error, onCancel, onSubmit }: Props) {
  const nextId = useRef(10);
  const newId = (prefix: string) => `${prefix}${(nextId.current += 1)}`;
  const [workTitle, setWorkTitle] = useState('');
  const [location, setLocation] = useState('');
  const [workWindow, setWorkWindow] = useState('');
  const [finishBy, setFinishBy] = useState(defaultFinish);
  const [overview, setOverview] = useState('');
  const [deliverables, setDeliverables] = useState<Deliverable[]>([{ id: 'd1', name: '' }]);
  const [partA, setPartA] = useState<PartAItem[]>(startingPartA);
  const [qualityWeight, setQualityWeight] = useState<number | null>(70);
  const [passMark, setPassMark] = useState<number | null>(60);
  const [criteria, setCriteria] = useState<Criterion[]>(startingCriteria);
  const [siteVisit, setSiteVisit] = useState('');
  const [questionsBy, setQuestionsBy] = useState('');
  const [contact, setContact] = useState('');
  const [contactDetails, setContactDetails] = useState('');
  const [instructions, setInstructions] = useState('');
  const [checked, setChecked] = useState(false);

  const quality = qualityWeight ?? 0;
  const details: RfpDetails = {
    work_title: workTitle.trim(),
    ...(overview.trim() && { overview: overview.trim() }),
    location: location.trim(),
    work_window: workWindow.trim(),
    finish_by: finishBy || null,
    deliverables: deliverables.filter((row) => row.name.trim()).map((row) => ({ ...row, name: row.name.trim() })),
    submission_items: partA.filter((row) => row.name.trim()).map((row) => ({ ...row, name: row.name.trim() })),
    site_visit_at: siteVisit || null,
    questions_by: questionsBy || null,
    quality_weight: quality,
    price_weight: 100 - quality,
    pass_mark: passMark ?? 0,
    criteria: criteria.filter((row) => row.name.trim()).map((row) => ({ ...row, name: row.name.trim() })),
  };
  const problems = rfpProblems(details);
  const update = <T extends { id: string }>(set: (change: (rows: T[]) => T[]) => void, id: string, patch: Partial<T>) =>
    set((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));

  const submit = () => {
    setChecked(true);
    if (problems.length) return;
    onSubmit({
      title: details.work_title,
      kind: 'RFP',
      items: itemIds,
      ...(contact.trim() && { contact_name: contact.trim() }),
      ...(contactDetails.trim() && { contact_details: contactDetails.trim() }),
      required_delivery_date: details.finish_by,
      instructions: withInstructions(rfpDetailsLines(details), instructions),
      ...details,
    });
  };

  return (
    <Dialog
      open
      size="lg"
      onClose={() => { if (!busy) onCancel(); }}
      title="Prepare RFP"
      description="Request for proposal · suppliers send a proposal (Part A) and a sealed price (Part B)."
      footer={<>
        <Button variant="ghost" disabled={busy} onClick={onCancel}>Cancel</Button>
        <Button loading={busy} disabled={!itemIds.length} onClick={submit}>Generate RFP</Button>
      </>}
    >
      <div className="grid gap-5">
        <Section number={1} title="The work">
          <FormField label="Project overview"><Textarea maxLength={2000} value={overview} onChange={(event) => setOverview(event.target.value)} /></FormField>
          <FormField label="What is the work?" required hint="For example: Science block rewiring">
            <Input value={workTitle} maxLength={150} onChange={(event) => setWorkTitle(event.target.value)} />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Where"><Input value={location} maxLength={200} onChange={(event) => setLocation(event.target.value)} /></FormField>
            <FormField label="Work window" hint="For example: School holiday"><Input value={workWindow} maxLength={100} onChange={(event) => setWorkWindow(event.target.value)} /></FormField>
            <FormField label="Finish by"><Input type="date" value={finishBy} onChange={(event) => setFinishBy(event.target.value)} /></FormField>
          </div>
        </Section>

        <Section number={2} title="What we need">
          <p className="m-0 text-xs text-muted">Each item is also a line on the supplier's price form.</p>
          {deliverables.map((row, index) => (
            <div key={row.id} className="flex flex-wrap items-end gap-2">
              <FormField label={`Item ${index + 1}`} className="flex-1">
                <Input value={row.name} maxLength={200} onChange={(event) => update(setDeliverables, row.id, { name: event.target.value })} />
              </FormField>
              <FormField label={`Acceptance requirement ${index + 1}`} className="flex-1">
                <Input value={row.acceptance ?? ''} maxLength={255} onChange={(event) => update(setDeliverables, row.id, { acceptance: event.target.value })} />
              </FormField>
              <FormField label={`Target date ${index + 1}`}>
                <Input type="date" value={row.target_date ?? ''} onChange={(event) => update(setDeliverables, row.id, { target_date: event.target.value || undefined })} />
              </FormField>
              <IconButton aria-label={`Remove item ${index + 1}`} icon={<LuTrash2 aria-hidden="true" />} disabled={deliverables.length === 1}
                onClick={() => setDeliverables((rows) => rows.filter((entry) => entry.id !== row.id))} />
            </div>
          ))}
          <div><Button variant="outline" iconStart={<LuPlus aria-hidden="true" />} onClick={() => setDeliverables((rows) => [...rows, { id: newId('d'), name: '' }])}>Add item</Button></div>
        </Section>

        <Section number={3} title="What to send in Part A">
          <p className="m-0 text-xs text-muted">The proposal, with no prices. Part B (the price form, payment terms and price validity) is added for you.</p>
          {partA.map((row, index) => (
            <div key={row.id} className="flex flex-wrap items-end gap-2">
              <FormField label={`Part A item ${index + 1}`} className="min-w-48 flex-1">
                <Input value={row.name} maxLength={200} onChange={(event) => update(setPartA, row.id, { name: event.target.value })} />
              </FormField>
              <FormField label="Scored under">
                <Select value={row.criterion_id ?? ''} onChange={(event) => update(setPartA, row.id, { criterion_id: event.target.value || null })}>
                  <option value="">Not scored</option>
                  {criteria.filter((criterion) => criterion.name.trim()).map((criterion) => <option key={criterion.id} value={criterion.id}>{criterion.name}</option>)}
                </Select>
              </FormField>
              <Checkbox label="Required" checked={row.required} onChange={(event) => update(setPartA, row.id, { required: event.target.checked })} />
              <IconButton aria-label={`Remove Part A item ${index + 1}`} icon={<LuTrash2 aria-hidden="true" />}
                onClick={() => setPartA((rows) => rows.filter((entry) => entry.id !== row.id))} />
            </div>
          ))}
          <div><Button variant="outline" iconStart={<LuPlus aria-hidden="true" />} onClick={() => setPartA((rows) => [...rows, { id: newId('a'), name: '', required: true, criterion_id: null }])}>Add Part A item</Button></div>
        </Section>

        <Section number={4} title="How we choose">
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Quality weight (%)"><NumberInput value={qualityWeight} min={0} max={100} onValueChange={setQualityWeight} /></FormField>
            <FormField label="Price weight (%)" hint="100 minus the quality weight"><Input value={String(100 - quality)} readOnly /></FormField>
            <FormField label="Pass mark on quality (of 100)"><NumberInput value={passMark} min={1} max={100} onValueChange={setPassMark} /></FormField>
          </div>
          {criteria.map((row, index) => (
            <div key={row.id} className="flex items-end gap-2">
              <FormField label={`Quality criterion ${index + 1}`} className="flex-1">
                <Input value={row.name} maxLength={100} onChange={(event) => update(setCriteria, row.id, { name: event.target.value })} />
              </FormField>
              <FormField label="Points" className="w-28">
                <NumberInput value={row.weight} min={0} max={100} onValueChange={(value) => update(setCriteria, row.id, { weight: value ?? 0 })} />
              </FormField>
              <IconButton aria-label={`Remove quality criterion ${index + 1}`} icon={<LuTrash2 aria-hidden="true" />} disabled={criteria.length === 1}
                onClick={() => {
                  setCriteria((rows) => rows.filter((entry) => entry.id !== row.id));
                  setPartA((rows) => rows.map((entry) => (entry.criterion_id === row.id ? { ...entry, criterion_id: null } : entry)));
                }} />
            </div>
          ))}
          <div><Button variant="outline" iconStart={<LuPlus aria-hidden="true" />} onClick={() => setCriteria((rows) => [...rows, { id: newId('c'), name: '', weight: 0 }])}>Add criterion</Button></div>
          <p className="m-0 text-xs text-muted">These become the committee's criteria when the RFP is sent. The lowest price gets the full price weight.</p>
        </Section>

        <Section number={5} title="Key dates">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Site visit (optional)"><Input type="datetime-local" value={siteVisit} onChange={(event) => setSiteVisit(event.target.value)} /></FormField>
            <FormField label="Last day for questions (optional)"><Input type="datetime-local" value={questionsBy} onChange={(event) => setQuestionsBy(event.target.value)} /></FormField>
          </div>
          <p className="m-0 text-xs text-muted">The closing and opening dates are set when the RFP is sent.</p>
        </Section>

        <FormField label="Other instructions (optional)"><Textarea value={instructions} maxLength={5000} onChange={(event) => setInstructions(event.target.value)} /></FormField>
        {checked && problems.length > 0 && (
          <div role="alert" className="rounded-lg border border-danger-border bg-danger-bg p-3 text-sm text-danger-text">
            <strong>Fix these before generating the RFP:</strong>
            <ul className="mb-0 mt-1 pl-5">{problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Procurement contact"><Input maxLength={150} value={contact} onChange={(event) => setContact(event.target.value)} /></FormField>
          <FormField label="Email or telephone"><Input maxLength={200} value={contactDetails} onChange={(event) => setContactDetails(event.target.value)} /></FormField>
        </div>
        {error && <p role="alert" className="m-0 text-danger">{error}</p>}
      </div>
    </Dialog>
  );
}
