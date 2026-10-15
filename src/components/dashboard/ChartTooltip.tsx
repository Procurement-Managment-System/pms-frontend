export function ChartTooltip({ label, detail }: { label: string; detail: string }) {
  return (
    <div className="dashboard-chart-tooltip dashboard-visual-tooltip" role="status">
      <strong>{label}</strong>
      <span>{detail}</span>
    </div>
  );
}
