import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  LuCalendarDays,
  LuCheck,
  LuChevronDown,
  LuChevronUp,
  LuClock3,
  LuFileText,
  LuMail,
  LuMessageSquareText,
  LuPhone,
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
  demoHelpRequests,
  helpContactChannels,
  helpFaqs,
  helpRequestCategories,
  helpTopics,
  type HelpFaq,
  type HelpSupportRequest,
  type HelpSupportDraft,
  type HelpRequestStatus,
  type HelpTopic,
} from '../../data/helpSupportMockData.ts';
import { readHelpDraft, readHelpRequests, saveCallbackRequest, writeHelpDraft, writeHelpRequests } from '../../services/helpSupportStore.ts';
import type { SupportMessage } from '../../utils/supportUtils.ts';

type ContactAction = 'message' | 'phone' | 'email' | 'callback';
type FormErrors = Partial<Record<'subject' | 'description' | 'draft', string>>;

const statusTone: Record<HelpRequestStatus, string> = {
  Open: 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-200',
  'In Progress': 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-200',
  'Awaiting Response': 'bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-200',
  Resolved: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200',
  Closed: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
};

const cardClass = 'rounded-lg border border-line bg-panel text-content';
const panelHeadingClass = 'text-[11px] font-semibold text-content';
const panelSubheadingClass = 'mt-0.5 text-[9px] leading-relaxed text-muted';

function mergeRequests(...groups: HelpSupportRequest[][]) {
  const result = new Map<string, HelpSupportRequest>();
  for (const request of groups.flat()) result.set(request.id, request);
  return [...result.values()].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

function fromApiRequest(item: SupportMessage): HelpSupportRequest {
  const status: HelpRequestStatus = item.status === 'Resolved'
    ? 'Resolved'
    : item.status === 'In progress'
      ? 'In Progress'
      : 'Open';
  const createdAt = Number.isNaN(Date.parse(item.received)) ? new Date().toISOString() : new Date(item.received).toISOString();
  return {
    id: String(item.id),
    subject: item.title,
    category: item.category,
    description: item.message,
    status,
    createdAt,
    requester: item.reportedBy || 'Angella Tendo',
    history: [
      `Submitted · ${item.received || 'Date unavailable'}`,
      ...(item.replies ?? []).map((reply) => `Support update · ${reply}`),
    ],
    source: 'api',
  };
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Africa/Kampala' }).format(date);
}

function topicMatches(topic: HelpTopic, query: string) {
  return `${topic.title} ${topic.resources} ${topic.badge} ${topic.details.join(' ')}`.toLowerCase().includes(query);
}

function faqMatches(faq: HelpFaq, query: string) {
  return `${faq.question} ${faq.answer}`.toLowerCase().includes(query);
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
  const ticketApi = useApiCollection<SupportMessage>('/api/frontend/support-tickets/');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [requests, setRequests] = useState<HelpSupportRequest[]>(() => {
    const localRequests = readHelpRequests();
    return mergeRequests(demoHelpRequests, localRequests);
  });
  const [draft, setDraft] = useState<HelpSupportDraft | null>(() => readHelpDraft());
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState(helpRequestCategories[0]);
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [expandedFaq, setExpandedFaq] = useState<string | null>(null);
  const [selectedTopic, setSelectedTopic] = useState<HelpTopic | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<HelpSupportRequest | null>(null);
  const [contactAction, setContactAction] = useState<ContactAction | null>(null);
  const [callbackDate, setCallbackDate] = useState('');
  const [callbackTime, setCallbackTime] = useState('');
  const [callbackMessage, setCallbackMessage] = useState('');
  const subjectRef = useRef<HTMLInputElement>(null);
  const topicsRef = useRef<HTMLElement>(null);
  const faqRef = useRef<HTMLElement>(null);
  const requestsRef = useRef<HTMLElement>(null);
  const formRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!ticketApi.records.length) return;
    const apiRequests = ticketApi.records.map(fromApiRequest);
    setRequests((current) => mergeRequests(current, apiRequests));
  }, [ticketApi.records]);

  useEffect(() => writeHelpRequests(requests), [requests]);

  useEffect(() => {
    if (!selectedRequest && !contactAction) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setSelectedRequest(null);
      setContactAction(null);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [selectedRequest, contactAction]);

  const normalizedSearch = search.trim().toLowerCase();
  const visibleTopics = useMemo(
    () => helpTopics.filter((topic) => !normalizedSearch || topicMatches(topic, normalizedSearch)),
    [normalizedSearch],
  );
  const visibleFaqs = useMemo(
    () => helpFaqs.filter((faq) => !normalizedSearch || faqMatches(faq, normalizedSearch)),
    [normalizedSearch],
  );
  const visibleRequests = useMemo(
    () => requests.filter((request) => !normalizedSearch || `${request.id} ${request.subject} ${request.category} ${request.description} ${request.status}`.toLowerCase().includes(normalizedSearch)),
    [normalizedSearch, requests],
  );
  const openCount = requests.filter((item) => !['Resolved', 'Closed'].includes(item.status)).length;
  const awaitingCount = requests.filter((item) => item.status === 'Awaiting Response').length;

  function navigate(page: DepartmentHeadNavPage) {
    setMobileNavOpen(false);
    if (page === 'help') return;
    if (page === 'profile') {
      setNotice('Profile settings are not available from this preview.');
      return;
    }
    onNavigate(page);
  }

  function focusSupportForm() {
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => subjectRef.current?.focus(), 150);
  }

  function scrollTo(section: 'topics' | 'faq' | 'requests') {
    const target = section === 'topics' ? topicsRef.current : section === 'faq' ? faqRef.current : requestsRef.current;
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function resumeDraft() {
    if (!draft) return;
    setSubject(draft.subject);
    setCategory(draft.category || helpRequestCategories[0]);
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
    writeHelpDraft(saved);
    setDraft(saved);
    setErrors({});
    setNotice('Draft saved in this browser. It is not a submitted support request.');
  }

  async function submitSupportRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: FormErrors = {};
    if (!subject.trim()) nextErrors.subject = 'Enter a subject for your request.';
    if (!description.trim()) nextErrors.description = 'Describe the issue so support can review it.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    if (submitting) return;

    setSubmitting(true);
    setNotice('');
    const createdAt = new Date().toISOString();
    const localRequest: HelpSupportRequest = {
      id: `GH-SUP-${String(Date.now()).slice(-6)}`,
      subject: subject.trim(),
      category,
      description: description.trim(),
      status: 'Open',
      createdAt,
      requester: 'Angella Tendo',
      history: [`Submitted · ${formatDate(createdAt)}`],
      source: 'demo',
    };

    try {
      const saved = await ticketApi.save(
        { title: localRequest.subject, message: localRequest.description, category, campus: 'Unassigned', reportedBy: localRequest.requester, received: createdAt, status: 'Open' },
        { title: localRequest.subject, message: localRequest.description, category, campus: 'Unassigned' },
      );
      if (saved) {
        const apiRequest = fromApiRequest(saved);
        setRequests((current) => mergeRequests(current, [apiRequest]));
        setNotice(`Support request ${apiRequest.id} was submitted.`);
      } else {
        setRequests((current) => mergeRequests(current, [localRequest]));
        setNotice(`The support service is unavailable. Request ${localRequest.id} was saved in this browser demo.`);
      }
      setSubject('');
      setCategory(helpRequestCategories[0]);
      setDescription('');
      setErrors({});
      setDraft(null);
      writeHelpDraft(null);
    } finally {
      setSubmitting(false);
    }
  }

  function openContact(action: ContactAction) {
    if (action === 'message') {
      setNotice('Use the support request form to send a message to the support team.');
      focusSupportForm();
      return;
    }
    setContactAction(action);
    setCallbackMessage('');
  }

  function submitCallback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!callbackDate || !callbackTime) return;
    saveCallbackRequest(callbackDate, callbackTime);
    setCallbackMessage(`Callback preference saved in this browser demo for ${callbackDate} at ${callbackTime}. No call has been scheduled.`);
    setCallbackDate('');
    setCallbackTime('');
  }

  function addTopicToSearch(topic: HelpTopic) {
    setSelectedTopic(topic);
  }

  const contactIcons = {
    message: LuMessageSquareText,
    phone: LuPhone,
    email: LuMail,
    callback: LuCalendarDays,
  };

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
          onOpenProfile={() => setNotice('Profile settings are not available from this preview.')}
        />
        <main className="min-h-0 overflow-y-auto overscroll-contain bg-surface px-3 py-3.5 lg:px-5">
          <div className="mx-auto grid max-w-[1420px] gap-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="mb-1 text-[9px] text-muted">Department Head / Help &amp; Support</p>
                <h1 className="m-0 text-[17px] font-bold leading-tight text-content">Help &amp; Support</h1>
                <p className="mt-1 text-[9px] text-muted">Search guidance, browse budget-holder topics, review FAQs, and contact support from one workspace.</p>
              </div>
              <button className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#187553] px-2.5 text-[9px] font-semibold text-white hover:bg-[#126347]" type="button" onClick={focusSupportForm}>
                <LuSend size={12} aria-hidden="true" /> New Support Request
              </button>
            </div>

            <section className="flex flex-wrap items-center gap-1.5" aria-label="Help search and shortcuts">
              <label className="flex h-8 min-w-[190px] flex-1 items-center gap-2 rounded-md border border-line bg-panel px-2 text-muted">
                <LuSearch size={13} aria-hidden="true" />
                <span className="sr-only">Search help content</span>
                <input className="h-full min-w-0 flex-1 bg-transparent text-[9px] text-content outline-none placeholder:text-subtle" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search help articles, budget rules, approvals..." />
                {search && <button className="rounded p-1 text-muted hover:bg-table" type="button" onClick={() => setSearch('')} aria-label="Clear help search"><LuX size={12} /></button>}
              </label>
              <button className="h-8 rounded-md border border-line bg-panel px-2 text-[9px] text-content hover:bg-table" type="button" onClick={() => scrollTo('topics')}>Browse Topics</button>
              <button className="h-8 rounded-md border border-line bg-panel px-2 text-[9px] text-content hover:bg-table" type="button" onClick={() => scrollTo('faq')}>View FAQs</button>
              <button className="h-8 rounded-md border border-line bg-panel px-2 text-[9px] text-content hover:bg-table" type="button" onClick={() => scrollTo('requests')}>Track Requests</button>
            </section>

            {notice && <div className="flex items-start justify-between gap-3 rounded-md border border-line bg-panel px-2.5 py-2 text-[9px] text-muted" role="status"><span>{notice}</span><button className="rounded p-0.5 hover:bg-table" type="button" onClick={() => setNotice('')} aria-label="Dismiss message"><LuX size={12} /></button></div>}
            {ticketApi.error && <p className="m-0 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-2 text-[9px] text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200" role="status">Support service is not connected right now. Existing demonstration requests remain available, and new requests can be saved in this browser demo.</p>}

            <section className="grid grid-cols-2 gap-2.5 xl:grid-cols-4" aria-label="Support summary">
              {[
                { title: 'Open Requests', value: String(openCount), detail: `${awaitingCount} awaiting response`, icon: LuTicketCheck },
                { title: 'Avg First Response', value: '2h 15m', detail: 'Business hours only', icon: LuClock3 },
                { title: 'Resolved This Month', value: '12', detail: '9 budget-related issues', icon: LuCheck },
                { title: 'Knowledge Base', value: '24', detail: 'Budget-holder articles', icon: LuFileText },
              ].map(({ title, value, detail, icon: Icon }) => (
                <article className={`${cardClass} min-h-[66px] px-3 py-2.5`} key={title}>
                  <div className="flex items-center justify-between"><h2 className="m-0 text-[8px] font-medium text-muted">{title}</h2><Icon className="text-[#18835c]" size={12} aria-hidden="true" /></div>
                  <strong className="mt-0.5 block text-[16px] font-bold leading-none text-content">{value}</strong>
                  <p className="mt-1 text-[8px] text-muted">{detail}</p>
                </article>
              ))}
            </section>

            <div className="grid items-start gap-2.5 xl:grid-cols-[minmax(0,1.45fr)_minmax(290px,1fr)]">
              <div className="grid min-w-0 content-start gap-2.5">
                <section ref={topicsRef} className={`${cardClass} scroll-mt-3 p-3`} aria-labelledby="help-topics-title">
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <div><h2 id="help-topics-title" className={`m-0 ${panelHeadingClass}`}>Common Budget-Holder Topics</h2><p className={panelSubheadingClass}>Start with frequently reviewed guidance for approvals, budgets and procurement.</p></div>
                    <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-1 text-[7px] font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200">Updated today</span>
                  </div>
                  <div className="grid gap-1">
                    {visibleTopics.map((topic, index) => (
                      <button className="flex w-full items-center gap-2 rounded-md border border-line bg-panel px-2 py-1.5 text-left hover:bg-table" type="button" key={topic.id} onClick={() => addTopicToSearch(topic)} aria-expanded={selectedTopic?.id === topic.id}>
                        <span className="flex size-5 shrink-0 items-center justify-center rounded-md bg-emerald-50 text-[8px] font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-200">{String(index + 1).padStart(2, '0')}</span>
                        <span className="min-w-0 flex-1"><strong className="block truncate text-[9px] font-semibold text-content">{topic.title}</strong><small className="block text-[7px] text-muted">{topic.resources}</small></span>
                        <span className="shrink-0 rounded-full bg-table px-1.5 py-0.5 text-[7px] text-muted">{topic.badge}</span>
                      </button>
                    ))}
                    {!visibleTopics.length && <p className="m-0 px-2 py-3 text-[9px] text-muted">No topics match this search.</p>}
                  </div>
                  {selectedTopic && <div className="mt-2 rounded-md border border-line bg-surface p-3">
                    <div className="flex items-start justify-between gap-2"><div><h3 className="m-0 text-[10px] font-semibold">{selectedTopic.title}</h3><p className="mt-0.5 text-[8px] text-muted">Demonstration guidance · verify against current approved procedures.</p></div><button type="button" className="rounded p-1 text-muted hover:bg-table" aria-label="Close topic details" onClick={() => setSelectedTopic(null)}><LuX size={13} /></button></div>
                    <ul className="mt-2 grid gap-1.5 pl-4 text-[9px] leading-relaxed text-muted">{selectedTopic.details.map((detail) => <li key={detail}>{detail}</li>)}</ul>
                  </div>}
                </section>

                <section ref={faqRef} className={`${cardClass} scroll-mt-3 p-3`} aria-labelledby="help-faq-title">
                  <div className="mb-2 flex items-start justify-between gap-2"><div><h2 id="help-faq-title" className={`m-0 ${panelHeadingClass}`}>Frequently Asked Questions</h2><p className={panelSubheadingClass}>Quick answers before opening a support ticket.</p></div><span className="shrink-0 rounded-full bg-emerald-50 px-2 py-1 text-[7px] font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200">{visibleFaqs.length} FAQs</span></div>
                  <div className="divide-y divide-line">
                    {visibleFaqs.map((faq) => <div key={faq.id}>
                      <button className="flex w-full items-center justify-between gap-2 py-2 text-left text-[9px] font-medium text-content" type="button" aria-expanded={expandedFaq === faq.id} aria-controls={`help-faq-${faq.id}`} onClick={() => setExpandedFaq((current) => current === faq.id ? null : faq.id)}><span>{faq.question}</span>{expandedFaq === faq.id ? <LuChevronUp className="shrink-0 text-emerald-700" size={13} /> : <LuChevronDown className="shrink-0 text-emerald-700" size={13} />}</button>
                      {expandedFaq === faq.id && <p id={`help-faq-${faq.id}`} className="pb-2 text-[8px] leading-relaxed text-muted">{faq.answer} <span className="italic">(Demonstration guidance.)</span></p>}
                    </div>)}
                    {!visibleFaqs.length && <p className="m-0 py-3 text-[9px] text-muted">No FAQs match this search.</p>}
                  </div>
                </section>
              </div>

              <div className="grid min-w-0 content-start gap-2.5">
                <section className={`${cardClass} p-3`} aria-labelledby="help-channels-title">
                  <h2 id="help-channels-title" className={`m-0 ${panelHeadingClass}`}>Contact Channels</h2><p className={panelSubheadingClass}>Choose the fastest way to reach support.</p>
                  <div className="mt-2 grid gap-1">
                    {helpContactChannels.map((channel, index) => {
                      const Icon = contactIcons[channel.icon];
                      return <button className="flex items-center gap-2 rounded-md border border-line bg-panel px-2 py-1.5 text-left hover:bg-table" type="button" key={channel.id} onClick={() => openContact(channel.id)}>
                        <span className={`flex size-5 shrink-0 items-center justify-center rounded-md ${index % 2 ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-200' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200'}`}><Icon size={12} aria-hidden="true" /></span>
                        <span className="min-w-0 flex-1"><strong className="block text-[8px] font-semibold text-content">{channel.title}</strong><small className="block truncate text-[7px] text-muted">{channel.description}</small></span>
                        <span className="rounded-full bg-table px-1.5 py-0.5 text-[7px] text-muted">{channel.response}</span>
                      </button>;
                    })}
                  </div>
                </section>

                <section ref={formRef} className={`${cardClass} scroll-mt-3 p-3`} aria-labelledby="help-form-title">
                  <div className="flex items-start justify-between gap-2"><div><h2 id="help-form-title" className={`m-0 ${panelHeadingClass}`}>Submit Support Request</h2><p className={panelSubheadingClass}>Capture the details so the support team can review your issue.</p></div>{draft && <button className="shrink-0 text-[7px] font-semibold text-emerald-700 underline dark:text-emerald-300" type="button" onClick={resumeDraft}>Resume draft</button>}</div>
                  <form className="mt-2 grid gap-1.5" onSubmit={(event) => void submitSupportRequest(event)}>
                    <label className="grid gap-1 text-[7px] font-semibold text-muted">SUBJECT<input ref={subjectRef} className="h-7 rounded-md border border-line bg-panel px-2 text-[8px] font-normal text-content placeholder:text-subtle" value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Enter a clear subject" maxLength={150} aria-required="true" aria-invalid={Boolean(errors.subject)} /></label>
                    {errors.subject && <p className="m-0 text-[7px] text-red-600" role="alert">{errors.subject}</p>}
                    <label className="grid gap-1 text-[7px] font-semibold text-muted">CATEGORY<select className="h-7 rounded-md border border-line bg-panel px-2 text-[8px] font-normal text-content" value={category} onChange={(event) => setCategory(event.target.value)}>{helpRequestCategories.map((item) => <option key={item}>{item}</option>)}</select></label>
                    <label className="grid gap-1 text-[7px] font-semibold text-muted">DESCRIPTION<textarea className="min-h-[54px] resize-y rounded-md border border-line bg-panel px-2 py-1.5 text-[8px] font-normal text-content placeholder:text-subtle" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe the issue, the request ID, and the expected outcome." maxLength={2000} aria-required="true" aria-invalid={Boolean(errors.description)} /></label>
                    {errors.description && <p className="m-0 text-[7px] text-red-600" role="alert">{errors.description}</p>}
                    {errors.draft && <p className="m-0 text-[7px] text-red-600" role="alert">{errors.draft}</p>}
                    <div className="flex flex-wrap gap-1.5 pt-0.5"><button className="inline-flex h-7 items-center gap-1 rounded-md bg-[#187553] px-2 text-[8px] font-semibold text-white hover:bg-[#126347] disabled:cursor-wait disabled:opacity-60" type="submit" disabled={submitting}><LuSend size={10} />{submitting ? 'Submitting…' : 'Submit Request'}</button><button className="inline-flex h-7 items-center gap-1 rounded-md border border-line bg-panel px-2 text-[8px] font-medium text-content hover:bg-table" type="button" onClick={saveDraft}><LuSave size={10} />Save Draft</button></div>
                  </form>
                </section>

                <section ref={requestsRef} className={`${cardClass} scroll-mt-3 p-3`} aria-labelledby="help-track-title">
                  <div className="mb-2 flex items-start justify-between gap-2"><div><h2 id="help-track-title" className={`m-0 ${panelHeadingClass}`}>Track Requests</h2><p className={panelSubheadingClass}>Monitor the status of your open support tickets.</p></div><span className="shrink-0 rounded-full bg-emerald-50 px-2 py-1 text-[7px] font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200">{openCount} open</span></div>
                  <div className="grid gap-1">
                    {visibleRequests.filter((request) => !['Resolved', 'Closed'].includes(request.status)).slice(0, 4).map((request) => <button className="flex w-full items-center gap-2 rounded-md border border-line bg-panel px-2 py-1.5 text-left hover:bg-table" type="button" key={request.id} onClick={() => setSelectedRequest(request)}>
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-md bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-200"><LuTicketCheck size={11} /></span>
                      <span className="min-w-0 flex-1"><strong className="block truncate text-[8px] font-semibold text-content">{request.subject}</strong><small className="block text-[7px] text-muted">{request.id} · {formatDate(request.createdAt)}</small></span>
                      <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[7px] font-medium ${statusTone[request.status]}`}>{request.status}</span>
                    </button>)}
                    {!visibleRequests.filter((request) => !['Resolved', 'Closed'].includes(request.status)).length && <p className="m-0 py-2 text-[8px] text-muted">{normalizedSearch ? 'No open requests match this search.' : 'No open requests to display.'}</p>}
                    {normalizedSearch && visibleRequests.length === 0 && <button className="text-left text-[8px] font-medium text-emerald-700 underline dark:text-emerald-300" type="button" onClick={() => setSearch('')}>Clear search to see all requests</button>}
                  </div>
                </section>
              </div>
            </div>
            <footer className="flex flex-wrap items-center justify-between gap-2 pb-1 text-[8px] text-subtle"><span>GreenHill PMS · Help &amp; Support · Demonstration guidance and data</span><span>Support information may be limited by your assigned role and permissions.</span></footer>
          </div>
        </main>
      </div>

      {selectedRequest && <div className="fixed inset-0 z-[80] grid place-items-center bg-black/45 p-3" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedRequest(null); }}>
        <section className="max-h-[min(90vh,640px)] w-full max-w-lg overflow-y-auto rounded-xl border border-line bg-panel p-4 text-content shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="help-request-details-title" onKeyDown={(event) => { if (event.key === 'Escape') setSelectedRequest(null); }}>
          <div className="flex items-start justify-between gap-3"><div><p className="m-0 text-[9px] text-muted">{selectedRequest.id} · {selectedRequest.category}</p><h2 id="help-request-details-title" className="mt-1 text-sm font-semibold">{selectedRequest.subject}</h2></div><button className="rounded-md p-1 text-muted hover:bg-table" type="button" aria-label="Close request details" onClick={() => setSelectedRequest(null)}><LuX size={16} /></button></div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[9px] text-muted"><span className={`rounded-full px-2 py-1 ${statusTone[selectedRequest.status]}`}>{selectedRequest.status}</span><span>Submitted {formatDate(selectedRequest.createdAt)}</span><span>By {selectedRequest.requester}</span></div>
          <p className="mt-3 whitespace-pre-wrap rounded-lg bg-surface p-3 text-[10px] leading-relaxed text-muted">{selectedRequest.description}</p>
          <h3 className="mt-4 text-[10px] font-semibold">Updates</h3><ul className="mt-2 grid gap-2 text-[9px] text-muted">{selectedRequest.history.map((item, index) => <li className="flex items-start gap-2" key={`${selectedRequest.id}-${index}`}><LuClock3 className="mt-0.5 shrink-0 text-emerald-700" size={12} />{item}</li>)}</ul>
          {selectedRequest.source === 'demo' && <p className="mt-4 text-[8px] italic text-subtle">Demonstration request stored in this browser.</p>}
        </section>
      </div>}

      {contactAction && <div className="fixed inset-0 z-[80] grid place-items-center bg-black/45 p-3" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setContactAction(null); }}>
        <section className="w-full max-w-md rounded-xl border border-line bg-panel p-4 text-content shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="contact-action-title" onKeyDown={(event) => { if (event.key === 'Escape') setContactAction(null); }}>
          <div className="flex items-start justify-between gap-3"><div><p className="m-0 text-[9px] text-muted">Contact Channels</p><h2 id="contact-action-title" className="mt-1 text-sm font-semibold">{helpContactChannels.find((channel) => channel.id === contactAction)?.title}</h2></div><button className="rounded-md p-1 text-muted hover:bg-table" type="button" aria-label="Close contact panel" onClick={() => setContactAction(null)}><LuX size={16} /></button></div>
          {contactAction === 'phone' && <div className="mt-3 rounded-lg bg-surface p-3 text-[10px] text-muted"><p className="m-0 flex items-center gap-2 font-semibold text-content"><LuPhone size={14} />No support phone number is configured.</p><p className="mt-2">This demonstration workspace has no verified phone contact. Submit a support request instead.</p><button className="mt-2 rounded-md bg-[#187553] px-3 py-2 text-[9px] font-semibold text-white" type="button" onClick={() => { setContactAction(null); focusSupportForm(); }}>Open support form</button></div>}
          {contactAction === 'email' && <div className="mt-3 rounded-lg bg-surface p-3 text-[10px] text-muted"><p className="m-0 flex items-center gap-2 font-semibold text-content"><LuMail size={14} />No support email is configured.</p><p className="mt-2">An email address has not been provided for this workspace. Use the support request form to record your issue.</p><button className="mt-2 rounded-md bg-[#187553] px-3 py-2 text-[9px] font-semibold text-white" type="button" onClick={() => { setContactAction(null); focusSupportForm(); }}>Open support form</button></div>}
          {contactAction === 'callback' && <form className="mt-3 grid gap-3" onSubmit={submitCallback}><p className="m-0 text-[9px] leading-relaxed text-muted">Save a callback preference for this browser demo. This does not book a real call.</p><label className="grid gap-1 text-[9px] font-medium">Preferred date<input className="h-9 rounded-md border border-line bg-panel px-2 text-[10px]" type="date" min={new Date().toISOString().slice(0, 10)} value={callbackDate} onChange={(event) => setCallbackDate(event.target.value)} required /></label><label className="grid gap-1 text-[9px] font-medium">Preferred time<input className="h-9 rounded-md border border-line bg-panel px-2 text-[10px]" type="time" value={callbackTime} onChange={(event) => setCallbackTime(event.target.value)} required /></label><div className="flex justify-end gap-2"><button className="rounded-md border border-line px-3 py-2 text-[9px]" type="button" onClick={() => setContactAction(null)}>Cancel</button><button className="rounded-md bg-[#187553] px-3 py-2 text-[9px] font-semibold text-white" type="submit">Save preference</button></div>{callbackMessage && <p className="m-0 rounded-md bg-emerald-50 p-2 text-[9px] text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200" role="status">{callbackMessage}</p>}</form>}
        </section>
      </div>}
    </div>
  );
}
