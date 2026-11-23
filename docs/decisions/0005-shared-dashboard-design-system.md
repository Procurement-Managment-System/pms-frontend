# 0005 — One dashboard design system, gradual migration

**Date:** 23 Nov 2026 · **Status:** Accepted

The requester reference defines the visual direction for dashboards. Typography, spacing, colors and reusable components are shared; role-specific information and layout may differ.

Use `DashboardFrame`/`PageHeader`, the existing UI primitives and semantic tokens. Start with the admin dashboard as a pilot and migrate remaining roles after review. Titles use props or shared copy definitions, not mutable global state.

This supersedes the geometry restrictions in ADR 0002 and `docs/non-approver-dashboard.md`. It does not change permissions, API contracts or data ownership. Unmigrated pages retain their legacy layout until explicitly adopted.

Team implementation and review instructions: [Design system](../design-system.md).
