# Backend requests for frontend alignment

Record each request here after checking the backend URL configuration, OpenAPI schema, views, filters and serializers, and the frontend route history.

## Waiting for backend

- Authorised downloads for purchase request attachments and supplier quote attachments.
- Health check at `/healthz`.
- Database-side filtering for the Stores purchase order intake list.

## Finance and CFO

### Finance report activity overview

The reporting page needs Finance-scoped activity totals, a daily series and recent actions. The Finance and CFO reports hide these cards until the backend supplies the right data.

- Search done: Searched all Django URL files and OpenAPI for reports, overview, dashboard summary, activity, and budget dashboard. Checked the report serializers and views, Finance audit filters and summaries, and the dashboard serializers. The admin summary is admin-only, Finance budget dashboard returns financial totals, and Finance audit provides paginated events rather than overview aggregates. Frontend report client history points to the admin summary.
- Proposed route: `GET /api/finance/reports/overview/?date_from=YYYY-MM-DD&date_to=YYYY-MM-DD`. Return the count, prior-period count, daily counts and recent Finance audit events for Kampala business dates.
- Expected permission: `CanAccessFinance`. Use only the Finance audit event scope.

### Manual escalation to CFO

Finance review no longer offers manual escalation. Decide whether this should notify a CFO, change the assigned approval step, or do both.

- Search done: Searched all Django URL files and OpenAPI for review, escalation and notifications. Checked Finance review return/reject serializers, approval routing and the notification escalation service. Existing escalation rules and scheduled notification processing do not expose a manual Finance review action. Frontend history shows only the removed client call.
- Proposed route: `POST /api/finance/review/{id}/escalate/` with JSON `{ "reason": "..." }`. Require a nonblank reason and return the result with a user-facing message. Define retry and conflict behavior once the workflow is agreed.
- Expected permission: `CanAccessFinance` plus access to the purchase request and an eligible current workflow state.

### Finance purchase order lookup

Invoice entry and the payment check can look up a numeric purchase order ID. Finance needs a searchable picker to find that ID.

- Search done: Searched all Django URL files and OpenAPI for purchase-order list, search, and payment readiness operations. Read the shared purchase-order and Stores list permissions and filters, Supplier ownership rules, the Finance readiness view and serializer, and frontend purchase-order client history. The shared list is for Procurement and Stores, the Supplier list is scoped to that supplier, and the Finance readiness route retrieves one order by numeric ID without search.
- Proposed route: `GET /api/finance/purchase-orders/?q=` returning a paginated list of dispatched orders with numeric ID, purchase order reference, supplier, ordered total, and receiving status.
- Expected permission: `CanAccessFinance`.

## Stores

### Goods return notes

The Stores page shows that goods return notes are unavailable.

- Search done: Searched all Django URL files and the OpenAPI paths, operations, and tags for returns, return notes, supplier returns, receipt reversals, and stock returns. Checked stores receipts, discrepancy resolution, stock adjustment models and serializers, and the consumption report. Discrepancies and adjustments do not record goods returned to a supplier. Frontend history has a browser-only demo and no earlier live contract.
- Proposed route: `GET /api/stores/return-notes/` for paginated return notes and `POST /api/stores/return-notes/` with receipt ID, receipt line IDs, quantities, and a required reason. Return the saved note number, status, and recorded quantities. Agree how stock and supplier records are updated before implementing.
- Expected permission: `IsReceivingStoreManager` with access to the source receipt.
