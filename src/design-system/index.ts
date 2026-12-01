/** Public design-system entry point for pages and feature components. */
export * from './ui/index.ts';
export * from './layout/index.ts';
export { PageHeader, type PageHeaderProps } from './layout/PageHeader.tsx';
export {
  DashboardPanel,
  PanelLink,
  DashboardMetricCard,
  DashboardTable,
} from './dashboard/index.ts';
export { dashboardContent } from './content.ts';
export { ListTable, TableToolbar, type ListTableProps } from './data/ListTable.tsx';
export { DataTable, type DataTableColumn, type DataTableProps } from './data/DataTable.tsx';
