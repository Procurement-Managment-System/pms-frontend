import { useId, useState, type FormEvent } from 'react';
import { clarificationsApi, type Clarification } from '../../api/requisitions/clarifications.ts';
import { Button, Textarea } from '../../design-system/index.ts';
import { formatDateTime } from '../../lib/format/index.ts';

/** One question with its replies. Lives outside forms, so it may hold its own. */
export function ClarificationThread({
  thread,
  onChanged,
}: {
  thread: Clarification;
  onChanged: (next: Clarification) => void;
}) {
  const inputId = useId();
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!body.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      onChanged(await clarificationsApi.reply(thread.id, body.trim()));
      setBody('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not send your reply. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-3">
      <ClarificationMessages thread={thread} />
      <form className="grid gap-2" onSubmit={send}>
        <label htmlFor={inputId} className="text-sm font-semibold">
          Reply
        </label>
        <Textarea
          id={inputId}
          rows={3}
          maxLength={2000}
          value={body}
          disabled={busy}
          onChange={(event) => setBody(event.target.value)}
        />
        {error && (
          <p role="alert" className="m-0 text-sm text-danger-text">
            {error}
          </p>
        )}
        <div>
          <Button type="submit" size="sm" disabled={busy || !body.trim()}>
            {busy ? 'Sending…' : 'Send reply'}
          </Button>
        </div>
      </form>
    </div>
  );
}

export function ClarificationMessages({ thread }: { thread: Clarification }) {
  return (
    <ul className="m-0 grid list-none gap-2 p-0">
      {[thread, ...thread.replies].map((message) => (
        <li key={message.id} className="rounded-lg border border-line p-3 text-sm">
          <small className="text-muted">
            {message.author_name}
            {message.id === thread.id && ` to ${thread.team_name}`} · {formatDateTime(message.created_at)}
          </small>
          <p className="m-0 mt-1 whitespace-pre-wrap break-words">{message.body}</p>
        </li>
      ))}
    </ul>
  );
}
