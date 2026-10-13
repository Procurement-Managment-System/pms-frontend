<<<<<<< HEAD
import {
  Building2,
  LifeBuoy,
  Settings,
  SlidersHorizontal,
  UserRoundCog,
  Workflow,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

=======
>>>>>>> 7510e6fd4cfcb502aa155341dee1b2e43a57d72e
interface NavigationItem {
  label: string;
  icon: string;
}

// Explicit mappings keep icons correct when navigation items are reordered.
export const navigation: NavigationItem[] = [
<<<<<<< HEAD
  { label: 'Users & Access', icon: Users },
  { label: 'Roles & permissions', icon: UserRoundCog },
  { label: 'Organisations', icon: Building2 },
  { label: 'Procurement configuration', icon: SlidersHorizontal },
  { label: 'Workflow configuration', icon: Workflow },
  { label: 'System settings', icon: Settings },
  { label: 'Support & activity', icon: LifeBuoy },
=======
  { label: 'Users & permissions', icon: 'solar:user-id-outline' },
  { label: 'Organisations', icon: 'solar:buildings-2-outline' },
  { label: 'Procurement configuration', icon: 'solar:tuning-2-outline' },
  { label: 'Workflow configuration', icon: 'solar:routing-2-outline' },
  { label: 'System settings', icon: 'solar:settings-outline' },
  { label: 'Support & activity', icon: 'solar:help-outline' },
>>>>>>> 7510e6fd4cfcb502aa155341dee1b2e43a57d72e
];
