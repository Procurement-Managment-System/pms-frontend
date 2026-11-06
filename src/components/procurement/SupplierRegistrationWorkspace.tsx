import { useState } from 'react';
import { LuArrowRight, LuBuilding2, LuCheck, LuFileText, LuMail, LuSend, LuX } from 'react-icons/lu';
import { request } from '../../api/client.ts';

type RegistrationDraft = {
  name: string;
  registration_number: string;
  tax_id: string;
  contact_person: string;
  email: string;
  phone: string;
  address: string;
};

const emptyDraft: RegistrationDraft = {
  name: '', registration_number: '', tax_id: '', contact_person: '', email: '', phone: '', address: '',
};

export function SupplierRegistrationWorkspace({ onSaved }: { onSaved: () => void }) {
  const [mode, setMode] = useState<'choose' | 'manual'>('choose');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteCategory, setInviteCategory] = useState('');
  const [inviteMessage, setInviteMessage] = useState('');
  const [draft, setDraft] = useState(emptyDraft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function submitManual(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await request('/api/suppliers/', { method: 'POST', body: JSON.stringify(draft) });
      setDraft(emptyDraft);
      setMode('choose');
      setSuccess('Supplier registered successfully.');
      onSaved();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to register supplier.');
    } finally {
      setBusy(false);
    }
  }

  function submitInvite(event: React.FormEvent) {
    event.preventDefault();
    setInviteMessage('Supplier invitations are not connected to the backend yet.');
  }

  return (
    <div className="grid gap-3">
      <header>
        <p className="m-0 text-[10px] text-muted">Procurement　›　Supplier Management　›　Registration</p>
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
        <form onSubmit={submitManual} className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-xs text-muted">Company name<input required maxLength={255} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} className="rounded-lg border border-line bg-surface px-3 py-2 text-content"/></label>
          <label className="grid gap-1 text-xs text-muted">Email<input required type="email" value={draft.email} onChange={(event) => setDraft({ ...draft, email: event.target.value })} className="rounded-lg border border-line bg-surface px-3 py-2 text-content"/></label>
          <label className="grid gap-1 text-xs text-muted">Contact person<input value={draft.contact_person} onChange={(event) => setDraft({ ...draft, contact_person: event.target.value })} className="rounded-lg border border-line bg-surface px-3 py-2 text-content"/></label>
          <label className="grid gap-1 text-xs text-muted">Phone<input type="tel" value={draft.phone} onChange={(event) => setDraft({ ...draft, phone: event.target.value })} className="rounded-lg border border-line bg-surface px-3 py-2 text-content"/></label>
          <label className="grid gap-1 text-xs text-muted">Registration number<input value={draft.registration_number} onChange={(event) => setDraft({ ...draft, registration_number: event.target.value })} className="rounded-lg border border-line bg-surface px-3 py-2 text-content"/></label>
          <label className="grid gap-1 text-xs text-muted">Tax ID<input value={draft.tax_id} onChange={(event) => setDraft({ ...draft, tax_id: event.target.value })} className="rounded-lg border border-line bg-surface px-3 py-2 text-content"/></label>
          <label className="grid gap-1 text-xs text-muted sm:col-span-2">Address<textarea rows={2} value={draft.address} onChange={(event) => setDraft({ ...draft, address: event.target.value })} className="resize-y rounded-lg border border-line bg-surface px-3 py-2 text-content"/></label>
          <div className="flex gap-2 sm:col-span-2"><button type="submit" disabled={busy} className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white disabled:opacity-60">{busy ? 'Registering…' : 'Register Supplier'}</button><button type="button" onClick={() => setMode('choose')} className="rounded-lg border border-line px-4 py-2 text-xs font-semibold text-content">Cancel</button></div>
        </form>
      </section>}

      <section className="overflow-hidden rounded-xl border border-line bg-panel">
        <header className="border-b border-line px-4 py-3"><h3 className="m-0 text-sm font-bold text-content">Recent Invitations</h3></header>
        <div className="grid min-h-20 place-items-center px-4 py-5 text-center text-xs text-muted">Invitation history is unavailable because the supplier invitation service is not connected.</div>
      </section>

      {inviteOpen && <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/70 p-4 backdrop-blur-[2px]" role="presentation" onMouseDown={() => setInviteOpen(false)}>
        <section role="dialog" aria-modal="true" aria-labelledby="invite-supplier-title" onMouseDown={(event) => event.stopPropagation()} className="w-full max-w-xl overflow-hidden rounded-xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
          <header className="flex items-center justify-between border-b border-slate-700 px-4 py-3"><h3 id="invite-supplier-title" className="m-0 text-sm font-bold">Invite Supplier for Registration</h3><button type="button" aria-label="Close invitation dialog" onClick={() => setInviteOpen(false)} className="rounded p-1 text-slate-300 hover:bg-slate-800"><LuX size={18}/></button></header>
          <div className="grid md:grid-cols-[.9fr_1.1fr]">
            <div className="grid content-center justify-items-center bg-indigo-950/50 p-5 text-center"><span className="grid size-14 place-items-center rounded-xl bg-violet-600 text-white"><LuMail size={30}/></span><h4 className="mb-0 mt-3 text-sm font-bold">Supplier Invitation</h4><p className="mb-0 mt-2 max-w-xs text-[11px] leading-5 text-slate-300">The supplier will receive an email with a secure registration link and an OTP to verify their email.</p></div>
            <form onSubmit={submitInvite} className="grid content-start gap-3 p-4">
              <label className="grid gap-1 text-[11px] font-semibold">Supplier Email *<input required type="email" autoFocus value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} placeholder="e.g. supplier@company.com" className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs text-slate-100 outline-none focus:border-violet-500"/></label>
              <label className="grid gap-1 text-[11px] font-semibold">Supplier Name (Optional)<input value={inviteName} onChange={(event) => setInviteName(event.target.value)} placeholder="e.g. Brightline Furnishers Ltd" className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs text-slate-100 outline-none focus:border-violet-500"/></label>
              <label className="grid gap-1 text-[11px] font-semibold">Category (Optional)<select value={inviteCategory} onChange={(event) => setInviteCategory(event.target.value)} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs text-slate-100 outline-none focus:border-violet-500"><option value="">Select category</option><option>Office Supplies</option><option>ICT &amp; Electronics</option><option>Furniture &amp; Fittings</option><option>Food &amp; Provisions</option><option>Building Materials</option><option>Other</option></select></label>
              {inviteMessage && <p role="alert" className="m-0 rounded-md bg-amber-400/10 px-2.5 py-2 text-[10px] text-amber-200">{inviteMessage}</p>}
              <div className="mt-1 flex justify-end gap-2"><button type="button" onClick={() => setInviteOpen(false)} className="rounded-lg border border-slate-600 px-3 py-2 text-xs font-semibold text-slate-200">Cancel</button><button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950"><LuSend size={13}/>Send Invitation</button></div>
            </form>
          </div>
        </section>
      </div>}
    </div>
  );
}
