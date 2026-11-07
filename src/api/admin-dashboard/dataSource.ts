import { dashboardApi } from './dashboard.ts';

// Live dashboards never switch to fixture data, even when the backend fails.
export const dashboardDataSource = dashboardApi;
