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

// Explicit mappings keep icons correct when navigation items are reordered.
export const navigation: NavigationItem[] = [
  { label: 'Users & permissions', icon: LuUserRoundCog },
  { label: 'Organisations', icon: LuBuilding2 },
  { label: 'Procurement configuration', icon: LuSlidersHorizontal },
  { label: 'Workflow configuration', icon: LuWorkflow },
  { label: 'System settings', icon: LuSettings },
  { label: 'Support & activity', icon: LuLifeBuoy },
];
