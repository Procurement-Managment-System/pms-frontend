import {
  LuBuilding2,
  LuLifeBuoy,
  LuSettings,
  LuSlidersHorizontal,
  LuUserRoundCog,
  LuWorkflow,
  LuChartNoAxesCombined,
} from 'react-icons/lu';
import type { IconType } from 'react-icons';

export interface NavigationItem {
  label: string;
  icon: IconType;
}

export const navigation: NavigationItem[] = [
  { label: 'Users & Permissions', icon: LuUserRoundCog },
  { label: 'Organisations', icon: LuBuilding2 },
  { label: 'Procurement configuration', icon: LuSlidersHorizontal },
  { label: 'Workflow configuration', icon: LuWorkflow },
  { label: 'System settings', icon: LuSettings },
  { label: 'Support & activity', icon: LuLifeBuoy },
  { label: 'Reports', icon: LuChartNoAxesCombined },
];

// Account access is supplied by the authenticated user, not by duplicating sidebars.
export function navigationForAccess(allowedPages?: readonly string[]): NavigationItem[] {
  return allowedPages === undefined
    ? navigation
    : navigation.filter((item) => allowedPages.includes(item.label));
}
