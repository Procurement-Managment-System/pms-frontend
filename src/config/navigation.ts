interface NavigationItem {
  label: string;
  icon: string;
}

// Explicit mappings keep icons correct when navigation items are reordered.
export const navigation: NavigationItem[] = [
  { label: 'Users & permissions', icon: 'solar:user-id-outline' },
  { label: 'Organisations', icon: 'solar:buildings-2-outline' },
  { label: 'Procurement configuration', icon: 'solar:tuning-2-outline' },
  { label: 'Workflow configuration', icon: 'solar:routing-2-outline' },
  { label: 'System settings', icon: 'solar:settings-outline' },
  { label: 'Support & activity', icon: 'solar:help-outline' },
];
