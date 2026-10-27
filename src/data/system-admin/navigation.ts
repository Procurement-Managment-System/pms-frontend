export const configurationPageAreas: Record<
  string,
  'organisation' | 'policies' | 'workflows' | 'services' | 'changes' | 'access'
> = {
  'Configuration proposals': 'organisation',
  'Procurement configuration': 'policies',
  'Workflow configuration': 'workflows',
  'System settings': 'services',
  'Support & activity': 'changes',
  'Users & Permissions': 'access',
};

export function isConfigurationPage(page: string) {
  return Object.hasOwn(configurationPageAreas, page);
}
