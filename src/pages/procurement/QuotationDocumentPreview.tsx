import { useEffect, useState } from 'react';
import crest from '../../assets/Blue GreenHill logo.png';
import type { QuotationFile } from '../../api/procurement/quotationFiles.ts';
import { solicitationsApi, type SolicitationRecord } from '../../api/procurement/solicitations.ts';
import { formatDate, formatDateTime } from '../../lib/format/index.ts';
import { RfpDocumentPreview } from './RfpDocumentPreview.tsx';
import { rfpDetailsOf } from './rfpDetailsOf.ts';

/** Address and phone, skipping an address that only repeats the school name. */
const schoolContact = ({ name, address, phone }: { name: string; address: string; phone: string }) =>
  [address.trim().toLowerCase() === name.trim().toLowerCase() ? '' : address.trim(), phone.trim()].filter(Boolean).join(' · ');

const FROM_SUPPLIER = 'Supplier to provide';

/** Supplier copy of a prepared RFQ / RFP, laid out like the printed document. */
export function QuotationDocumentPreview({ file }: { file: QuotationFile }) {
  const [loadedSourcing, setSourcing] = useState<SolicitationRecord | null>(null);
  const sourcing = loadedSourcing?.id === file.sourcing_id ? loadedSourcing : null;
  useEffect(() => {
    if (!file.sourcing_id) return;
    const controller = new AbortController();
    solicitationsApi.get(file.sourcing_id, controller.signal)
      .then((record) => { if (!controller.signal.aborted) setSourcing(record); })
      .catch(() => undefined); // Dates fall back to "set when sent"; the preview itself still loads.
    return () => controller.abort();
  }, [file.sourcing_id]);

  // A saved RFP gets the one-page RFP layout; until the backend returns its details (B15), the general layout.
  const rfpDetails = rfpDetailsOf(file);
  if (rfpDetails) return <RfpDocumentPreview file={file} details={rfpDetails} sourcing={sourcing} />;

  const { content } = file;
  const isProposal = content.kind === 'RFP';
  const kind = content.kind || 'RFQ';
  const schools = content.schools.map((school) => school.name).join(', ') || 'Not specified';
  const departments = [...new Set(content.items.map((item) => item.department).filter(Boolean))].join(', ') || 'Not specified';
  const sent = sourcing?.status === 'PUBLISHED';
  const notSent = `Set when the ${kind} is sent`;
  let section = 0;
  const heading = (label: string, extra?: string) => <h3><span>{++section}</span>{label}{extra && <small>{extra}</small>}</h3>;

  return <article className="quotation-document" aria-label="Supplier document preview">
    <header className="quotation-document__header">
      <img src={crest} alt="Greenhill Schools crest" />
      <div>
        <strong>GREENHILL SCHOOLS</strong>
        {content.schools.map((school) => { const contact = schoolContact(school); return <p key={school.name}>{school.name}{contact && <><br />{contact}</>}</p>; })}
      </div>
      <div className="quotation-document__ref">
        <small>REFERENCE NUMBER</small>
        <b>{file.reference}</b>
        <span className="quotation-document__badge">{sent ? 'SENT' : 'PREPARED'}</span>
      </div>
    </header>

    <div className="quotation-document__title">
      <small>PROCUREMENT · SUPPLIER COPY</small>
      <strong>REQUEST FOR {isProposal ? 'PROPOSAL' : 'QUOTATION'}</strong>
      <p>{file.title}</p>
    </div>

    {heading('REQUEST DETAILS')}
    <dl className="quotation-document__fields">
      <div><dt>Reference number</dt><dd>{file.reference}</dd></div>
      <div><dt>Requesting school / business unit</dt><dd>{schools}</dd></div>
      <div><dt>Department</dt><dd>{departments}</dd></div>
      <div className="quotation-document__fill"><dt>Supplier / business name</dt><dd>{FROM_SUPPLIER}</dd></div>
    </dl>

    {heading('KEY DATES')}
    <dl className="quotation-document__fields">
      <div><dt>Date issued</dt><dd>{formatDate(content.issued_on)}</dd></div>
      <div><dt>Closing date</dt><dd>{sourcing ? formatDateTime(sourcing.closing_at) : notSent}</dd></div>
      {sourcing?.opening_at && <div><dt>Opening date</dt><dd>{formatDateTime(sourcing.opening_at)}</dd></div>}
      <div><dt>Required delivery date</dt><dd>{formatDate(content.required_delivery_date, { missing: 'Not specified' })}</dd></div>
      <div className="quotation-document__fill"><dt>Supplier proposed date</dt><dd>{FROM_SUPPLIER}</dd></div>
    </dl>

    {heading('ITEMS & SPECIFICATIONS', 'CURRENCY UGX')}
    <div className="quotation-document__scroll"><table>
      <thead><tr><th>No.</th><th>Item / specification</th><th>UOM</th><th>Qty</th><th>Unit cost</th><th>Total cost</th></tr></thead>
      <tbody>{content.items.map((item, index) => <tr key={item.id}>
        <td>{String(index + 1).padStart(2, '0')}</td>
        <td><b>{item.name}</b>{item.details && <p>{item.details}</p>}<small>{item.reference}</small></td>
        <td>{item.unit}</td><td>{item.quantity}</td><td /><td />
      </tr>)}</tbody>
      <tfoot>{['Subtotal', 'Discount', 'VAT / tax', 'Delivery / other charges', 'TOTAL QUOTATION · UGX'].map((label) => <tr key={label}><th colSpan={5}>{label}</th><td /></tr>)}</tfoot>
    </table></div>
    <p className="quotation-document__note">Complete the shaded fields in Uganda shillings (UGX).</p>

    {content.instructions && <>{heading('INSTRUCTIONS')}<p className="quotation-document__instructions">{content.instructions}</p></>}

    {heading('SUPPLIER CONFIRMATION')}
    <dl className="quotation-document__fields">
      <div className="quotation-document__fill"><dt>Payment terms</dt><dd>{FROM_SUPPLIER}</dd></div>
      <div className="quotation-document__fill"><dt>Offer valid until</dt><dd>{FROM_SUPPLIER}</dd></div>
      <div className="quotation-document__fill"><dt>Authorised supplier representative</dt><dd>{FROM_SUPPLIER}</dd></div>
      <div className="quotation-document__fill"><dt>Signature / stamp</dt><dd>Signed electronically when submitted</dd></div>
    </dl>

    <footer>
      <span>GREENHILL SCHOOLS / {kind} / {file.reference}</span>
      <span>Return the completed file to Procurement.</span>
    </footer>
  </article>;
}
