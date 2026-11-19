import { useEffect, useRef, useState } from 'react';
import { request } from '../../api/client.ts';
import type { RequisitionMessage } from '../../api/requisitions/requisitions.ts';
import { formatDateTime } from '../../lib/format/index.ts';

export function RequestMessages({ requestId, demoMode = false }: { requestId: number; demoMode?: boolean }) {
  const [messages, setMessages] = useState<RequisitionMessage[]>([]);
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [canMessage, setCanMessage] = useState(true);
  const inFlight = useRef(false);
  const path = `/api/requisitions/${requestId}/messages/`;
  useEffect(() => {
    if (demoMode) { setLoading(false); return; }
    const controller = new AbortController();
    request<RequisitionMessage[]>(path, { signal: controller.signal })
      .then((rows) => { if (!controller.signal.aborted) setMessages(rows); })
      .catch((reason) => { if (!controller.signal.aborted) { setCanMessage(false); setError(reason instanceof Error ? reason.message : 'Could not load messages.'); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [path, demoMode]);
  return <div id="request-messages" className="request-message-thread">
    {loading && <p className="request-detail-muted">Loading messages…</p>}
    {messages.map((message) => <article className="request-comment-entry" key={message.id}>
      <small>{message.author_name} · {formatDateTime(message.created_at)}</small>
      <p>{message.body}</p>
    </article>)}
    {error && <p role="alert">{error}</p>}
    {sent && <p role="status">Message sent.</p>}
    {canMessage && <form className="request-message-form" onSubmit={async (event) => {
      event.preventDefault();
      if (!body.trim() || inFlight.current || demoMode) return;
      inFlight.current = true; setSending(true); setSent(false); setError('');
      try {
        const message = await request<RequisitionMessage>(path, { method: 'POST', body: JSON.stringify({ body: body.trim() }) });
        setMessages((rows) => [...rows, message]); setBody(''); setSent(true);
      } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not send your message. Try again.'); }
      finally { inFlight.current = false; setSending(false); }
    }}>
      <label htmlFor="request-message-input">Add a comment or message</label>
      <textarea id="request-message-input" value={body} onChange={(event) => { setBody(event.target.value); setSent(false); }} maxLength={2000} rows={3} disabled={sending || loading || demoMode} placeholder={demoMode ? 'Messages are unavailable in the preview.' : 'Ask a question or add a comment…'} />
      <button className="request-primary-action" disabled={!body.trim() || sending || loading || demoMode} type="submit">{sending ? 'Sending…' : 'Send message'}</button>
    </form>}
  </div>;
}
