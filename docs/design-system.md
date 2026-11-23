# GreenHill design system — team guide

## Direction and adoption

The approved requester dashboard is the visual reference: `docs/references/requester-dashboard-concept.svg`. Use the same purple actions, restrained surfaces, readable hierarchy, consistent cards, real Lucide icons, and short labels across roles. Business content and the arrangement of panels may differ by role.

The **admin dashboard is the first migration pilot** using `DashboardFrame`. The requester reference implementation is already live. Other dashboards retain their current implementation until migrated and reviewed individually. A shared design system does not mean showing the same metrics or removing useful controls from every role.

## Sources of truth

| Concern                                                | Source                                                 |
| ------------------------------------------------------ | ------------------------------------------------------ |
| Color, spacing, typography, radius, control height     | `src/design-system/tokens.css`                         |
| Public component imports                               | `src/design-system/index.ts`                           |
| Page frame and one visible page title                  | `DashboardFrame` and `PageHeader`                      |
| Common page copy                                       | `src/design-system/content.ts`                         |
| Dashboard typography and spacing                       | `src/design-system/dashboard.css` through `.gh-design` |
| Forms, buttons, selects, dialogs, status badges        | Existing primitives in `src/design-system/ui`          |
| Shared sidebar frame, navigation and collapse behavior | `src/components/layout/sidebar`                        |
| Financial/date formatting                              | `src/lib/format`                                       |

Do not create a second button, card, modal, input, sidebar, or typography stylesheet for a feature. Extend the existing public component with a documented prop when the requirement is shared. Domain wrappers may compose these primitives; `DashboardButton` is a compatibility adapter around `Button`.

## Typography and spacing

| Element                     | Standard                         |
| --------------------------- | -------------------------------- |
| Page title                  | 28px, bold; one per page         |
| Panel heading               | 17px, bold                       |
| Body                        | 14px                             |
| Label                       | 13px                             |
| Caption and supporting text | 12px minimum                     |
| Main padding                | 24px desktop; 16px small screens |
| Section and panel gap       | 20px                             |
| Panel padding               | 20px                             |
| Normal controls             | 40px high                        |
| Compact table controls      | 32px high                        |
| Card corners                | `--radius-card`                  |
| Control corners             | `--radius-control`               |

These are tokens, not numbers to repeat in page markup. `DashboardFrame` opts a page into the shared styles. Do not add a second outer padding wrapper. Dashboard cards should grow with content, not hide text in fixed heights. Wide tables scroll within their panel. Summary cards reflow to two columns and panels stack on small screens. Respect reduced motion and keep keyboard focus visible.

The requester SVG uses Arial. The new dashboard contract uses Arial; legacy pages still use their current font until migrated. Do not override fonts inside individual widgets.

## Colors, actions and status

- Primary actions, links, focus indicators and selected navigation use brand purple.
- Summary tiles use the approved purple, apple-green, gold and red palette. These are overview colors; each tile must have a text label and an icon so its meaning does not depend on color.
- Actual status badges use semantic tokens: approved/completed is success, pending is warning, returned/rejected is danger. Do not reuse the positional tile palette for status meanings.
- Use theme-aware `panel`, `surface`, `content`, `muted` and `line` tokens. Do not add raw hex colors outside `tokens.css`.
- Hover should be a subtle tint or border, with readable text. Do not use the `subtle` text-color token as a hover background.
- Use `Button` for the main action, outline/secondary for supporting actions, and `PanelLink` for “View all”. Use native links for real URLs and buttons for state changes or the existing app navigator.
- Give icon-only buttons an accessible name. Use `react-icons/lu`; do not use emoji or Unicode symbols as interface icons.

## Page titles and wording

`PageHeader` owns the title markup. `DashboardFrame` composes it so a page has one visible h1. Static reusable title/description pairs can live in `content.ts`; dynamic values are props. There is no need for a global state store for titles.

Use short labels such as “Recent activity”, “View all”, “New request”, and “Action needed”. Include a description only when it helps a user decide or act. Remove repeated instructions, decorative numbering, repeated tab summaries, and implementation explanations. Keep validation messages, reasons for returned/rejected requests, units, date ranges, accessibility labels, and instructions needed to complete an action.

Do not turn a static checklist into a count of pending decisions. Do not change a metric's query just to make its label fit; label the real data or fix and verify the query.

## Starting a dashboard

```tsx
import {
  Button,
  DashboardFrame,
  DashboardMetricCard,
  DashboardPanel,
  PanelLink,
} from '../design-system/index.ts';
import { LuFilePlus } from 'react-icons/lu';

export function ExampleDashboard({ total, onCreate, onViewAll, children }) {
  return (
    <DashboardFrame
      title="Requests"
      actions={
        <Button iconStart={<LuFilePlus />} onClick={onCreate}>
          New request
        </Button>
      }
    >
      <DashboardMetricCard label="Total requests" value={total} icon={LuFilePlus} tone="brand" />
      <DashboardPanel title="Recent requests" action={<PanelLink onClick={onViewAll} />}>
        {children}
      </DashboardPanel>
    </DashboardFrame>
  );
}
```

Use role-specific layout composition inside the frame. The admin pilot currently adapts its existing `DashboardLayout` slots; that is migration scaffolding, not a requirement for new dashboards. Its `showTitle={false}` avoids a second h1, and `showCalendar={false}` removes the decorative calendar. New pages should use the frame directly.

For forms, use `FormField` with `Input`, `Select`, `SearchableSelect`, `NumberInput`, `DatePicker` or `Textarea`. Keep visible labels, errors connected to controls, and disabled/loading states. Use `Dialog`/`Drawer` for overlays. Reuse the existing domain `StatusBadge` for requisition statuses rather than hand-mapping them in a page.

## Migration workflow

1. Pick one dashboard and list its actions, data sources and permission checks.
2. Adopt `DashboardFrame`; remove the old page title and duplicate outer padding.
3. Replace duplicated controls with existing primitives and use tokenized panel/metric components.
4. Remove redundant wording without removing required information or navigation.
5. Remove obsolete styling for that migrated surface. Avoid adding another layer of role-specific overrides; shared fixes belong in the shared contract.
6. Verify the changed actions and data, keyboard navigation, empty/error/loading states, light/dark themes, and narrow/wide layouts where tooling allows. Record any unverified visual checks honestly.
7. Run the appropriate focused tests, `npm run build`, and `git diff --check`. Update `CHANGELOG.md` with the migrated page and remaining work.
8. Commit completed critical work under the user's Git name/email. **Never push.**

All role sidebars share the navigation design. Review the main-content pilot before expanding page-content changes to Budget Holder, Finance, Procurement Officer, Department Head, Executive/CFO, Store Manager, Supplier and Board. Do not remove legacy CSS until every consumer has migrated.

## Maintenance rules

### Navigation pilot

Admin sidebar categories are defined by `adminGroups` in `src/components/layout/sidebar/navGroups.ts`: Organisation & users, Procurement, System, Reports & support, and My requests. Keep Dashboard outside the accordion. Only one category opens at a time; the current page's category opens on navigation. Empty categories are omitted, and the icon-only rail keeps destinations accessible. Reuse `NavGroupToggle` for keyboard operation and expanded-state announcements.

Every page and role now uses the same grouped sidebar through `Sidebar` and `WorkspaceSidebar`. The `.reference-sidebar-shell` marker applies sidebar geometry and typography; the separate `.reference-navigation` marker still limits the top-bar pilot to the requester and admin Dashboard. Do not enable the top-bar pilot when changing only a sidebar. Shared rules live in `src/design-system/referenceNavigation.css`.

`referenceSidebarMenu` groups the caller's permitted destinations by role and keeps its dashboard/overview directly accessible. It must preserve each supplied destination exactly once. Department Head adapters retain their original route callbacks and approval badges. Empty groups are omitted; one group opens at a time, and the current page opens its group. Account controls retain signed-in identity, appearance, role preview, settings and sign-out. The older operations and purchase-request sidebars are compatibility adapters, not separate UI implementations.

The admin page finder searches allowed destinations locally. It does not search database records or bypass access checks.

The admin main-content pilot uses the same panel, background, border, type and padding tokens. New request is supplied to `DashboardFrame` through the page-action context instead of being duplicated in the top bar. Other pages retain their existing main-content and top-bar layouts while sharing the new sidebar.

This guide and ADR 0005 supersede old guidance that requires every role to have identical panels or hardcodes one dashboard geometry. Token, primitive and interaction accessibility tests remain applicable. Avoid tests that force unrelated dashboards to have identical pixels or content.

Use Storybook (`npm run storybook`) to inspect existing primitives and token stories before introducing new ones. UI metrics checks report repository-wide legacy debt; do not regenerate baselines to hide new issues.
