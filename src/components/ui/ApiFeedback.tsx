import { InlineAlert } from '../../design-system/index.ts';

export function ApiFeedback({
  loading,
  busy,
  error,
  reload,
}: {
  loading: boolean;
  busy: boolean;
  error: string;
  reload: () => void;
}) {
  return (
    <>
      {(loading || busy) && (
        <InlineAlert tone="progress">
          {loading ? 'Loading records…' : 'Saving changes…'}
        </InlineAlert>
      )}
      {error && (
        <InlineAlert tone="error">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{error}</span>
            <button type="button" className="font-semibold underline" onClick={reload}>
              Retry loading
            </button>
          </div>
        </InlineAlert>
      )}
    </>
  );
}
