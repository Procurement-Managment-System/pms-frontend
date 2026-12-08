import { formatDateTime } from '../lib/format/index.ts';
import { useCurrentSessionUser } from '../access/CurrentSessionContext.ts';
import { readSupplierRfqSelection } from '../services/supplierRfqSelection.ts';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { LuArrowLeft, LuChevronDown, LuEllipsisVertical, LuPlus, LuSend } from 'react-icons/lu';
import { SearchInput } from '../design-system/ui/index.ts';
import { supplierPortalApi, type SupplierClarification, type SupplierRFQ } from '../api/supplierPortal.ts';

type Conversation = { id: number; name: string; detail: string; preview: string; time: string };

export function SupplierMessagesPage() {
  const owner = useCurrentSessionUser()?.id;
  const [rfqs, setRfqs] = useState<SupplierRFQ[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [clarifications, setClarifications] = useState<SupplierClarification[]>([]);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [mobileConversationOpen, setMobileConversationOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState<'All' | 'Unread' | 'Favorites' | 'Groups'>('All');
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    supplierPortalApi.rfqs(controller.signal).then((records) => {
      setRfqs(records);
      const mapped = records.map((rfq) => ({ id: rfq.invitation_id, name: rfq.title, detail: rfq.reference, preview: 'RFQ clarification questions', time: 'Open RFQ' }));
      setConversations(mapped);
      const requestedId = readSupplierRfqSelection(owner);
      setSelectedId(mapped.find((item) => item.id === requestedId)?.id ?? mapped[0]?.id ?? null);
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Unable to load RFQ discussions.');
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [owner]);

  useEffect(() => {
    if (selectedId == null) return;
    const controller = new AbortController();
    supplierPortalApi.clarifications(selectedId, controller.signal).then((items) => { if (!controller.signal.aborted) setClarifications(items); }).catch((reason: unknown) => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Unable to load RFQ questions.');
    });
    return () => controller.abort();
  }, [selectedId]);

  const selected = conversations.find((item) => item.id === selectedId) ?? null;
  const selectedRfq = rfqs.find((item) => item.invitation_id === selectedId);
  const visibleConversations = useMemo(() => conversations.filter((item) => item.name.toLowerCase().includes(search.trim().toLowerCase()) || item.detail.toLowerCase().includes(search.trim().toLowerCase())), [conversations, search]);

  function selectConversation(id: number) {
    setClarifications([]); setSelectedId(id); setMobileConversationOpen(true); setError(''); setNotice('');
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = draft.trim();
    if (!question || selectedId == null || busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const created = await supplierPortalApi.askClarification(selectedId, question);
      setClarifications((items) => [created, ...items]);
      setDraft(''); setNotice('Your question was sent to the procurement team.');
      setConversations((items) => items.map((item) => item.id === selectedId ? { ...item, preview: question, time: formatDateTime(created.asked_at) } : item));
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Your question could not be sent.'); }
    finally { setBusy(false); }
  }

  const messageItems = clarifications.flatMap((item) => [
    { key: `${item.id}-q`, sender: 'supplier' as const, text: item.question, time: item.asked_at },
    ...(item.answer ? [{ key: `${item.id}-a`, sender: 'team' as const, text: item.answer, time: item.answered_at ?? item.published_at ?? item.asked_at }] : []),
  ]).sort((a, b) => Date.parse(a.time) - Date.parse(b.time));

  return <section className="supplier-messages-page" aria-label="Supplier messages">
    <header className="supplier-messages-heading"><h1>Messages</h1><p>Ask questions about your invited RFQs and review procurement responses.</p></header>
    {error && <p role="alert" className="api-error-banner">{error}</p>}{notice && <p role="status">{notice}</p>}
    <div className={`supplier-messages-workspace ${mobileConversationOpen ? 'conversation-open' : ''}`}>
      <aside className="supplier-conversation-sidebar" aria-label="RFQ discussions">
        <header className="supplier-chats-heading"><h2>RFQs</h2><div><button type="button" aria-label="Discussion options" disabled title="Unread counts and read state are not available for RFQ clarifications"><LuEllipsisVertical size={16}/></button><button type="button" aria-label="Choose an RFQ" onClick={() => setNewChatOpen((open) => !open)}><LuPlus size={17}/></button></div></header>
        <div className="min-w-0"><SearchInput value={search} onValueChange={setSearch} placeholder="Search RFQ discussions" aria-label="Search RFQ discussions" /></div>
        <nav className="supplier-chat-filters" aria-label="Filter discussions">{(['All','Unread','Favorites','Groups'] as const).map((filter) => <button type="button" key={filter} className={activeFilter === filter ? 'active' : ''} disabled={filter !== 'All'} title={filter === 'All' ? undefined : `Filtering by ${filter.toLowerCase()} is not available yet`} onClick={() => setActiveFilter(filter)}>{filter}</button>)}<button className="supplier-chat-more-filter" type="button" aria-label="Discussion filters unavailable" disabled><LuChevronDown size={12}/></button></nav>
        {newChatOpen && <p className="supplier-conversation-empty">Choose an invited RFQ below to ask a question.</p>}
        <div className="supplier-conversation-list">{visibleConversations.map((conversation) => <button key={conversation.id} type="button" className={`supplier-conversation-item ${selectedId === conversation.id ? 'selected' : ''}`} onClick={() => selectConversation(conversation.id)}>
          <span className="supplier-conversation-avatar">RFQ</span><span className="supplier-conversation-summary"><span className="supplier-conversation-name">{conversation.name}</span><span className="supplier-conversation-preview">{conversation.detail} · {conversation.preview}</span></span>
        </button>)}{loading && <p className="supplier-conversation-empty">Loading invited RFQs…</p>}{!loading && !visibleConversations.length && !error && <p className="supplier-conversation-empty">No invited RFQs are available.</p>}</div>
      </aside>
      <section className="supplier-conversation-panel" aria-label={selected ? `RFQ discussion for ${selected.name}` : 'RFQ discussion'}>
        {selected ? <>
          <header className="supplier-conversation-header"><button type="button" className="supplier-messages-back" aria-label="Back to RFQ discussions" onClick={() => setMobileConversationOpen(false)}><LuArrowLeft size={15}/></button><span className="supplier-conversation-avatar large">RFQ</span><span><strong>{selected.name}</strong><small>{selected.detail} · Clarifications</small></span></header>
          <div className="supplier-message-thread" aria-live="polite">{messageItems.map((message) => <article key={message.key} className={`supplier-message-row ${message.sender}`}><div className="supplier-message-bubble">{message.text}<time>{formatDateTime(message.time)}</time></div></article>)}{!messageItems.length && <p className="supplier-conversation-placeholder">No clarification questions have been exchanged for this RFQ.</p>}</div>
          <form className="supplier-message-composer" onSubmit={(event) => void sendMessage(event)}><input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={selectedRfq?.effective_status === 'PUBLISHED' ? 'Ask a question about this RFQ…' : 'This RFQ is no longer open for clarification'} aria-label="Ask a question about this RFQ" disabled={busy || selectedRfq?.effective_status !== 'PUBLISHED'} maxLength={2000}/><button type="submit" disabled={!draft.trim() || busy || selectedRfq?.effective_status !== 'PUBLISHED'} aria-label="Send question"><LuSend size={14}/><span>{busy ? 'Sending…' : 'Send'}</span></button></form>
        </> : <div className="supplier-conversation-placeholder">{loading ? 'Loading RFQ discussions…' : 'Select an RFQ to view clarifications.'}</div>}
      </section>
    </div>
  </section>;
}
