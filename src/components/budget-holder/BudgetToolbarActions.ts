export type BudgetToolbarActions = {
  refresh?: () => void;
  exportCsv?: () => void;
  refreshing?: boolean;
  exportDisabled?: boolean;
};
