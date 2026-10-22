import { useState } from 'react';
import { LuEye, LuFileText } from 'react-icons/lu';
import type { ProcurementRequest, RequestComment } from '../../types/requests.ts';

interface Props {
  request: ProcurementRequest;
  currentUser?: string;
  // Hook up to the existing comments API service when available.
  onAddComment?: (requestId: string, text: string) => Promise<void> | void;
}

export default function DocumentsComments({ request, currentUser = 'You', onAddComment }: Props) {
  // Keyed by request in the page (key={request.id}) so comments never leak between requests.
  const [comments, setComments] = useState<RequestComment[]>(request.comments);
  const [text, setText] = useState('');

  const send = async () => {
    const t = text.trim();
    if (!t) return;
    await onAddComment?.(request.id, t);
    setComments((c) => [...c, { id: crypto.randomUUID(), author: currentUser, text: t, createdAt: new Date().toISOString() }]);
    setText('');
  };

  return (
    <section className="rounded-xl border border-white/5 bg-[#161b3d] p-5 text-sm text-slate-200">
      <h2 className="mb-3 text-lg font-semibold text-white">Documents</h2>
      <ul className="space-y-2">
        {request.documents.map((d) => (
          <li key={d.id} className="flex items-center justify-between rounded-lg bg-[#0f1330] px-3 py-2">
            <span className="flex items-center gap-2"><LuFileText size={16} className="text-purple-400" />{d.fileName}</span>
            <button aria-label={`Preview ${d.fileName}`} className="text-purple-400 hover:text-purple-300"><LuEye size={16} /></button>
          </li>
        ))}
      </ul>

      <h2 className="mb-3 mt-6 text-lg font-semibold text-white">Comments</h2>
      <label htmlFor="comment" className="text-xs text-slate-400">Add a comment</label>
      <div className="mt-1 flex gap-2">
        <input
          id="comment" value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()}
          placeholder="Write your comment..."
          className="flex-1 rounded-lg border border-white/10 bg-[#0f1330] px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
        />
        <button onClick={send} className="rounded-lg bg-purple-600 px-4 py-2 font-medium text-white hover:bg-purple-500">Send</button>
      </div>
      <ul className="mt-4 space-y-3">
        {comments.map((c) => (
          <li key={c.id}>
            <p className="text-xs text-slate-400">{c.author} · {new Date(c.createdAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</p>
            <p>{c.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
