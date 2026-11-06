# Shared dashboards for non-approvers

`usesNonApproverLayout` checks the `approveRequests` capability. Reviewing requests or managing workflow configuration does not imply approval. System Admin, General User, Procurement Officer, and Store Manager use the common presentation; Department Head, Budget Holder, Finance, and CFO retain their existing workspaces.

The shared pieces are:

- `AppShell`: one header, sidebar, footer, theme, and navigation presentation. Pages and labels still come from the role's access profile.
- `DashboardLayout`: the fixed ten panel positions, including the shared calendar.
- `Card`, `DashboardFilters`, and `DashboardStats`: shared panel headers, filters, and exactly four statistic cards in a fixed color order.
- `styles/nonApproverDashboard.css`: dashboard geometry, card surfaces, spacing, and responsive behavior.
- `styles/typography.css`: system-wide typography tokens.

Role components supply their existing API data, labels, actions, and chart bodies. General User's rejected and emergency counts remain in the Recent requests panel so no information is lost when reducing its six statistics to four cards. Configuration workspace and Decisions to resolve are rendered only by the System Admin branch of `NonApproverDashboardPage`.

When adding a role, register its pages and capabilities. A role without `approveRequests` automatically receives the shared shell. Set its landing page to `Dashboard` and include that page in its allowed pages to use the common dashboard. Add live content in `NonApproverDashboardPage`, reusing the existing frame and card components. Until live content is connected, the fallback keeps the same layout and displays unavailable states rather than invented records or totals.

Do not add role-specific dashboard grids, sidebar presentation flags, card colors, or font overrides. The dashboard data source always uses live APIs; demo fixtures are not selected by runtime configuration.
