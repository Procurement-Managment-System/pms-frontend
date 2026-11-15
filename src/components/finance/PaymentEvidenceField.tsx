import { useRef, useState } from 'react';
import { LuFileUp, LuX } from 'react-icons/lu';
import { FinanceAlert } from './FinanceAlert.tsx';
import { FinanceRequiredIndicator } from './FinanceRequiredIndicator.tsx';

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png']);

export function PaymentEvidenceField({
  onSelect,
  resetKey,
}: {
  onSelect: (file: File | null) => void;
  resetKey: number;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [file, setFile] = useState<File | null>(null);

  function chooseFile(next: File | null) {
    if (next && !ALLOWED_TYPES.has(next.type)) {
      setError('Choose a PDF, JPG or PNG file.');
      setFile(null);
      onSelect(null);
      return;
    }
    if (next && next.size > MAX_FILE_BYTES) {
      setError('The evidence file must be 10 MB or smaller.');
      setFile(null);
      onSelect(null);
      return;
    }
    setError('');
    setFile(next);
    onSelect(next);
  }

  return (
    <div className="space-y-2">
      <label htmlFor="payment-evidence" className="block text-xs font-semibold text-muted">
        Payment evidence<FinanceRequiredIndicator />
      </label>
      <div className="rounded-lg border border-dashed border-line bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-lg bg-panel text-accent">
              <LuFileUp size={18} aria-hidden="true" />
            </span>
            <div>
              <p className="m-0 text-sm font-semibold">Upload receipt or payment advice</p>
              <p className="mb-0 mt-1 text-xs text-muted">PDF, JPG or PNG · up to 10 MB</p>
            </div>
          </div>
          <input
            key={resetKey}
            ref={inputRef}
            id="payment-evidence"
            name="evidence"
            type="file"
            required
            accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png"
            aria-describedby={error ? 'payment-evidence-error' : 'payment-evidence-help'}
            onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
            className="max-w-full text-xs"
          />
        </div>
        <p id="payment-evidence-help" className="mb-0 mt-3 text-xs text-muted">
          The uploaded document will be linked to the procurement reference above.
        </p>
        {file && (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-md border border-line bg-panel px-3 py-2">
            <span className="truncate text-xs font-medium" title={file.name}>
              {file.name}
            </span>
            <button
              type="button"
              aria-label="Remove payment evidence"
              className="rounded p-1 text-muted hover:bg-surface"
              onClick={() => {
                chooseFile(null);
                if (inputRef.current) inputRef.current.value = '';
              }}
            >
              <LuX size={15} aria-hidden="true" />
            </button>
          </div>
        )}
        {error && (
          <FinanceAlert tone="error" className="mt-2">
            <p id="payment-evidence-error" className="m-0">{error}</p>
          </FinanceAlert>
        )}
      </div>
    </div>
  );
}
