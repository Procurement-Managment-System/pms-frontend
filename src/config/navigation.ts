import {
  LuBuilding2,
  LuLifeBuoy,
  LuSettings,
  LuSlidersHorizontal,
  LuUserRoundCog,
  LuWorkflow,
} from 'react-icons/lu';
import type { IconType } from 'react-icons';

interface NavigationItem {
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
];
