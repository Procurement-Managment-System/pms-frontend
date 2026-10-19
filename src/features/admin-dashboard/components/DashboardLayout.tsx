import type { ReactNode } from 'react';

export interface DashboardPanels {
  filters: ReactNode;
  statistics: ReactNode;
  calendar: ReactNode;
  activity: ReactNode;
  modules: ReactNode;
  overview: ReactNode;
  users: ReactNode;
  recent: ReactNode;
  accounts: ReactNode;
  configuration: ReactNode;
}

const panelOrder: (keyof DashboardPanels)[] = [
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

/** Standard dashboard geometry. Role-specific pages supply content to these slots. */
export function DashboardLayout({ title, panels }: { title: string; panels: DashboardPanels }) {
  return (
    <div className="dashboard-page" aria-label={title}>
      <h1 className="sr-only">{title}</h1>
      <div className="dashboard-layout">
        {panelOrder.map((slot) => (
          <div className={`dashboard-slot dashboard-slot--${slot}`} key={slot}>
            {panels[slot]}
          </div>
        ))}
      </div>
    </div>
  );
}
