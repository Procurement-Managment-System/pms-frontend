export const configurationPageAreas: Record<
  string,
  'organisation' | 'policies' | 'services' | 'changes' | 'access'
> = {
  Schools: 'organisation',
  Departments: 'organisation',
  Services: 'organisation',
  'Cost centres': 'organisation',
  'Budget lines': 'organisation',
  Organisations: 'organisation',
  'Financial years': 'organisation',
  'Budget controls': 'organisation',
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
  return page === 'Workflow configuration' ? 'Procurement configuration' : page;
}
