export function DashboardFeedback({
  message,
  onRetry,
  loading = false,
  retryLabel = 'Retry',
}: {
  message: string;
  onRetry?: () => void;
  loading?: boolean;
  retryLabel?: string;
}) {
  return (
    <div className="dashboard-feedback" role={loading ? 'status' : 'alert'}>
      <span title={message}>{message}</span>
      {onRetry && (
        <button className="text-button" type="button" onClick={onRetry}>
          {retryLabel}
        </button>
      )}
    </div>
  );
}
