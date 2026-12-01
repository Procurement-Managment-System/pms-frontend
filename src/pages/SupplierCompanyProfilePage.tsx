import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { LuBuilding2, LuCheck, LuCreditCard, LuFileUp, LuPencil, LuPhone, LuShieldCheck, LuTag } from 'react-icons/lu';
import { supplierPortalApi, type SupplierProfile } from '../api/supplierPortal.ts';
import { SUPPLIER_DOCUMENT_TYPES, type SupplierDocumentType } from '../components/supplier/supplierDocumentTypes.ts';

const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;

type Profile = {
  id: number;
  categories: number[];
  status: string;
  taxId: string;
  companyName: string;
  registrationNumber: string;
  incorporationDate: string;
  businessType: string;
  industry: string;
  contactName: string;
  email: string;
  phone: string;
  businessAddress: string;
  postalAddress: string;
  postalCode: string;
  city: string;
  country: string;
};

const emptyProfile: Profile = { id: 0, categories: [], status: '', taxId: '', companyName: '', registrationNumber: '', incorporationDate: '', businessType: '', industry: '', contactName: '', email: '', phone: '', businessAddress: '', postalAddress: '', postalCode: '', city: '', country: '' };
function parseSupplierProfile(value: unknown): SupplierProfile {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Supplier profile data has an unexpected format.');
  const record = value as Partial<SupplierProfile>;
  if (typeof record.id !== 'number' || typeof record.name !== 'string') throw new Error('Supplier profile data has an unexpected format.');
  return record as SupplierProfile;
}
const fromApi = (profile: SupplierProfile): Profile => ({ id: profile.id, categories: profile.categories ?? [], status: profile.status, taxId: profile.tax_id ?? '', companyName: profile.name, registrationNumber: profile.registration_number ?? '', incorporationDate: profile.incorporation_date ?? '', businessType: profile.business_type ?? '', industry: profile.categories?.length ? profile.categories.map((id) => `Category ${id}`).join(', ') : '', contactName: profile.contact_person ?? '', email: profile.email ?? '', phone: profile.phone ?? '', businessAddress: profile.address ?? '', postalAddress: [profile.postal_code, profile.city, profile.country].filter(Boolean).join(', '), postalCode: profile.postal_code ?? '', city: profile.city ?? '', country: profile.country ?? '' });

function InfoCard({ title, icon, children, className = '' }: { title: string; icon: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`supplier-profile-card ${className}`}><h2>{icon}{title}</h2>{children}</section>;
}

function ProfileField({ label, value, tone = '' }: { label: string; value: string; tone?: 'good' | 'neutral' | '' }) {
  return <div className="supplier-profile-field"><dt>{label}</dt><dd className={tone ? `tone-${tone}` : ''}>{value}</dd></div>;
}

export function SupplierCompanyProfilePage() {
  const [profile, setProfile] = useState(emptyProfile);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadType, setUploadType] = useState<SupplierDocumentType | ''>('');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadExpiry, setUploadExpiry] = useState('');
  const [form, setForm] = useState(emptyProfile);

  useEffect(() => {
    const controller = new AbortController();
    supplierPortalApi.profile(controller.signal).then((record) => { const mapped = fromApi(parseSupplierProfile(record)); setProfile(mapped); setForm(mapped); setError(''); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Unable to load the supplier profile.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      const saved = await supplierPortalApi.updateProfile({ business_type: form.businessType, contact_person: form.contactName, email: form.email, phone: form.phone, address: form.businessAddress, postal_code: form.postalCode, city: form.city, country: form.country });
      const mapped = fromApi(parseSupplierProfile(saved)); setProfile(mapped); setForm(mapped); setEditing(false); setNotice('Company profile updated.');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'The profile could not be updated.'); }
    finally { setBusy(false); }
  }

  function openUpload() {
    setUploadType(''); setUploadFile(null); setUploadExpiry(''); setError(''); setUploading(true);
  }

  /** Keeps the file only if it is within the 5 MB upload limit. */
  function chooseFile(file?: File) {
    if (!file) { setUploadFile(null); return false; }
    if (file.size > MAX_DOCUMENT_BYTES) { setUploadFile(null); setNotice(''); setError('Choose a document smaller than 5 MB.'); return false; }
    setError(''); setUploadFile(file);
    return true;
  }

  async function uploadDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!uploadType) { setError('Choose the document type.'); return; }
    if (!uploadFile) { setError('Choose a file to upload.'); return; }
    const formData = new FormData(); formData.append('document_type', uploadType); formData.append('file', uploadFile);
    if (uploadExpiry) formData.append('expiry_date', uploadExpiry);
    setBusy(true); setError('');
    try { await supplierPortalApi.uploadDocument(formData); setUploading(false); setNotice(`${uploadFile.name} uploaded and sent for review.`); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'The document could not be uploaded.'); }
    finally { setBusy(false); }
  }

  return <section className="supplier-company-profile" aria-label="Supplier company profile">
    {loading && <p role="status">Loading company profile…</p>}{error && !uploading && <p role="alert" className="api-error-banner">{error}</p>}
    <header className="supplier-company-profile-heading"><div className="supplier-profile-brand"><span className="supplier-profile-logo">{profile.companyName.charAt(0) || 'S'}</span><div><h1>{profile.companyName || 'Supplier company profile'}</h1><p>{[profile.industry, profile.businessType, profile.postalAddress].filter(Boolean).join(' · ') || 'Company details unavailable from supplier profile'}</p></div></div><div className="supplier-profile-heading-actions"><button type="button" className="supplier-profile-upload" disabled={busy} onClick={openUpload}><LuFileUp size={11}/>Upload document</button><button type="button" className="supplier-profile-edit" disabled={loading || busy || !profile.id} onClick={() => { setForm(profile); setEditing(true); }}><LuPencil size={11}/>Edit profile</button></div></header>
    <div className="supplier-verification-banner"><strong><LuCheck size={12}/> Supplier status · {profile.status || 'Unavailable'}</strong></div>
    {notice && <p className="supplier-profile-notice" role="status">{notice}</p>}
    <div className="supplier-profile-grid">
      <InfoCard title="Company Information" icon={<LuBuilding2/>}>
        <dl><ProfileField label="Company Registered Name" value={profile.companyName || 'Not provided '}/><ProfileField label="Registration / Incorporation Number" value={profile.registrationNumber || 'Not provided'}/><ProfileField label="Date of Incorporation" value={profile.incorporationDate || 'Not provided '}/><ProfileField label="Business Type" value={profile.businessType || 'Not recorded'}/><ProfileField label="Primary Industry Sector" value={profile.industry || 'Category names are unavailable '}/></dl>
      </InfoCard>
      <InfoCard title="Contact Information" icon={<LuPhone/>}>
        <dl><ProfileField label="Authorized Liaison Person" value={profile.contactName || 'Not provided'}/><ProfileField label="Corporate Email" value={profile.email || 'Not provided'}/><ProfileField label="Active Mobile Phone Number" value={profile.phone || 'Not provided'}/><ProfileField label="Registered Business Address" value={profile.businessAddress || 'Not provided'}/><ProfileField label="Postal Address" value={profile.postalAddress || 'Not provided'}/></dl>
      </InfoCard>
      <InfoCard title="Tax & Compliance Details" icon={<LuShieldCheck/>}>
        <dl><ProfileField label="Tax Identification Number (TIN)" value={profile.taxId || 'Not provided '}/><ProfileField label="VAT Registration Number" value="Not provided"/><ProfileField label="Tax Clearance Certificate Validity" value="View Supporting Documents"/><ProfileField label="NSSF Compliance Status" value="View Supporting Documents"/><ProfileField label="Trade License Status" value="See Supporting Documents"/></dl>
      </InfoCard>
      <InfoCard title="Settlement Bank Details" icon={<LuCreditCard/>}>
        <dl><ProfileField label="Bank" value="Not provided"/><ProfileField label="Branch" value="Not provided "/><ProfileField label="Account name" value="Not provided"/><ProfileField label="Account no." value="Not provided "/></dl>
      </InfoCard>
      <InfoCard title="Sourcing Categories" icon={<LuTag/>}>
        <div className="supplier-category-tags">{profile.categories.length ? profile.categories.map((category) => <span key={category}>Category {category}</span>) : <span>Category information unavailable</span>}</div>
      </InfoCard>
    </div>
    {editing && <div className="supplier-profile-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditing(false); }}><form className="supplier-profile-modal" role="dialog" aria-modal="true" aria-labelledby="supplier-profile-modal-title" onSubmit={saveProfile}>
      <h2 id="supplier-profile-modal-title">Edit Company Profile</h2>
      {([['companyName','Registered company name'],['contactName','Authorized liaison person'],['email','Corporate email'],['phone','Mobile phone'],['businessAddress','Registered business address'],['postalCode','Postal code'],['city','City'],['country','Country']] as const).map(([key, label]) => <label key={key}>{label}<input required={!['companyName'].includes(key)} readOnly={key === 'companyName'} value={form[key]} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}/></label>)}
      <div className="supplier-profile-modal-actions"><button type="button" onClick={() => setEditing(false)} disabled={busy}>Cancel</button><button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button></div>
    </form></div>}
    {uploading && <div className="supplier-profile-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setUploading(false); }}><form className="supplier-profile-modal" role="dialog" aria-modal="true" aria-labelledby="supplier-upload-modal-title" onSubmit={(event) => void uploadDocument(event)}>
      <h2 id="supplier-upload-modal-title">Upload a document</h2>
      <label>Document type<select required value={uploadType} onChange={(event) => setUploadType(event.target.value as SupplierDocumentType | '')}><option value="" disabled>Choose a document type</option>{SUPPLIER_DOCUMENT_TYPES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>File (PDF, Word, Excel or image, up to 5 MB)<input type="file" required accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(event) => { if (!chooseFile(event.target.files?.[0])) event.target.value = ''; }}/></label>
      <label>Expiry date (if the document has one)<input type="date" value={uploadExpiry} onChange={(event) => setUploadExpiry(event.target.value)}/></label>
      {error && <p role="alert" className="supplier-profile-modal-error">{error}</p>}
      <div className="supplier-profile-modal-actions"><button type="button" onClick={() => setUploading(false)} disabled={busy}>Cancel</button><button type="submit" disabled={busy}>{busy ? 'Uploading…' : 'Upload'}</button></div>
    </form></div>}
  </section>;
}
