import { dashboardApi } from './dashboard';
import { demoDashboardApi } from './demoDashboard';

// API mode is explicit: connection failures never silently turn into demo records.
export const dashboardDataSource =
  import.meta.env.VITE_DATA_SOURCE === 'demo' ? demoDashboardApi : dashboardApi;
