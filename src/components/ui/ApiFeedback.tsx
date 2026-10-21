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
      {(loading || busy) && <p role="status">{loading ? 'Loading records…' : 'Saving changes…'}</p>}
      {error && (
        <p role="alert" className="api-error">
          {error}{' '}
          <button type="button" className="text-button" onClick={reload}>
            Retry loading
          </button>
        </p>
      )}
    </>
  );
}
