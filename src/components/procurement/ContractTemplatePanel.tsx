import { useEffect, useState, type ChangeEvent } from 'react';
import { request } from '../../api/client.ts';
import { formatDate } from '../../lib/format/index.ts';

type TemplateInfo = {
  template: { id: number; name: string; placeholders: string[]; uploaded_at: string; uploaded_by_name: string | null } | null;
  placeholders: { name: string; description: string }[];
};

/**
 * GreenHill's own Word contract (UAT 22 Dec, section 8). Placeholders such as
 * {{supplier_name}} are filled when a contract is downloaded for review.
 */
export function ContractTemplatePanel() {
  const [info, setInfo] = useState<TemplateInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [showFields, setShowFields] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void request<TemplateInfo>('/api/contracts/templates/', { signal: controller.signal })
      .then((value) => { if (!controller.signal.aborted) setInfo(value); })
      .catch(() => { if (!controller.signal.aborted) setError('Could not load the contract template.'); });
    return () => controller.abort();
  }, [revision]);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const body = new FormData();
    body.append('file', file);
    setBusy(true); setError(''); setMessage('');
    try {
      const saved = await request<{ name: string; placeholders: string[] }>('/api/contracts/templates/', { method: 'POST', body });
      setMessage(`${saved.name} is now the contract template. It fills ${saved.placeholders.length} placeholder${saved.placeholders.length === 1 ? '' : 's'}.`);
      setRevision((value) => value + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The template could not be uploaded.');
    } finally {
      setBusy(false);
    }
  }

  const current = info?.template;
  return (
    <section className="operations-panel" aria-label="Contract template">
      <header className="operations-panel-heading">
        <h2>Contract template</h2>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-sm font-semibold">
          {busy ? 'Uploading…' : current ? 'Replace template' : 'Upload template'}
          <input type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="sr-only" disabled={busy} onChange={(event) => void upload(event)} />
        </label>
      </header>
      <p className="m-0 text-sm text-muted">
        {current
          ? `${current.name} · uploaded ${formatDate(current.uploaded_at)}${current.uploaded_by_name ? ` by ${current.uploaded_by_name}` : ''}. Contracts download in this template.`
          : 'No GreenHill template yet: contracts download as a plain GreenHill service contract. Upload the Word (.docx) contract with placeholders to use your own.'}
      </p>
      {message && <p role="status" className="m-0 mt-2 text-sm">{message}</p>}
      {error && <p role="alert" className="m-0 mt-2 text-sm text-danger-text">{error}</p>}
      {info && (
        <button type="button" className="mt-2 text-sm font-semibold underline" onClick={() => setShowFields((value) => !value)}>
          {showFields ? 'Hide placeholders' : 'Show the placeholders you can use'}
        </button>
      )}
      {showFields && info && (
        <ul className="m-0 mt-2 grid list-none gap-1 p-0 text-sm sm:grid-cols-2">
          {info.placeholders.map((item) => (
            <li key={item.name}><code>{`{{${item.name}}}`}</code> · {item.description}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
