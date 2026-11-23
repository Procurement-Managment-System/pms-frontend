/** Public design-system entry point for pages and feature components. */
export * from './ui/index.ts';
export * from './layout/index.ts';
export { PageHeader, type PageHeaderProps } from '../components/page/PageHeader.tsx';
export {
  DashboardPanel,
  PanelLink,
  DashboardMetricCard,
  DashboardTable,
} from '../components/dashboard/index.ts';
export { dashboardContent } from './content.ts';
export { ListTable, TableToolbar, type ListTableProps } from '../components/data/ListTable.tsx';
