import {
  Building2,
  LifeBuoy,
  Settings,
  SlidersHorizontal,
  UserRoundCog,
  Workflow,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

interface NavigationItem {
  label: string;
  icon: LucideIcon;
}

// Explicit mappings keep icons correct when navigation items are reordered.
export const navigation: NavigationItem[] = [
   
  { label: 'Users & Access', icon: UserRoundCog },
  { label: 'Roles & permissions', icon: UserRoundCog },
  { label: 'Organisations', icon: Building2 },
  { label: 'Procurement configuration', icon: SlidersHorizontal },
  { label: 'Workflow configuration', icon: Workflow },
  { label: 'System settings', icon: Settings },
  { label: 'Support & activity', icon: LifeBuoy },
];

