import { useState } from 'react';
import { LuArrowRight, LuBuilding2, LuCheck, LuCopy, LuFileText, LuLink, LuMail } from 'react-icons/lu';
import { request } from '../../api/client.ts';
import { supplierOnboardingLink } from '../../lib/supplierOnboardingLink.ts';
import { Button, Dialog, FormField, Input, Textarea } from '../../design-system/ui/index.ts';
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

type GeneratedLink = { email: string; name: string; url: string };

const emptyDraft: RegistrationDraft = {
  name: '', registration_number: '', tax_id: '', contact_person: '', email: '', phone: '', address: '',
};

export function SupplierRegistrationWorkspace({ onSaved }: { onSaved: () => void }) {
  const [mode, setMode] = useState<'choose' | 'manual'>('choose');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteLink, setInviteLink] = useState<GeneratedLink | null>(null);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const form = useForm(emptyDraft, {
    name: [required('Enter the company name.'), maxLength(255)],
    email: [required('Enter the supplier’s email address.'), email()],
    phone: [phone()],
  });
  const invite = useForm({ email: '', name: '' }, {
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

  function openInvite() {
    invite.reset();
    setInviteLink(null);
    setCopyStatus('idle');
    setInviteOpen(true);
  }

  function generateInviteLink(values: { email: string; name: string }) {
    const email = values.email.trim();
    const name = values.name.trim();
    setInviteLink({ email, name, url: supplierOnboardingLink(window.location.origin, email, name) });
    setCopyStatus('idle');
  }

  async function copyInviteLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('failed');
    }
  }

  // A link made for an earlier email or name is hidden once the officer edits either field.
  const currentLink = inviteLink
    && inviteLink.email === invite.values.email.trim()
    && inviteLink.name === invite.values.name.trim()
    ? inviteLink
    : null;
  const inviteMailto = currentLink
    ? `mailto:${encodeURIComponent(currentLink.email)}?subject=${encodeURIComponent('Register as a GreenHill supplier')}&body=${encodeURIComponent(
      `Hello${currentLink.name ? ` ${currentLink.name}` : ''},\n\nGreenHill Procurement invites you to register as a supplier. Open this link, confirm your email with the code we send you, and complete your company profile:\n\n${currentLink.url}\n\nThank you.`,
    )}`
    : '';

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
          <p className="mx-auto mb-4 mt-1 max-w-xs text-xs leading-5 text-muted">Create a registration link to share with the supplier. They confirm their email with a one-time code, then complete their profile.</p>
          <button type="button" onClick={openInvite} className="inline-flex w-full max-w-xs items-center justify-center gap-2 rounded-lg bg-accent px-3 py-2.5 text-xs font-semibold text-white">Invite Supplier <LuArrowRight size={14}/></button>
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


      {inviteOpen && (
        <Dialog open onClose={() => setInviteOpen(false)} size="lg" title="Invite Supplier for Registration" closeLabel="Close invitation dialog">
          <div className="grid md:grid-cols-[.8fr_1.2fr]">
            <div className="grid content-center justify-items-center bg-accent/5 p-5 text-center"><span className="grid size-14 place-items-center rounded-xl bg-accent text-white"><LuLink size={28}/></span><h4 className="mb-0 mt-3 text-sm font-bold">Registration link</h4><p className="mb-0 mt-2 max-w-xs text-[11px] leading-5 text-muted">Share this link with the supplier. When they open it, they confirm their email with a one-time code that the system emails to them, then complete their profile.</p></div>
            <form onSubmit={invite.handleSubmit(generateInviteLink)} noValidate className="grid content-start gap-3 p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField label="Supplier email" required error={invite.errors.email}><Input {...invite.field('email')} type="email" autoFocus placeholder="e.g. supplier@company.com" /></FormField>
                <FormField label="Supplier name (optional)"><Input {...invite.field('name')} placeholder="e.g. Brightline Furnishers Ltd" /></FormField>
              </div>
              {currentLink ? (
                <div className="grid gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
                  <p role="status" className="m-0 flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300"><LuCheck size={15} aria-hidden="true"/>Link ready to share</p>
                  <FormField label="Registration link" hint={copyStatus === 'failed' ? 'Copying was blocked by the browser. Select the link and copy it yourself.' : undefined}>
                    <Input readOnly value={currentLink.url} onFocus={(event) => event.currentTarget.select()} />
                  </FormField>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="m-0 max-w-sm text-[11px] leading-5 text-muted">The link doesn’t expire. The code the supplier receives is valid for 10 minutes, and they can request a new one from the same page.</p>
                    <Button size="sm" iconStart={copyStatus === 'copied' ? <LuCheck /> : <LuCopy />} onClick={() => void copyInviteLink(currentLink.url)}>{copyStatus === 'copied' ? 'Copied' : 'Copy link'}</Button>
                  </div>
                </div>
              ) : null}
              <div className="mt-1 flex flex-wrap justify-end gap-2">
                <Button variant="outline" onClick={() => setInviteOpen(false)}>{currentLink ? 'Done' : 'Cancel'}</Button>
                {currentLink
                  ? <a href={inviteMailto} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-content px-4 text-xs font-semibold text-surface no-underline"><LuMail aria-hidden="true" />Open in email app</a>
                  : <Button type="submit" iconStart={<LuLink />}>Generate Link</Button>}
              </div>
            </form>
          </div>
        </Dialog>
      )}
    </div>
  );
}
