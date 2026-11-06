export function DashboardEmptyState({
  text,
  loading = false,
}: {
  text: string;
  loading?: boolean;
}) {
  return (
    <p className="dashboard-empty-state" role={loading ? 'status' : undefined}>
      {text}
    </p>
  );
}
