# Migration notice

The layout-equality requirements below describe the legacy implementation and are retained for historical reference only. Do not apply fixed panel positions or identical cards to current role-specific design work. For new work follow [the team design system](design-system.md) and [ADR 0005](decisions/0005-shared-dashboard-design-system.md). The requester and admin pilot intentionally have different panel arrangements. Do not use the legacy pixel-equality script as a gate for these migrated pages.

# Shared dashboards for non-approvers

`usesNonApproverLayout` checks the `approveRequests` capability. Reviewing requests or managing workflow configuration does not imply approval. System Admin, General User, Procurement Officer, and Store Manager use the common presentation; Department Head, Budget Holder, Finance, and CFO retain their existing workspaces.

The shared pieces are:

- `AppShell`: one header, sidebar, footer, theme, and navigation presentation. Pages and labels still come from the role's access profile.
- `DashboardLayout`: the fixed ten panel positions, including the shared calendar.
- `Card`, `DashboardFilters`, and `DashboardStats`: shared panel headers, filters, and exactly four statistic cards in a fixed color order.
- `styles/nonApproverDashboard.css`: dashboard geometry, card surfaces, spacing, and responsive behavior.
- `styles/typography.css`: system-wide typography tokens.
- `DashboardDetailRow`, `DashboardEmptyState`, and `DashboardFeedback`: shared detail rows, empty states, and inline status messages. Backend errors stay visible without moving the entire dashboard down.

The main dashboard panels and the calendar rail have separate sizing grids. The rail cannot enlarge a filter row. The shell also reserves scrollbar space and constrains its content column, so an administrator-only footer or additional header actions cannot change the other card widths. Filter fields occupy fixed positions even when a role has fewer fields.

Role components supply their existing API data, labels, actions, and chart bodies. General User's rejected and emergency counts remain in the Recent requests panel so no information is lost when reducing its six statistics to four cards. Configuration workspace and Decisions to resolve are rendered only by the System Admin branch of `NonApproverDashboardPage`.

When adding a role, register its pages and capabilities. A role without `approveRequests` automatically receives the shared shell. Set its landing page to `Dashboard` and include that page in its allowed pages to use the common dashboard. Add live content in `NonApproverDashboardPage`, reusing the existing frame and card components. Until live content is connected, the fallback keeps the same layout and displays unavailable states rather than invented records or totals.

Do not add role-specific dashboard grids, sidebar presentation flags, card colors, or font overrides. The dashboard data source always uses live APIs; demo fixtures are not selected by runtime configuration.

## Browser layout verification

`scripts/check-non-approver-layout.mjs` measures the rendered dashboards for all four roles. It compares actual card positions, sizes, statistic colors, sidebar geometry, and the gap below the filters. It saves screenshots and a JSON report under `node_modules/.tmp`.

Run the site locally with role preview enabled, and start a separate headless Chromium browser with a temporary profile and a debugging port. Set `DASHBOARD_BASE_URL` to the site URL (default `http://127.0.0.1:5176`) and `DASHBOARD_DEBUG_URL` to the browser debug URL (default `http://127.0.0.1:9334`). Then run:

```sh
node scripts/check-non-approver-layout.mjs
```

Use `DASHBOARD_WIDTH` and `DASHBOARD_HEIGHT` to verify other viewports. The default is 1920 by 960. This check works with unavailable API states and never inserts fake records into the application.

## Responsive navigation across roles

Both sidebar implementations use `SidebarCollapseControl` and `useSidebarCollapse`. The shared preference is stored under `greenhill.pms.sidebar-collapsed`; the icon rail is 72px wide. Hidden labels remain accessible, and icons retain tooltips. Below 1024px, the sidebar opens as a drawer and closes with its backdrop or Escape. Short windows allow the complete sidebar to scroll so footer controls remain reachable.

`responsiveShell.css` centralizes navigation sizing and responsive rules for headers, filters, charts, and page controls. Wide tables scroll inside their own panels.

The shared non-approver dashboard uses the main content area as a named CSS container. At 1200px of available content width it switches to two columns; at 700px it stacks panels and uses two columns for the four statistic cards. Filters stack individually below 380px. Expanding navigation therefore triggers the same layout safeguards as narrowing the browser.

Navigation automatically collapses below 1600px before the dashboard needs to reflow. Manual expansion remains available. Automatic resizing never saves over the user's preference, which is restored when returning to a wider viewport.

Run `node scripts/check-responsive-shell.mjs` against the local site and browser described above to check all eight roles at 320, 375, 768, 960, 1024, 1280, and 1600px. Set `CHECK_ALL_PAGES=true` to include routed pages; optional `RESPONSIVE_WIDTHS` and pipe-separated `RESPONSIVE_PAGES` limit a run. Reports and screenshots are saved under `node_modules/.tmp`.
