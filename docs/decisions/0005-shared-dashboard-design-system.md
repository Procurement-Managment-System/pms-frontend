# 0005 — One dashboard design system, gradual migration

**Date:** 23 Nov 2026 · **Status:** Accepted

The requester reference established the initial visual direction. As of the 26 December 2026 review, it is historical guidance rather than a fixed design. Shared typography, spacing, colors and reusable components provide consistency; role-specific information and layout should serve the person's work.

Use `DashboardFrame`/`PageHeader`, the existing UI primitives and semantic tokens. The original admin pilot has expanded to role-by-role review; use the latest approved designs and refine shared components where appropriate. Titles use props or shared copy definitions, not mutable global state.

This supersedes the geometry restrictions in ADR 0002 and `docs/non-approver-dashboard.md`. It does not change permissions, API contracts or data ownership. Unmigrated pages retain their legacy layout until explicitly adopted.

Team implementation and review instructions: [Design system](../design-system.md).
