export const configurationPageAreas: Record<
  string,
  'organisation' | 'budgets' | 'policies' | 'services' | 'changes' | 'access'
> = {
  'Budget setup': 'budgets',
  // Keep old bookmarks opening the consolidated budget setup workspace.
  'Cost centres': 'budgets',
  'Budget lines': 'budgets',
  Organisations: 'organisation',
  'Financial years': 'budgets',
  'Budget controls': 'budgets',
  'Procurement configuration': 'policies',
  'System settings': 'services',
  'Support & activity': 'changes',
  'Users & Permissions': 'access',
};

export function isConfigurationPage(page: string) {
  return Object.hasOwn(configurationPageAreas, page);
}

// Old history entries open the consolidated screen, never a second workflow page.
export function normalizeConfigurationPage(page: string) {
  if (page === 'Departments') return 'Organisations';
  return page === 'Workflow configuration' ? 'Procurement configuration' : page;
}
