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

/** The single dashboard structure for every role without approval capability.
 * Role screens supply panel content; geometry and styling belong to this frame.
 */
export function DashboardLayout({
  title,
  panels,
  className = '',
  showTitle = true,
  showCalendar = true,
  showOverview = true,
  tailPanelOrder = ['users', 'recent', 'accounts', 'configuration'],
}: {
  title: string;
  panels: DashboardPanels;
  className?: string;
  showTitle?: boolean;
  showCalendar?: boolean;
  showOverview?: boolean;
  tailPanelOrder?: readonly ('users' | 'recent' | 'accounts' | 'configuration')[];
}) {
  const renderPanel = (slot: keyof DashboardPanels) => (
    <div className={`dashboard-slot dashboard-slot--${slot}`} key={slot}>
      {panels[slot]}
    </div>
  );
  return (
    <div className={`dashboard-page non-approver-dashboard ${className}`} aria-label={title}>
      {showTitle && <h1 className="sr-only">{title}</h1>}
      <div className="dashboard-layout">
        <div className="dashboard-primary">
          {panels.filters != null && renderPanel('filters')}
          {(['statistics', 'activity', 'modules'] as const).map(renderPanel)}
        </div>
        {(showCalendar || showOverview) && <div className="dashboard-rail">
          {showCalendar && (
            <div className="dashboard-slot dashboard-slot--calendar">
              <Calendar />
            </div>
          )}
          {showOverview && renderPanel('overview')}
        </div>}
        {tailPanelOrder.map(renderPanel)}
      </div>
    </div>
  );
}
