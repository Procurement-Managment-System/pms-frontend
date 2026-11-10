import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { LuBuilding2, LuCheck, LuCreditCard, LuFileUp, LuPencil, LuPhone, LuShieldCheck, LuTag } from 'react-icons/lu';

type Profile = {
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
};

const initialProfile: Profile = {
  companyName: 'ABC Supplies Ltd',
  registrationNumber: 'UG-2018-45678',
  incorporationDate: '15 Mar 2018',
  businessType: 'Private Limited Company',
  industry: 'IT Equipment & Office Supplies',
  contactName: 'James Mukasa',
  email: 'james@abcsupplies.co.ug',
  phone: '+256 700 123 456',
  businessAddress: 'Plot 42, Kampala Road, Kampala',
  postalAddress: 'P.O. Box 7897, Kampala, Uganda',
};

function InfoCard({ title, icon, children, className = '' }: { title: string; icon: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`supplier-profile-card ${className}`}><h2>{icon}{title}</h2>{children}</section>;
}

function ProfileField({ label, value, tone = '' }: { label: string; value: string; tone?: 'good' | 'neutral' | '' }) {
  return <div className="supplier-profile-field"><dt>{label}</dt><dd className={tone ? `tone-${tone}` : ''}>{value}</dd></div>;
}

export function SupplierCompanyProfilePage() {
  const [profile, setProfile] = useState(initialProfile);
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState(profile);

  function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfile(form);
    setEditing(false);
    setNotice('Company profile updated in this preview.');
  }

  return <section className="supplier-company-profile" aria-label="Supplier company profile">
    <header className="supplier-company-profile-heading"><h1>Company Profile</h1><p>Manage your company information and compliance details.</p></header>
    <div className="supplier-verification-banner"><strong><LuCheck size={12}/> {profile.companyName} is fully verified for the 2026 school cycle.</strong><div><span>✓ Company Verified</span><span>✓ Registration Verified</span><span>✓ Tax Documents Verified</span></div></div>
    {notice && <p className="supplier-profile-notice" role="status">{notice}</p>}
    <div className="supplier-profile-grid">
      <InfoCard title="Company Information" icon={<LuBuilding2/>}>
        <dl><ProfileField label="Company Registered Name" value={profile.companyName}/><ProfileField label="Registration / Incorporation Number" value={profile.registrationNumber}/><ProfileField label="Date of Incorporation" value={profile.incorporationDate}/><ProfileField label="Business Type" value={profile.businessType}/><ProfileField label="Primary Industry Sector" value={profile.industry}/></dl>
      </InfoCard>
      <InfoCard title="Contact Information" icon={<LuPhone/>}>
        <dl><ProfileField label="Authorized Liaison Person" value={profile.contactName}/><ProfileField label="Corporate Email" value={profile.email}/><ProfileField label="Active Mobile Phone Number" value={profile.phone}/><ProfileField label="Registered Business Address" value={profile.businessAddress}/><ProfileField label="Postal Address" value={profile.postalAddress}/></dl>
      </InfoCard>
      <InfoCard title="Tax & Compliance Details" icon={<LuShieldCheck/>}>
        <dl><ProfileField label="Tax Identification Number (TIN)" value="TIN-1234567890"/><ProfileField label="VAT Registration Number" value="VAT-2026-001"/><ProfileField label="Tax Clearance Certificate Validity" value="Valid until 30 Jun 2026" tone="good"/><ProfileField label="NSSF Compliance Status" value="Compliant (Active)" tone="good"/><ProfileField label="Trade License Status" value="Valid" tone="good"/></dl>
      </InfoCard>
      <InfoCard title="Registered Sourcing Categories" icon={<LuTag/>}>
        <div className="supplier-category-tags">{['IT Equipment', 'Office Supplies', 'Furniture', 'Laboratory Equipment'].map((category) => <span key={category}>{category}</span>)}</div>
      </InfoCard>
      <InfoCard title="Settlement Bank Details" icon={<LuCreditCard/>}>
        <dl><ProfileField label="Nominated Settlement Bank" value="Stanbic Bank Uganda"/><ProfileField label="Registered Account Name" value="ABC Supplies Ltd"/><ProfileField label="Account Number" value="900031482910"/><ProfileField label="Bank Branch Office" value="Kampala Main Branch"/></dl>
      </InfoCard>
      <InfoCard title="Actions & Updates" icon={<LuShieldCheck/>} className="supplier-profile-actions">
        <p>Keep your company details and compliance documents up to date to participate in procurement.</p>
        <button type="button" className="supplier-profile-edit" onClick={() => { setForm(profile); setEditing(true); }}><LuPencil size={11}/>Edit Company Profile</button>
        <button type="button" className="supplier-profile-upload" onClick={() => fileInput.current?.click()}><LuFileUp size={11}/>Upload New Compliance Doc</button>
        <input ref={fileInput} type="file" accept=".pdf,.png,.jpg,.jpeg" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) setNotice(`${file.name} selected. Document upload will be available when connected.`); event.target.value = ''; }}/>
      </InfoCard>
    </div>
    {editing && <div className="supplier-profile-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditing(false); }}><form className="supplier-profile-modal" role="dialog" aria-modal="true" aria-labelledby="supplier-profile-modal-title" onSubmit={saveProfile}>
      <h2 id="supplier-profile-modal-title">Edit Company Profile</h2>
      {([['companyName','Registered company name'],['contactName','Authorized liaison person'],['email','Corporate email'],['phone','Mobile phone'],['businessAddress','Registered business address'],['postalAddress','Postal address']] as const).map(([key, label]) => <label key={key}>{label}<input required value={form[key]} onChange={(event) => setForm((current) => ({ ...current, [key]: event.target.value }))}/></label>)}
      <div className="supplier-profile-modal-actions"><button type="button" onClick={() => setEditing(false)}>Cancel</button><button type="submit">Save profile</button></div>
    </form></div>}
  </section>;
}
