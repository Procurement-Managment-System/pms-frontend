import { useMemo, useState, type FormEvent } from 'react';
import { LuArrowLeft, LuChevronDown, LuEllipsisVertical, LuPlus, LuSearch, LuSend } from 'react-icons/lu';

type SupplierMessage = { id: number; sender: 'team' | 'supplier'; text: string; time: string };
type SupplierConversation = { id: string; name: string; detail: string; preview: string; time: string; unread?: number; favorite?: boolean; group?: boolean; messages: SupplierMessage[] };

const initialConversations: SupplierConversation[] = [
  {
    id: 'general-procurement', name: 'General Procurement', detail: 'Procurement team · Online',
    preview: 'We have received your quotation. Thank you.', time: '10:42 AM', unread: 2, group: true,
    messages: [
      { id: 1, sender: 'team', text: 'Hello, we have received your quotation for the ICT equipment RFQ. Thank you for submitting it.', time: '09:42 AM' },
      { id: 2, sender: 'supplier', text: 'Thank you for confirming. Could you please advise when the evaluation is expected to be completed?', time: '10:10 AM' },
      { id: 3, sender: 'team', text: 'The evaluation is in progress. We will share an update once the review is complete.', time: '10:26 AM' },
      { id: 4, sender: 'supplier', text: 'Thank you. I will keep an eye out for the update.', time: '10:42 AM' },
    ],
  },
  { id: 'central-procurement', name: 'Central Procurement', detail: 'Procurement team', preview: 'Please confirm the delivery timeline for PO #4567.', time: 'Yesterday', favorite: true, messages: [{ id: 1, sender: 'team', text: 'Please confirm the delivery timeline for PO #4567.', time: 'Yesterday, 3:16 PM' }, { id: 2, sender: 'supplier', text: 'We expect to deliver by the date stated in the order.', time: 'Yesterday, 3:40 PM' }] },
  { id: 'procurement-office', name: 'Procurement Office', detail: 'RFQ-2026-015 · Office Stationery', preview: 'Your quotation has been received.', time: 'Mon', messages: [{ id: 1, sender: 'team', text: 'Your quotation for RFQ-2026-015 has been received.', time: 'Monday, 11:02 AM' }] },
  { id: 'accounts-finance', name: 'Accounts Finance', detail: 'Accounts team', preview: 'Your invoice is queued for processing.', time: 'Fri', messages: [{ id: 1, sender: 'team', text: 'Your invoice is queued for processing. We will notify you when payment is scheduled.', time: 'Friday, 2:48 PM' }] },
];

export function SupplierMessagesPage() {
  const [conversations, setConversations] = useState(initialConversations);
  const [selectedId, setSelectedId] = useState(initialConversations[0].id);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [mobileConversationOpen, setMobileConversationOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState<'All' | 'Unread' | 'Favorites' | 'Groups'>('All');
  const [moreChatsOpen, setMoreChatsOpen] = useState(false);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newChatName, setNewChatName] = useState('');
  const selected = conversations.find((conversation) => conversation.id === selectedId) ?? conversations[0];
  const visibleConversations = useMemo(() => conversations.filter((conversation) =>
    (activeFilter === 'All' || (activeFilter === 'Unread' ? Boolean(conversation.unread) : activeFilter === 'Favorites' ? Boolean(conversation.favorite) : Boolean(conversation.group))) &&
    `${conversation.name} ${conversation.detail} ${conversation.preview}`.toLowerCase().includes(search.trim().toLowerCase())), [conversations, search, activeFilter]);

  function startChat(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = newChatName.trim();
    if (!name) return;
    const conversation: SupplierConversation = { id: `local-${Date.now()}`, name, detail: 'Procurement team', preview: 'Start a conversation', time: 'Now', messages: [] };
    setConversations((items) => [conversation, ...items]);
    setSelectedId(conversation.id);
    setNewChatName('');
    setNewChatOpen(false);
    setMobileConversationOpen(true);
  }

  function selectConversation(id: string) {
    setSelectedId(id);
    setMobileConversationOpen(true);
    setConversations((items) => items.map((item) => item.id === id ? { ...item, unread: undefined } : item));
  }

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !selected) return;
    const time = new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' }).format(new Date());
    setConversations((items) => items.map((item) => item.id === selected.id ? {
      ...item,
      preview: text,
      time: 'Now',
      messages: [...item.messages, { id: Date.now(), sender: 'supplier', text, time }],
    } : item));
    setDraft('');
  }

  return <section className="supplier-messages-page" aria-label="Supplier messages">
    <header className="supplier-messages-heading"><h1>Messages</h1><p>Communicate with the Procurement team and manage your RFQ discussions.</p></header>
    <div className={`supplier-messages-workspace ${mobileConversationOpen ? 'conversation-open' : ''}`}>
      <aside className="supplier-conversation-sidebar" aria-label="Conversations">
        <header className="supplier-chats-heading"><h2>Chats</h2><div><button type="button" aria-label="Chat options" aria-expanded={moreChatsOpen} onClick={() => setMoreChatsOpen((open) => !open)}><LuEllipsisVertical size={16}/></button><button type="button" aria-label="Start a new chat" onClick={() => { setNewChatOpen((open) => !open); setMoreChatsOpen(false); }}><LuPlus size={17}/></button></div></header>
        {moreChatsOpen && <div className="supplier-chats-menu"><button type="button" onClick={() => { setConversations((items) => items.map((item) => ({ ...item, unread: undefined }))); setMoreChatsOpen(false); }}>Mark all as read</button></div>}
        <label className="supplier-conversation-search"><LuSearch size={13}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search or start a new chat" aria-label="Search or start a new chat"/></label>
        <nav className="supplier-chat-filters" aria-label="Filter chats">{(['All','Unread','Favorites','Groups'] as const).map((filter) => <button type="button" key={filter} className={activeFilter === filter ? 'active' : ''} onClick={() => setActiveFilter(filter)}>{filter}{filter === 'Unread' && <span>{conversations.reduce((count, item) => count + (item.unread ?? 0), 0)}</span>}{filter === 'Groups' && <span>{conversations.filter((item) => item.group).length}</span>}</button>)}<button type="button" className="supplier-chat-more-filter" aria-label="More chat filters" aria-expanded={moreChatsOpen} onClick={() => setMoreChatsOpen((open) => !open)}><LuChevronDown size={12}/></button></nav>
        {newChatOpen && <form className="supplier-new-chat-form" onSubmit={startChat}><input autoFocus value={newChatName} onChange={(event) => setNewChatName(event.target.value)} placeholder="Contact or team name" aria-label="New chat contact or team name"/><button type="submit" disabled={!newChatName.trim()}>Start</button></form>}
        <div className="supplier-conversation-list">{visibleConversations.map((conversation) => <button key={conversation.id} type="button" className={`supplier-conversation-item ${selectedId === conversation.id ? 'selected' : ''}`} onClick={() => selectConversation(conversation.id)}>
          <span className="supplier-conversation-avatar">{conversation.name.split(' ').map((word) => word[0]).join('').slice(0, 2)}</span>
          <span className="supplier-conversation-summary"><span className="supplier-conversation-name">{conversation.name}</span><span className="supplier-conversation-preview">{conversation.preview}</span></span>
          <span className="supplier-conversation-meta"><time>{conversation.time}</time>{conversation.unread && <b>{conversation.unread}</b>}</span>
        </button>)}{!visibleConversations.length && <p className="supplier-conversation-empty">No conversations found.</p>}</div>
      </aside>
      <section className="supplier-conversation-panel" aria-label={selected ? `Conversation with ${selected.name}` : 'Conversation'}>
        {selected ? <>
          <header className="supplier-conversation-header"><button type="button" className="supplier-messages-back" aria-label="Back to conversations" onClick={() => setMobileConversationOpen(false)}><LuArrowLeft size={15}/></button><span className="supplier-conversation-avatar large">{selected.name.split(' ').map((word) => word[0]).join('').slice(0, 2)}</span><span><strong>{selected.name}</strong><small>{selected.detail}</small></span><button type="button" className="supplier-conversation-menu" aria-label="Conversation options">···</button></header>
          <div className="supplier-message-thread" aria-live="polite">{selected.messages.map((message) => <article key={message.id} className={`supplier-message-row ${message.sender}`}><div className="supplier-message-bubble">{message.text}<time>{message.time}</time></div></article>)}</div>
          <form className="supplier-message-composer" onSubmit={sendMessage}><input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Type a message..." aria-label="Type a message"/><button type="submit" disabled={!draft.trim()} aria-label="Send message"><LuSend size={14}/><span>Send</span></button></form>
        </> : <div className="supplier-conversation-placeholder">Select a conversation to view messages.</div>}
      </section>
    </div>
  </section>;
}
