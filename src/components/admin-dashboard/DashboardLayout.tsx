import type { ReactNode } from 'react';
import { Calendar } from './Calendar.tsx';

export interface DashboardPanels {
  filters: ReactNode;
  statistics: ReactNode;
  activity: ReactNode;
  modules: ReactNode;
  overview: ReactNode;
  users: ReactNode;
  recent: ReactNode;
  accounts: ReactNode;
  configuration: ReactNode;
}

export const dashboardPanelOrder: (keyof DashboardPanels | 'calendar')[] = [
  'filters',
  'statistics',
  'calendar',
  'activity',
  'modules',
  'overview',
  'users',
  'recent',
  'accounts',
  'configuration',
];

/** The single dashboard structure for every role without approval capability.
 * Role screens supply panel content; geometry and styling belong to this frame.
 */
export function DashboardLayout({ title, panels }: { title: string; panels: DashboardPanels }) {
  return (
    <div className="dashboard-page non-approver-dashboard" aria-label={title}>
      <h1 className="sr-only">{title}</h1>
      <div className="dashboard-layout">
        {dashboardPanelOrder.map((slot) => (
          <div className={`dashboard-slot dashboard-slot--${slot}`} key={slot}>
            {slot === 'calendar' ? <Calendar /> : panels[slot]}
          </div>
        ))}
      </div>
    </div>
  );
}
