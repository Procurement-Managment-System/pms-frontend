import { AdminActivityCharts } from '../admin-dashboard/AdminActivityCharts.tsx';
import { useConfiguration } from './ConfigurationWorkspace.tsx';
import { adminDashboardSummary } from '../../utils/adminDashboardSummary.ts';

/** Admin content uses the existing configuration provider and shared chart renderers. */
export function AdminDashboardSummary({ variant }: { variant: 'module' | 'overview' }) {
  const { data, loading, error } = useConfiguration();
  const { organisation, reviews } = adminDashboardSummary(data);
  return (
    <AdminActivityCharts
      records={[]}
      points={[]}
      total={data.changes.length}
      variant={variant}
      title={variant === 'module' ? 'Organisation structure' : 'Configuration review status'}
      metricLabel={variant === 'module' ? 'configured records' : 'Change requests'}
      groupsOverride={organisation}
      barsOverride={reviews}
      dataUnavailable={loading || Boolean(error)}
      unavailableMessage={loading ? 'Loading configuration…' : 'Configuration data could not be loaded.'}
    />
  );
}
