import crest from '../../assets/Blue GreenHill logo.png';
import type { QuotationFile, RfpDetails } from '../../api/procurement/quotationFiles.ts';
import type { SolicitationRecord } from '../../api/procurement/solicitations.ts';
import { formatDate, formatDateTime } from '../../lib/format/index.ts';
import { rfpDetailsLines, withInstructions } from './sourcingDocumentText.ts';

const FROM_SUPPLIER = 'Supplier to provide';

/** The saved RFP details, or null while the backend does not return them yet (B15). */
export function rfpDetailsOf(file: QuotationFile): RfpDetails | null {
  const { content } = file;
  if (content.kind !== 'RFP' || !content.work_title || !content.deliverables?.length) return null;
  return {
    work_title: content.work_title,
    location: content.location ?? '',
    work_window: content.work_window ?? '',
    finish_by: content.finish_by ?? null,
    deliverables: content.deliverables,
    submission_items: content.submission_items ?? [],
    site_visit_at: content.site_visit_at ?? null,
    questions_by: content.questions_by ?? null,
    quality_weight: content.quality_weight ?? 0,
    price_weight: content.price_weight ?? 0,
    pass_mark: content.pass_mark ?? 0,
    criteria: content.criteria ?? [],
  };
}

/**
 * Instructions the officer typed. Until B15, Prepare RFP also wrote the RFP details into the
 * instructions; drop that copy so the page does not say everything twice.
 */
function ownInstructions(instructions: string, details: RfpDetails) {
  const copied = withInstructions(rfpDetailsLines(details), '');
  return instructions.startsWith(copied) ? instructions.slice(copied.length).trim() : instructions.trim();
}

/** The one-page request for proposal, laid out like the RFP document on the design canvas. */
export function RfpDocumentPreview({ file, details, sourcing }: { file: QuotationFile; details: RfpDetails; sourcing: SolicitationRecord | null }) {
  const { content } = file;
  const sent = sourcing?.status === 'PUBLISHED';
  const notSent = 'Set when the RFP is sent';
  const closes = sourcing ? formatDateTime(sourcing.closing_at) : notSent;
  const where = [content.schools.map((school) => school.name).join(', '), details.location].filter(Boolean).join(' · ') || 'Not specified';
  // Part A items sit under the criterion that scores them, so each criterion's points appear once.
  const partAGroups = [
    ...details.criteria.map((entry) => ({ key: entry.id, label: `${entry.name} · ${entry.weight} pts`, items: details.submission_items.filter((item) => item.criterion_id === entry.id) })),
    { key: 'unscored', label: details.criteria.length ? 'Not scored' : '', items: details.submission_items.filter((item) => !details.criteria.some((entry) => entry.id === item.criterion_id)) },
  ].filter((group) => group.items.length);
  const instructions = ownInstructions(content.instructions, details);
  let section = 0;
  const heading = (label: string, extra?: string) => <h3><span>{++section}</span>{label}{extra && <small>{extra}</small>}</h3>;

  return <article className="quotation-document rfp-document" aria-label="Supplier document preview">
    <header className="quotation-document__header">
      <img src={crest} alt="Greenhill Schools crest" />
      <div><strong>GREENHILL SCHOOLS</strong></div>
      <div className="quotation-document__ref">
        <small>RFP NO.</small>
        <b>{file.reference}</b>
        <span className="quotation-document__badge">{sent ? 'SENT' : 'PREPARED'}</span>
      </div>
    </header>

    <div className="quotation-document__title">
      <small>REQUEST FOR PROPOSAL</small>
      <strong>{details.work_title}</strong>
      <p>Tell us how you would do this work, and what it would cost.</p>
    </div>

    <dl className="rfp-document__tiles">
      <div><dt>Where</dt><dd>{where}</dd></div>
      <div><dt>Finish by</dt><dd>{formatDate(details.finish_by, { missing: 'Not specified' })}</dd></div>
      <div><dt>Work window</dt><dd>{details.work_window || 'Not specified'}</dd></div>
      <div><dt>Closes</dt><dd>{closes}</dd></div>
    </dl>

    {heading('What we need')}
    <ul className="rfp-document__checks" aria-label="What we need">
      {details.deliverables.map((item) => <li key={item.id}><span aria-hidden="true">✓</span>{item.name}</li>)}
    </ul>

    {heading('What to send')}
    <div className="rfp-document__parts">
      <section aria-label="Part A, your proposal">
        <h4>Part A · Your proposal</h4>
        {partAGroups.map((group) => <div key={group.key} className="rfp-document__group">
          {group.label && <h5>{group.label}</h5>}
          <ul>{group.items.map((item) => <li key={item.id}>{item.name}{!item.required && ' (optional)'}</li>)}</ul>
        </div>)}
        <p>No prices here.</p>
      </section>
      <section aria-label="Part B, your price">
        <h4>Part B · Your price</h4>
        <ul><li>The price form below</li><li>Payment terms</li><li>How long the price is valid</li></ul>
        <p>Opened only after Part A is scored.</p>
      </section>
    </div>

    {heading('How we choose')}
    <div className="rfp-document__weights">
      <strong>Quality · {details.quality_weight}%</strong>
      <strong>Price · {details.price_weight}%</strong>
    </div>
    <dl className="rfp-document__rules">
      <div><dt>Quality:</dt><dd>{details.criteria.map((entry) => `${entry.name} ${entry.weight}`).join(', ')}</dd></div>
      <div><dt>Pass mark:</dt><dd>{details.pass_mark} of 100 on quality</dd></div>
      <div><dt>Price:</dt><dd>the lowest price gets the full {details.price_weight}</dd></div>
    </dl>

    {heading('Price form', 'UGX')}
    <div className="quotation-document__scroll"><table className="rfp-document__prices">
      <thead><tr><th>Deliverable</th><th>Price</th></tr></thead>
      <tbody>{details.deliverables.map((item) => <tr key={item.id}><td>{item.name}</td><td>{FROM_SUPPLIER}</td></tr>)}</tbody>
      <tfoot><tr><th>Total, including VAT</th><td>{FROM_SUPPLIER}</td></tr></tfoot>
    </table></div>

    {heading('Key dates')}
    <dl className="quotation-document__fields">
      <div><dt>Issued</dt><dd>{formatDate(content.issued_on)}</dd></div>
      {details.site_visit_at && <div><dt>Site visit</dt><dd>{formatDateTime(details.site_visit_at)}</dd></div>}
      {details.questions_by && <div><dt>Last questions</dt><dd>{formatDateTime(details.questions_by)}</dd></div>}
      <div><dt>Closes</dt><dd>{closes}</dd></div>
      <div><dt>Proposals opened</dt><dd>{sourcing?.opening_at ? formatDateTime(sourcing.opening_at) : notSent}</dd></div>
    </dl>

    {instructions && <>{heading('Other instructions')}<p className="quotation-document__instructions">{instructions}</p></>}

    <footer>
      <span>Submit and ask questions online, through your private PMS link.</span>
      <span>RFP {file.reference} · Page 1 of 1</span>
    </footer>
  </article>;
}
