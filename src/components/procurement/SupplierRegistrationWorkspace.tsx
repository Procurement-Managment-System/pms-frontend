import { useState } from 'react';
import { LuArrowRight, LuBuilding2, LuCheck, LuFileText, LuMail, LuSend, LuX } from 'react-icons/lu';
import { request } from '../../api/client.ts';
import { Button, FormField, Input, Select, Textarea } from '../../design-system/ui/index.ts';
import { email, maxLength, phone, required, useForm } from '../../lib/forms/index.ts';

type RegistrationDraft = {
  name: string;
  registration_number: string;
  tax_id: string;
  contact_person: string;
  email: string;
  phone: string;
  address: string;
};

const INVITE_CATEGORIES = ['Office Supplies', 'ICT & Electronics', 'Furniture & Fittings', 'Food & Provisions', 'Building Materials', 'Other'];

const emptyDraft: RegistrationDraft = {
  name: '', registration_number: '', tax_id: '', contact_person: '', email: '', phone: '', address: '',
};

export function SupplierRegistrationWorkspace({ onSaved }: { onSaved: () => void }) {
  const [mode, setMode] = useState<'choose' | 'manual'>('choose');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteMessage, setInviteMessage] = useState('');
  const form = useForm(emptyDraft, {
    name: [required('Enter the company name.'), maxLength(255)],
    email: [required('Enter the supplier’s email address.'), email()],
    phone: [phone()],
  });
  const invite = useForm({ email: '', name: '', category: '' }, {
    email: [required('Enter the supplier’s email address.'), email()],
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function submitManual(draft: RegistrationDraft) {
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await request('/api/suppliers/', { method: 'POST', body: JSON.stringify(draft) });
      form.reset();
      setMode('choose');
      setSuccess('Supplier registered successfully.');
      onSaved();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to register supplier.');
    } finally {
      setBusy(false);
    }
  }

  function submitInvite() {
    setInviteMessage('Supplier invitations are not available yet. No invitation was sent.');
  }

  return (
    <div className="grid gap-3">
      <header>
        {/* <p className="m-0 text-[10px] text-muted">Procurement　›　Supplier Management　›　Registration</p> */}
        <h2 className="mb-0 mt-1 text-lg font-bold text-content">Supplier Registration</h2>
        <p className="mb-0 mt-0.5 text-xs text-muted">Add a new supplier to the system.</p>
      </header>

      {success && <div role="status" className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300"><LuCheck size={15}/>{success}</div>}
      {error && <div role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">{error}</div>}

      {mode === 'choose' && <div className="grid gap-3 md:grid-cols-2">
        <article className="rounded-xl border border-line bg-panel p-4 text-center">
          <span className="mx-auto grid size-11 place-items-center rounded-full bg-accent/15 text-accent"><LuMail size={22}/></span>
          <h3 className="mb-0 mt-3 text-sm font-bold text-content">Invite Supplier</h3>
          <p className="mx-auto mb-4 mt-1 max-w-xs text-xs leading-5 text-muted">Send a registration link to the supplier’s email. The supplier can then complete their profile.</p>
          <button type="button" onClick={() => { setInviteMessage(''); setInviteOpen(true); }} className="inline-flex w-full max-w-xs items-center justify-center gap-2 rounded-lg bg-accent px-3 py-2.5 text-xs font-semibold text-white">Invite Supplier <LuArrowRight size={14}/></button>
        </article>
        <article className="rounded-xl border border-line bg-panel p-4 text-center">
          <span className="mx-auto grid size-11 place-items-center rounded-full bg-blue-500/15 text-blue-500"><LuFileText size={22}/></span>
          <h3 className="mb-0 mt-3 text-sm font-bold text-content">Register Manually</h3>
          <p className="mx-auto mb-4 mt-1 max-w-xs text-xs leading-5 text-muted">Create the supplier profile directly in the system, including company details, contacts and documents.</p>
          <button type="button" onClick={() => setMode('manual')} className="inline-flex w-full max-w-xs items-center justify-center gap-2 rounded-lg border border-line bg-surface px-3 py-2.5 text-xs font-semibold text-content hover:border-accent">Register Manually <LuArrowRight size={14}/></button>
        </article>
      </div>}

      {mode === 'manual' && <section className="rounded-xl border border-line bg-panel p-4">
        <div className="mb-3 flex items-center gap-2"><LuBuilding2 size={16} className="text-accent"/><h3 className="m-0 text-sm font-bold text-content">Supplier details</h3></div>
        <form onSubmit={form.handleSubmit(submitManual)} noValidate className="grid gap-3 sm:grid-cols-2">
          <FormField label="Company name" required error={form.errors.name}><Input {...form.field('name')} maxLength={255} autoComplete="organization" /></FormField>
          <FormField label="Email" required error={form.errors.email}><Input {...form.field('email')} type="email" autoComplete="email" /></FormField>
          <FormField label="Contact person"><Input {...form.field('contact_person')} autoComplete="name" /></FormField>
          <FormField label="Phone" error={form.errors.phone}><Input {...form.field('phone')} type="tel" autoComplete="tel" /></FormField>
          <FormField label="Registration number"><Input {...form.field('registration_number')} /></FormField>
          <FormField label="Tax ID"><Input {...form.field('tax_id')} /></FormField>
          <FormField label="Address" className="sm:col-span-2"><Textarea {...form.field('address')} rows={2} /></FormField>
          <div className="flex gap-2 sm:col-span-2"><Button type="submit" loading={busy}>{busy ? 'Registering…' : 'Register Supplier'}</Button><Button variant="outline" onClick={() => setMode('choose')}>Cancel</Button></div>
        </form>
      </section>}

      <section className="overflow-hidden rounded-xl border border-line bg-panel">
        <header className="border-b border-line px-4 py-3"><h3 className="m-0 text-sm font-bold text-content">Recent Invitations</h3></header>
        <div className="grid min-h-20 place-items-center px-4 py-5 text-center text-xs text-muted">Invitation history is unavailable.</div>
      </section>

      {inviteOpen && <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/60 p-4 backdrop-blur-[2px]" role="presentation" onMouseDown={() => setInviteOpen(false)}>
        <section role="dialog" aria-modal="true" aria-labelledby="invite-supplier-title" onMouseDown={(event) => event.stopPropagation()} className="w-full max-w-xl overflow-hidden rounded-xl border border-line bg-panel text-content shadow-2xl">
          <header className="flex items-center justify-between border-b border-line px-4 py-3"><h3 id="invite-supplier-title" className="m-0 text-sm font-bold">Invite Supplier for Registration</h3><button type="button" aria-label="Close invitation dialog" onClick={() => setInviteOpen(false)} className="rounded p-1 text-muted hover:bg-surface hover:text-content"><LuX size={18}/></button></header>
          <div className="grid md:grid-cols-[.9fr_1.1fr]">
            <div className="grid content-center justify-items-center bg-accent/5 p-5 text-center"><span className="grid size-14 place-items-center rounded-xl bg-accent text-white"><LuMail size={30}/></span><h4 className="mb-0 mt-3 text-sm font-bold">Supplier Invitation</h4><p className="mb-0 mt-2 max-w-xs text-[11px] leading-5 text-muted">The supplier will receive an email with a secure registration link and an OTP to verify their email.</p></div>
            <form onSubmit={invite.handleSubmit(submitInvite)} noValidate className="grid content-start gap-3 p-4">
              <FormField label="Supplier email" required error={invite.errors.email}><Input {...invite.field('email')} type="email" autoFocus placeholder="e.g. supplier@company.com" /></FormField>
              <FormField label="Supplier name (optional)"><Input {...invite.field('name')} placeholder="e.g. Brightline Furnishers Ltd" /></FormField>
              <FormField label="Category (optional)"><Select {...invite.field('category')} placeholder="Select category" options={INVITE_CATEGORIES.map((category) => ({ value: category, label: category }))} /></FormField>
              {inviteMessage && <p role="alert" className="m-0 rounded-md bg-warning-bg px-2.5 py-2 text-xs text-warning-text">{inviteMessage}</p>}
              <div className="mt-1 flex justify-end gap-2"><Button variant="outline" onClick={() => setInviteOpen(false)}>Cancel</Button><Button type="submit" iconStart={<LuSend aria-hidden="true" />}>Send Invitation</Button></div>
            </form>
          </div>
        </section>
      </div>}
    </div>
  );
}
