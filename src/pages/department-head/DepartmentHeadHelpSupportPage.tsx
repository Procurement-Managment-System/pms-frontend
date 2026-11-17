import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  LuClock3,
  LuSave,
  LuSearch,
  LuSend,
  LuTicketCheck,
  LuX,
} from 'react-icons/lu';
import { useApiCollection } from '../../hooks/useApiCollection.ts';
import { DepartmentHeadHeader } from '../../components/layout/DepartmentHeadHeader.tsx';
import { DepartmentHeadSidebar, type DepartmentHeadNavPage } from '../../components/layout/DepartmentHeadSidebar.tsx';
import {
  type HelpSupportRequest,
  type HelpSupportDraft,
  type HelpRequestStatus,
} from '../../data/helpSupportMockData.ts';
import { readHelpDraft, writeHelpDraft } from '../../services/helpSupportStore.ts';
import type { SupportMessage } from '../../utils/supportUtils.ts';

type FormErrors = Partial<Record<'subject' | 'description' | 'draft', string>>;

const statusTone: Record<HelpRequestStatus, string> = {
  Open: 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-200',
  'In Progress': 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-200',
  Resolved: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200',
};

const cardClass = 'rounded-lg border border-line bg-panel text-content';
const panelHeadingClass = 'text-[11px] font-semibold text-content';
const panelSubheadingClass = 'mt-0.5 text-[9px] leading-relaxed text-muted';
const supportEndpointAvailable: boolean = false;

function fromApiRequest(item: SupportMessage): HelpSupportRequest {
  const status: HelpRequestStatus = item.status === 'Resolved'
    ? 'Resolved'
    : item.status.toLowerCase() === 'in progress'
      ? 'In Progress'
      : 'Open';
  const createdAt = Number.isNaN(Date.parse(item.received)) ? '' : new Date(item.received).toISOString();
  return {
    id: String(item.id),
    subject: item.title,
    category: item.category,
    description: item.message,
    status,
    createdAt,
    requester: item.reportedBy || '',
    history: [
      `Submitted · ${item.received || 'Date unavailable'}`,
      ...(item.replies ?? []).map((reply) => `Support update · ${reply}`),
    ],
  };
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Africa/Kampala' }).format(date);
}

export function DepartmentHeadHelpSupportPage({
  dark,
  toggleTheme,
  onNavigate,
}: {
  dark: boolean;
  toggleTheme: () => void;
  onNavigate: (page: DepartmentHeadNavPage) => void;
}) {
  const ticketApi = useApiCollection<SupportMessage>('/api/frontend/support-tickets/', supportEndpointAvailable);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [requests, setRequests] = useState<HelpSupportRequest[]>([]);
  const [draft, setDraft] = useState<HelpSupportDraft | null>(() => readHelpDraft());
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('General');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [notice, setNotice] = useState('');
  const [noticeTone, setNoticeTone] = useState<'info' | 'success' | 'error'>('info');
  const [submitting, setSubmitting] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<HelpSupportRequest | null>(null);
  const subjectRef = useRef<HTMLInputElement>(null);
  const requestsRef = useRef<HTMLElement>(null);
  const formRef = useRef<HTMLElement>(null);

  function showNotice(text: string, tone: 'info' | 'success' | 'error' = 'info') {
    setNotice(text);
    setNoticeTone(tone);
  }

  useEffect(() => {
    setRequests(ticketApi.records.map(fromApiRequest));
  }, [ticketApi.records]);

  useEffect(() => {
    if (!selectedRequest) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setSelectedRequest(null);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [selectedRequest]);

  const normalizedSearch = search.trim().toLowerCase();
  const visibleRequests = useMemo(
    () => requests.filter((request) => !normalizedSearch || `${request.id} ${request.subject} ${request.category} ${request.description} ${request.status}`.toLowerCase().includes(normalizedSearch)),
    [normalizedSearch, requests],
  );
  const openCount = requests.filter((item) => item.status !== 'Resolved').length;
  const resolvedCount = requests.filter((item) => item.status === 'Resolved').length;

  function navigate(page: DepartmentHeadNavPage) {
    setMobileNavOpen(false);
    if (page === 'help') return;
    onNavigate(page);
  }

  function focusSupportForm() {
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => subjectRef.current?.focus(), 150);
  }

  function scrollToRequests() {
    requestsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function resumeDraft() {
    if (!draft) return;
    setSubject(draft.subject);
    setCategory(draft.category || 'General');
    setDescription(draft.description);
    setNotice('Saved draft restored. It has not been submitted.');
    focusSupportForm();
  }

  function saveDraft() {
    if (!subject.trim() && !description.trim()) {
      setErrors({ draft: 'Add a subject or description before saving a draft.' });
      return;
    }
    const saved: HelpSupportDraft = { subject: subject.trim(), category, description: description.trim(), savedAt: new Date().toISOString() };
    if (!writeHelpDraft(saved)) {
      showNotice('Could not save the draft. Please try again.', 'error');
      return;
    }
    setDraft(saved);
    setErrors({});
    showNotice('Saved as a draft successfully.', 'success');
  }

  async function submitSupportRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: FormErrors = {};
    if (!subject.trim()) nextErrors.subject = 'Enter a subject for your request.';
    if (!description.trim()) nextErrors.description = 'Describe the issue so support can review it.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    if (submitting) return;
    if (!supportEndpointAvailable) {
      showNotice('Support requests are not available yet. Your message was not sent.', 'error');
      return;
    }

    setSubmitting(true);
    setNotice('');
    try {
      const saved = await ticketApi.save(
        { title: subject.trim(), message: description.trim(), category, campus: '' },
        { title: subject.trim(), message: description.trim(), category, campus: '' },
      );
      if (!saved) {
        showNotice('Request was not submitted. Please try again.', 'error');
        return;
      }
      const apiRequest = fromApiRequest(saved);
      setRequests((current) => [apiRequest, ...current]);
      showNotice('Submitted successfully.', 'success');
      setSubject('');
      setCategory('General');
      setDescription('');
      setErrors({});
      setDraft(null);
      writeHelpDraft(null);
    } catch {
      showNotice('Request was not submitted. Please try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={`help-support-page department-head-screen theme-${dark ? 'dark dark' : 'light'} grid h-screen min-h-0 w-full grid-cols-[200px_minmax(0,1fr)] overflow-hidden bg-surface font-sans text-content max-[760px]:grid-cols-1`}>
      <DepartmentHeadSidebar
        activePage="help"
        dark={dark}
        toggleTheme={toggleTheme}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        onNavigate={navigate}
      />
      <div className="grid h-full min-h-0 min-w-0 grid-rows-[56px_minmax(0,1fr)] overflow-hidden">
        <DepartmentHeadHeader
          showSearchIcon
          searchPlaceholder="Search by name, request ID, supplier..."
          searchValue={search}
          onSearch={setSearch}
          onOpenMenu={() => setMobileNavOpen((open) => !open)}
          onNotice={setNotice}
          onOpenProfile={() => navigate('profile')}
        />
        <main className="min-h-0 overflow-y-auto overscroll-contain bg-surface px-3 py-3.5 lg:px-4">
          <div className="mx-auto grid max-w-[1420px] gap-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="mb-1 text-[9px] text-muted">Department Head / Help &amp; Support</p>
                <h1 className="m-0 text-[17px] font-bold leading-tight text-content">Help &amp; Support</h1>
                <p className="mt-1 text-[9px] text-muted">Submit a support request and track updates returned by the support service.</p>
              </div>
              <button className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#187553] px-2.5 text-[9px] font-semibold text-white hover:bg-[#126347]" type="button" onClick={focusSupportForm}>
                <LuSend size={12} aria-hidden="true" /> New Support Request
              </button>
            </div>

            <section className="flex flex-wrap items-center gap-1.5" aria-label="Help search and shortcuts">
              <label className="flex h-8 min-w-[190px] flex-1 items-center gap-2 rounded-md border border-line bg-panel px-2 text-muted">
                <LuSearch size={13} aria-hidden="true" />
                <span className="sr-only">Search support requests</span>
                <input className="h-full min-w-0 flex-1 bg-transparent text-[9px] text-content outline-none placeholder:text-subtle" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search your support requests..." />
                {search && <button className="rounded p-1 text-muted hover:bg-table" type="button" onClick={() => setSearch('')} aria-label="Clear help search"><LuX size={12} /></button>}
              </label>
              <button className="h-8 rounded-md border border-line bg-panel px-2 text-[9px] text-content hover:bg-table" type="button" onClick={scrollToRequests}>Track Requests</button>
            </section>

            {notice && <div className={`flex items-start justify-between gap-3 rounded-md border px-2.5 py-2 text-[9px] ${noticeTone === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200' : noticeTone === 'error' ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200' : 'border-line bg-panel text-muted'}`} role={noticeTone === 'error' ? 'alert' : 'status'}><span>{notice}</span><button className="rounded p-0.5 hover:bg-table" type="button" onClick={() => setNotice('')} aria-label="Dismiss message"><LuX size={12} /></button></div>}
            {ticketApi.error && <p className="m-0 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-2 text-[9px] text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200" role="status">Support service is unavailable. Your request has not been submitted.</p>}

            <section className="grid grid-cols-2 gap-2.5" aria-label="Support summary">
              {[
                { title: 'Open Requests', value: String(openCount), icon: LuTicketCheck },
                { title: 'Resolved Requests', value: String(resolvedCount), icon: LuClock3 },
              ].map(({ title, value, icon: Icon }) => (
                <article className={`${cardClass} min-h-[66px] px-3 py-2.5`} key={title}>
                  <div className="flex items-center justify-between"><h2 className="m-0 text-[8px] font-medium text-muted">{title}</h2><Icon className="text-[#18835c]" size={12} aria-hidden="true" /></div>
                  <strong className="mt-0.5 block text-[16px] font-bold leading-none text-content">{value}</strong>
                  <p className="mt-1 text-[8px] text-muted">From support tickets returned by the service</p>
                </article>
              ))}
            </section>

            <div className="grid items-start gap-2.5 xl:grid-cols-[minmax(0,1fr)_minmax(290px,1fr)]">
              <div className="grid min-w-0 content-start gap-2.5">
                <section ref={formRef} className={`${cardClass} scroll-mt-3 p-3`} aria-labelledby="help-form-title">
                  <div className="flex items-start justify-between gap-2"><div><h2 id="help-form-title" className={`m-0 ${panelHeadingClass}`}>Submit Support Request</h2><p className={panelSubheadingClass}>Capture the details so the support team can review your issue.</p></div>{draft && <button className="shrink-0 text-[7px] font-semibold text-emerald-700 underline dark:text-emerald-300" type="button" onClick={resumeDraft}>Resume draft</button>}</div>
                  <form className="mt-2 grid gap-1.5" onSubmit={(event) => void submitSupportRequest(event)}>
                    <label className="grid gap-1 text-[7px] font-semibold text-muted">SUBJECT<input ref={subjectRef} className="h-7 rounded-md border border-line bg-panel px-2 text-[8px] font-normal text-content placeholder:text-subtle" value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Enter a clear subject" maxLength={150} aria-required="true" aria-invalid={Boolean(errors.subject)} /></label>
                    {errors.subject && <p className="m-0 text-[7px] text-red-600" role="alert">{errors.subject}</p>}
                    <label className="grid gap-1 text-[7px] font-semibold text-muted">CATEGORY<input className="h-7 rounded-md border border-line bg-panel px-2 text-[8px] font-normal text-content" value={category} onChange={(event) => setCategory(event.target.value)} placeholder="General" maxLength={80} /></label>
                    <label className="grid gap-1 text-[7px] font-semibold text-muted">DESCRIPTION<textarea className="min-h-[54px] resize-y rounded-md border border-line bg-panel px-2 py-1.5 text-[8px] font-normal text-content placeholder:text-subtle" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe the issue, the request ID, and the expected outcome." maxLength={2000} aria-required="true" aria-invalid={Boolean(errors.description)} /></label>
                    {errors.description && <p className="m-0 text-[7px] text-red-600" role="alert">{errors.description}</p>}
                    {errors.draft && <p className="m-0 text-[7px] text-red-600" role="alert">{errors.draft}</p>}
                    <div className="flex flex-wrap gap-1.5 pt-0.5"><button className="inline-flex h-7 items-center gap-1 rounded-md bg-[#187553] px-2 text-[8px] font-semibold text-white hover:bg-[#126347] disabled:cursor-wait disabled:opacity-60" type="submit" disabled={submitting}><LuSend size={10} />{submitting ? 'Submitting…' : 'Submit Request'}</button><button className="inline-flex h-7 items-center gap-1 rounded-md border border-line bg-panel px-2 text-[8px] font-medium text-content hover:bg-table" type="button" onClick={saveDraft}><LuSave size={10} />Save Draft</button></div>
                  </form>
                </section>

                <section ref={requestsRef} className={`${cardClass} scroll-mt-3 p-3`} aria-labelledby="help-track-title">
                  <div className="mb-2 flex items-start justify-between gap-2"><div><h2 id="help-track-title" className={`m-0 ${panelHeadingClass}`}>Track Requests</h2><p className={panelSubheadingClass}>Monitor the status of your open support tickets.</p></div><span className="shrink-0 rounded-full bg-emerald-50 px-2 py-1 text-[7px] font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200">{openCount} open</span></div>
                  <div className="grid gap-1">
                    {ticketApi.loading && <p className="m-0 py-2 text-[8px] text-muted">Loading support requests…</p>}
                    {visibleRequests.filter((request) => request.status !== 'Resolved').slice(0, 4).map((request) => <button className="flex w-full items-center gap-2 rounded-md border border-line bg-panel px-2 py-1.5 text-left hover:bg-table" type="button" key={request.id} onClick={() => setSelectedRequest(request)}>
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-md bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-200"><LuTicketCheck size={11} /></span>
                      <span className="min-w-0 flex-1"><strong className="block truncate text-[8px] font-semibold text-content">{request.subject}</strong><small className="block text-[7px] text-muted">{request.id} · {formatDate(request.createdAt)}</small></span>
                      <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[7px] font-medium ${statusTone[request.status]}`}>{request.status}</span>
                    </button>)}
                    {!ticketApi.loading && !visibleRequests.filter((request) => request.status !== 'Resolved').length && <p className="m-0 py-2 text-[8px] text-muted">{ticketApi.error ? 'Support request tracking is unavailable.' : 'No open support requests.'}</p>}
                    {normalizedSearch && visibleRequests.length === 0 && <button className="text-left text-[8px] font-medium text-emerald-700 underline dark:text-emerald-300" type="button" onClick={() => setSearch('')}>Clear search to see all requests</button>}
                  </div>
                </section>
              </div>
            </div>
            <footer className="flex flex-wrap items-center justify-between gap-2 pb-1 text-[8px] text-subtle"><span>GreenHill PMS · Help &amp; Support</span><span>Support information may be limited by your assigned role and permissions.</span></footer>
          </div>
        </main>
      </div>

      {selectedRequest && <div className="fixed inset-0 z-[80] grid place-items-center bg-black/45 p-3" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedRequest(null); }}>
        <section className="max-h-[min(90vh,640px)] w-full max-w-lg overflow-y-auto rounded-xl border border-line bg-panel p-4 text-content shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="help-request-details-title" onKeyDown={(event) => { if (event.key === 'Escape') setSelectedRequest(null); }}>
          <div className="flex items-start justify-between gap-3"><div><p className="m-0 text-[9px] text-muted">{selectedRequest.id} · {selectedRequest.category}</p><h2 id="help-request-details-title" className="mt-1 text-sm font-semibold">{selectedRequest.subject}</h2></div><button className="rounded-md p-1 text-muted hover:bg-table" type="button" aria-label="Close request details" onClick={() => setSelectedRequest(null)}><LuX size={16} /></button></div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[9px] text-muted"><span className={`rounded-full px-2 py-1 ${statusTone[selectedRequest.status]}`}>{selectedRequest.status}</span><span>Submitted {formatDate(selectedRequest.createdAt)}</span>{selectedRequest.requester && <span>By {selectedRequest.requester}</span>}</div>
          <p className="mt-3 whitespace-pre-wrap rounded-lg bg-surface p-3 text-[10px] leading-relaxed text-muted">{selectedRequest.description}</p>
          <h3 className="mt-4 text-[10px] font-semibold">Updates</h3><ul className="mt-2 grid gap-2 text-[9px] text-muted">{selectedRequest.history.map((item, index) => <li className="flex items-start gap-2" key={`${selectedRequest.id}-${index}`}><LuClock3 className="mt-0.5 shrink-0 text-emerald-700" size={12} />{item}</li>)}</ul>
        </section>
      </div>}

    </div>
  );
}
