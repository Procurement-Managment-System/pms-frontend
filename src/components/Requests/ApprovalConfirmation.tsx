interface ApprovalConfirmationProps {
  busy: boolean;
  error?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ApprovalConfirmation({ busy, error, onConfirm, onCancel }: ApprovalConfirmationProps) {
  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/60 p-4">
      <section
        aria-labelledby="approval-confirmation-title"
        aria-modal="true"
        className="w-full max-w-md rounded-xl border border-line bg-panel p-5 text-content shadow-2xl"
        role="alertdialog"
      >
        <h3 className="text-lg font-semibold" id="approval-confirmation-title">
          Confirm approval
        </h3>
        <p className="mt-2 text-sm text-muted">
          Approving this request changes its status and advances it to the next configured workflow step.
        </p>
        {error && <p className="mt-3 text-sm text-rose-600 dark:text-rose-300" role="alert">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button
            className="rounded-lg border border-line px-4 py-2 text-sm font-semibold disabled:opacity-50"
            disabled={busy}
            onClick={onCancel}
            type="button"
          >
            Cancel
          </button>
          <button
            className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            disabled={busy}
            onClick={onConfirm}
            type="button"
          >
            {busy ? 'Approving…' : 'Confirm Approval'}
          </button>
        </div>
      </section>
    </div>
  );
}
