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

### Department Head support requests

- Blocked screen: Department Head Help and support. The prior ticket client was disabled, and the page now explains the gap.
- Search done: Searched all Django URL registrations and the OpenAPI paths and operations for support and tickets, then checked Django views and serializers for the legacy ticket resource. Frontend history only showed the disabled `frontend/support-tickets/` client.
- Proposed route: `GET /api/support-requests/` for a paginated list of the caller's tickets and `POST /api/support-requests/` with subject, category and description. Return the ticket ID, status and timestamps.
- Expected permission: Active internal users may create and see their own tickets. Support staff may see assigned tickets.

### Department Head report export

- Status: EXISTS. `GET /api/reports/{id}/export/` uses the same internal report ownership and role checks as report detail. The Department Head screen retains its browser export with formula-injection protection.

### Budget Holder purchase orders

- Blocked screen: Budget Holder Purchase orders. Show the unavailable message until a scoped view exists.
- Search done: Searched all Django URL files and OpenAPI for purchase-order lists, detail, receiving and delivery tracking. The shared list and detail use Procurement or Store Manager permissions, Stores intake is receiving-scoped, and the supplier portal is supplier-scoped. Finance payment readiness by ID cannot list Budget Holder orders. Frontend history shows the former sample table.
- Proposed route: `GET /api/budget-holder/purchase-orders/` with optional department and page filters. Return paginated order ID, reference, purchase request ID, supplier name, value, receiving status and expected delivery date.
- Expected permission: An active Budget Holder may read orders for their assigned departments. Enforce the same department scope as the Budget Holder budget endpoint.

### Finance coding cost-centre budget totals

- Blocked screen: Finance Financial Coding, cost centre figures. This is a Finance-only caller found during the Budget Holder audit.
- Search done: Searched Django URL registrations and OpenAPI for budget allocations, financial years, cost centres, finance dashboard, budget items and budget submissions. Checked the configuration, budget and report views and serializers. Budget items report item-level amounts, the Finance dashboard aggregates by department, and the financial period model has separate IDs from the budget financial year model. None is a like-for-like replacement for the former cost-centre allocation list. Frontend history shows the legacy calls in Finance Financial Coding.
- Proposed route: `GET /api/finance/cost-centre-budgets/?financial_year={id}` with Finance budget financial-year options and per-centre allocated, committed, spent and available amounts as decimal strings.
- Expected permission: `CanAccessFinance`.

### Separate Finance and Stores job

- Manual escalation is present in backend `dev` at `02455ea`. The Finance UI for it belongs to the separate job.
- Finance report overview, Finance purchase order lookup, Goods Return Notes and Store Manager purchase request access remain in that separate job.

### Procurement contract visibility

- Blocked screen: Procurement Contracts shows an availability message.
- Search done: Checked Django URL registrations and the OpenAPI contract list, detail and resource paths, the contract serializers and permission classes, and the frontend history. The contract list requires contract management, CFO or administrator access under standard RBAC. Supplier awards and linked purchase orders are separate records.
- Proposed route: A Procurement read-only contract list and detail scoped to awarded purchase requests. Return contract reference, supplier, source request, stage and dates.
- Expected permission: `CanAccessProcurement` plus contract-level scope agreed with the Contract Officer.

### Procurement budget summary

- Status: Removed an unused caller of `GET /api/procurement/budget-summary/`. The Procurement overview keeps Approved Value Ordered, derived from approved requests and purchase orders.
- Search done: Checked Django URLs, the OpenAPI budget and dashboard operations, permissions and frontend history. The similar Finance dashboard uses Finance-specific access, and the old Procurement client had no caller.

### Supplier invoices and payments

- Blocked screen: Supplier Invoices and Payments shows an availability message.
- Search done: Checked all Django URLs, the OpenAPI invoice, payment and supplier portal operations, and the invoice permissions, serializers and frontend history. Existing invoice and payment routes use Finance permissions. Suppliers can see their purchase orders, but have no portal invoice or payment resource.
- Proposed route: `GET /api/suppliers/me/invoices/` with paginated invoice reference, purchase order reference, amount, currency and status. Add a supplier-scoped payment summary when its display rules are agreed.
- Expected permission: `IsActiveSupplier` with supplier ownership checked on every record.
