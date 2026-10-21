import { BrandLogo } from '../brand/BrandLogo.tsx';
import { LuCalendarDays, LuChartColumn, LuCircleCheck, LuClipboardList, LuFileText, LuSun, LuLayoutDashboard, LuShoppingCart, LuUserRound } from 'react-icons/lu';
import { roleProfiles } from '../../access/roleProfiles.ts';

const navigationGroups = [
  { title: 'MAIN', items: [
    { label: 'Overview', icon: LuLayoutDashboard },
    { label: 'Approvals', icon: LuCircleCheck, approvalBadge: true },
    { label: 'Purchase Requests', icon: LuClipboardList, current: true },
    { label: 'Technical specifications', icon: LuFileText },
    { label: 'Purchase Orders', icon: LuShoppingCart },
  ] },
  { title: 'FINANCE', items: [{ label: 'Budgets', icon: LuCalendarDays }, { label: 'Reports', icon: LuChartColumn }] },
  { title: 'SETTINGS', items: [{ label: 'Profile', icon: LuUserRound }, { label: 'Help & Support', icon: LuSun }] },
];

export function PurchaseRequestsSidebar({ dark, approvalCount, mobileOpen, currentPage = 'Purchase Requests', onToggleTheme, onNavigate, onCloseMobile }: {
  dark: boolean; approvalCount: number; mobileOpen: boolean; onToggleTheme: () => void;
  currentPage?: string; onNavigate: (label: string) => void; onCloseMobile: () => void;
}) {
  const visibleNavigationGroups = navigationGroups.map((group) => ({
    ...group,
    items: group.items.filter(({ label }) => label !== 'Reports' || roleProfiles['department-head'].pages.includes('Reports')),
  }));
  return <>
    <aside className={`purchase-sidebar${mobileOpen ? ' mobile-open' : ''}`}>
      <div className="purchase-brand"><BrandLogo decorative /><span><strong>GreenHill PMS</strong><small>Smarter Procurement.</small></span></div>
      <nav aria-label="Department Head navigation">
        {visibleNavigationGroups.map((group) => <div className="purchase-nav-group" key={group.title}>
          <p className="purchase-nav-label">{group.title}</p>
          {group.items.map(({ label, icon: Icon, approvalBadge }) => <button className={`purchase-nav-item${label === currentPage ? ' is-current' : ''}`} type="button" key={label} aria-current={label === currentPage ? 'page' : undefined} onClick={() => onNavigate(label)}>
            <Icon size={16} aria-hidden="true" /><span>{label}</span>{approvalBadge && approvalCount > 0 && <b className="department-head-nav-badge">{approvalCount}</b>}
          </button>)}
          {group.title === 'FINANCE' && <button className="purchase-theme-setting" type="button" aria-label={`Dark Mode. Switch to ${dark ? 'light' : 'dark'} mode`} aria-pressed={dark} onClick={onToggleTheme}>
            <span>Dark Mode</span><span className={`purchase-mode-switch${dark ? ' is-on' : ''}`} aria-hidden="true"><i /></span>
          </button>}
        </div>)}
      </nav>
      <div className="purchase-sidebar-footer"><div className="purchase-profile" aria-label="Signed-in user"><span className="purchase-avatar">AT</span><span><strong>Angella Tendo</strong><small>Budget Holder</small></span></div></div>
    </aside>
    {mobileOpen && <button type="button" className="dh-nav-backdrop" aria-label="Close navigation" onClick={onCloseMobile} />}
  </>;
}
