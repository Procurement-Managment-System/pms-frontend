# 0002 — Two dashboard templates, kept on purpose

**Date:** 18 Nov 2026 · **Status:** Superseded for dashboard styling and geometry by [ADR 0005](0005-shared-dashboard-design-system.md). Legacy templates remain during gradual migration.

## Decision

The app keeps two dashboard structures:

| Template | Current code | Roles |
|---|---|---|
| **A: Workspace panels** | `src/components/admin-dashboard/DashboardLayout.tsx` | System Admin, general user (Requester), Supplier and other non-approver roles |
| **B: Role overview** | `src/components/layout/RoleDashboardLayout.tsx` → `DashboardPageLayout.tsx` | Procurement Officer, Store Manager, Budget Holder, Executive, Department Head, Finance |

Each template keeps its current arrangement. Spacing and appearance are improved through shared building blocks (`Panel`, `StatCard`, `ChartCard`, `DataTable`, `EmptyState`, `Skeleton`) and tokens.

## What this means

- A template defines only the grid: columns, slot order and breakpoints. It never styles cards or sets colours.
- Roles fill typed slots with content.
- Department Head and Finance (today `ProcurementDashboardDesign.tsx` plus override CSS) will render through Template B directly.
- A new role uses A or B. A third template needs a new decision record first.
