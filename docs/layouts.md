# Shared application layouts

`AppShell` owns the standard application frame: one Sidebar, one Header, page content,
and overlays. Its styling lives in `src/styles/shell.css`. It stays mounted during
navigation, so dimensions, colors, theme controls, notifications, and the profile
button come from the same components on every screen.

`navigation.ts` is the single catalogue of sidebar links. The optional authenticated
`profile.allowedPages` array selects which catalogue entries an account can see.
An empty array grants no module links. Existing administrator payloads that omit
this field retain the current administrator links for compatibility. The backend
still needs to provide these account grants; hiding links does not replace server
permission checks. The list of configured roles is not the signed-in user's role.

`DashboardLayout` owns the standard dashboard's panel slots, order, and geometry.
`DashboardPage` supplies administrator content. Other non-approver dashboards should
supply their own content through these same slots instead of copying this markup or
its CSS. Chart components, tooltips, colors, and Calendar remain reusable.
The dashboard keeps its desktop panel arrangement on wide screens, reflows to two
columns at 900px or narrower, and uses one column below 600px. On displays up to
800px tall, shared typography, cards, controls, and dashboard charts use compact
sizes. Large-screen panel heights apply only when the viewport is at least 850px
tall.

The approver dashboard will use its own shared template after its structure is
provided. No approver dashboard or role-specific content adapters are implemented
in this change. Keep that group separate from `DashboardLayout`; all approvers
should share the eventual approver template, with account-specific data supplied to it.

Shared page typography and card sizing live in `src/styles/uniformity.css`. Use its
font, padding, radius, and metric-height tokens for new screens. Dashboard and users
summary cards reuse `MetricCard`; tables and forms keep content-driven heights.

Shared design tokens (colour, type, radius, shadow, spacing and control heights) live in
`src/design-system/tokens.css`; `uniformity.css` keeps its existing sizes until each screen is
refined. Templates and shared components read token values only and never define their own
colours or pixel sizes. Dashboard templates are described in `docs/decisions/0002-two-dashboard-templates.md`.

