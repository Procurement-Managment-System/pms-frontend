# Backend requests for frontend alignment

Record each request here after checking the backend URL configuration, OpenAPI schema, views, filters and serializers, and the frontend route history. Checked against backend `dev` at `02455ea`. Budget Holder rows were rechecked against backend `dev` at `080742d`.

Status words: **DONE** means the route exists and the screen uses it. **WAITING FOR BACKEND** means the screen shows an availability message until the route exists. **SEPARATE JOB** means the separate Finance and Stores job owns it.

## Summary

| Area | Request | Status | Proposed route | Expected permission |
| --- | --- | --- | --- | --- |
| Shared | Authorised attachment downloads | WAITING FOR BACKEND | Purchase request and supplier quote attachment download routes | Same access as the parent record |
| Shared | Health check | WAITING FOR BACKEND | `GET /healthz` | Public, no data |
| Stores | Database-side intake filtering | WAITING FOR BACKEND | Filter on `GET /api/stores/purchase-orders/` | `IsReceivingStoreManager` |
| Finance | Report activity overview | SEPARATE JOB | `GET /api/finance/reports/overview/` | `CanAccessFinance` |
| Finance | Manual escalation to CFO | SEPARATE JOB (backend route exists) | `POST /api/finance/review/{id}/escalate/` | `CanAccessFinance` and workflow state |
| Finance | Purchase order lookup | SEPARATE JOB | `GET /api/finance/purchase-orders/?q=` | `CanAccessFinance` |
| Stores | Goods return notes | SEPARATE JOB | `GET`, `POST /api/stores/return-notes/` | `IsReceivingStoreManager` |
| Stores | Store Manager purchase requests | SEPARATE JOB | Requester permissions for Store Manager | Requester rules |
| Department Head, Store Manager | Support requests | WAITING FOR BACKEND | `GET`, `POST /api/support-requests/` | Active internal user, own tickets |
| Department Head | Report export | DONE | `GET /api/reports/{id}/export/` | Internal with report rules |
| Budget Holder | Approval eligibility explanation | DONE | `approval_blocked_reason` in `GET /api/requisitions/review/{id}/` and `GET /api/finance/review/{id}/` | Same access as the scoped review detail |
| Budget Holder | Purchase orders | DONE | `GET /api/budget-holder/purchase-orders/` and `{id}/` | `IsBudgetHolder`, dispatched orders in budget line scope |
| Budget Holder | Budget alert event | DONE | Budget usage alerts use event `budget_exhaustion` | Recipient's own notifications |
| Budget Holder | Report export | DONE | `GET /api/reports/{id}/export/?export_format=csv\|json` | Internal with holder report scope |
| Finance | Cost-centre budget totals | WAITING FOR BACKEND | `GET /api/finance/cost-centre-budgets/?financial_year={id}` | `CanAccessFinance` |
| Procurement | Contract visibility | WAITING FOR BACKEND | Read-only Procurement contract list and detail | `CanAccessProcurement` plus contract scope |
| Procurement | Budget summary | DONE (unused caller removed) | None needed | None |
| Procurement | Supplier category settings | WAITING FOR BACKEND | `GET`, `PATCH /api/procurement/supplier-category-settings/` | `CanAccessProcurement` |
| Supplier | Invoices and payments | WAITING FOR BACKEND | `GET /api/suppliers/me/invoices/` | `IsActiveSupplier`, own records |
| Supplier | Contracts | WAITING FOR BACKEND | `GET /api/suppliers/me/contracts/` and detail | `IsActiveSupplier`, own records |
| Supplier | Delivery documents | WAITING FOR BACKEND | `POST /api/suppliers/me/purchase-orders/{id}/delivery-documents/` and download | `IsActiveSupplier`, own orders |
| Internal Auditor | Read-only audit API for records, financial records, exceptions, findings and form options | WAITING FOR BACKEND | `/api/audit/` records, documents, financial records, exceptions, findings and form options ([contract](auditor-api-contract.md)). Overview and reports are live | `CanAccessAudit`; read-only for procurement records. Also accept an `Internal Auditor` group name |
| Internal Auditor | Overview date filter, monthly activity and money totals | REQUESTED | `GET /api/audit/overview/` accepts `date_from`/`date_to` and adds `activity` and `financial_position` ([contract](auditor-api-contract.md#overview--get-auditoverview-live)) | Optional; panels appear when sent |
| Supplier | Document details and replacement | WAITING FOR BACKEND | `PATCH /api/suppliers/me/documents/{id}/` | `IsSupplier`, own documents |

Outside this job: the System Administrator Users and Permissions screen still calls `frontend/staff/` and `frontend/roles/`, and the administrator Support and activity screen calls `frontend/support-tickets/`. None of these routes exist in the backend.

## Shared

### Waiting for backend

- Status: WAITING FOR BACKEND.
- Authorised downloads for purchase request attachments and supplier quote attachments.
- Health check at `/healthz`.
- Database-side filtering for the Stores purchase order intake list.

## Separate Finance and Stores job

### Finance report activity overview

- Status: Separate job.

The reporting page needs Finance-scoped activity totals, a daily series and recent actions. The Finance and CFO reports hide these cards until the backend supplies the right data.

- Search done: Searched all Django URL files and OpenAPI for reports, overview, dashboard summary, activity, and budget dashboard. Checked the report serializers and views, Finance audit filters and summaries, and the dashboard serializers. The admin summary is admin-only, Finance budget dashboard returns financial totals, and Finance audit provides paginated events rather than overview aggregates. Frontend report client history points to the admin summary.
- Proposed route: `GET /api/finance/reports/overview/?date_from=YYYY-MM-DD&date_to=YYYY-MM-DD`. Return the count, prior-period count, daily counts and recent Finance audit events for Kampala business dates.
- Expected permission: `CanAccessFinance`. Use only the Finance audit event scope.

### Manual escalation to CFO

- Status: Backend route exists at `02455ea`. Frontend work belongs to the separate job.

Finance review no longer offers manual escalation. Decide whether this should notify a CFO, change the assigned approval step, or do both.

- Search done: Searched all Django URL files and OpenAPI for review, escalation and notifications. Checked Finance review return/reject serializers, approval routing and the notification escalation service. Existing escalation rules and scheduled notification processing do not expose a manual Finance review action. Frontend history shows only the removed client call.
- Proposed route: `POST /api/finance/review/{id}/escalate/` with JSON `{ "reason": "..." }`. Require a nonblank reason and return the result with a user-facing message. Define retry and conflict behavior once the workflow is agreed.
- Expected permission: `CanAccessFinance` plus access to the purchase request and an eligible current workflow state.

### Finance purchase order lookup

- Status: Separate job.

Invoice entry and the payment check can look up a numeric purchase order ID. Finance needs a searchable picker to find that ID.

- Search done: Searched all Django URL files and OpenAPI for purchase-order list, search, and payment readiness operations. Read the shared purchase-order and Stores list permissions and filters, Supplier ownership rules, the Finance readiness view and serializer, and frontend purchase-order client history. The shared list is for Procurement and Stores, the Supplier list is scoped to that supplier, and the Finance readiness route retrieves one order by numeric ID without search.
- Proposed route: `GET /api/finance/purchase-orders/?q=` returning a paginated list of dispatched orders with numeric ID, purchase order reference, supplier, ordered total, and receiving status.
- Expected permission: `CanAccessFinance`.

### Goods return notes

- Status: Separate job.

The Stores page shows that goods return notes are unavailable.

- Search done: Searched all Django URL files and the OpenAPI paths, operations, and tags for returns, return notes, supplier returns, receipt reversals, and stock returns. Checked stores receipts, discrepancy resolution, stock adjustment models and serializers, and the consumption report. Discrepancies and adjustments do not record goods returned to a supplier. Frontend history has a browser-only demo and no earlier live contract.
- Proposed route: `GET /api/stores/return-notes/` for paginated return notes and `POST /api/stores/return-notes/` with receipt ID, receipt line IDs, quantities, and a required reason. Return the saved note number, status, and recorded quantities. Agree how stock and supplier records are updated before implementing.
- Expected permission: `IsReceivingStoreManager` with access to the source receipt.

### Store Manager purchase requests

- Status: Separate job. Store Manager requester permissions and UI are tracked in that work.

## Department Head

### Department Head support requests

- Status: WAITING FOR BACKEND.
- Blocked screens: Department Head and Store Manager help and support. Both show an availability message for the same ticket-service gap.
- Search done: Searched all Django URL registrations and the OpenAPI paths and operations for support and tickets, then checked Django views and serializers for the legacy ticket resource. Frontend history only showed the disabled `frontend/support-tickets/` client.
- Proposed route: `GET /api/support-requests/` for a paginated list of the caller's tickets and `POST /api/support-requests/` with subject, category and description. Return the ticket ID, status and timestamps.
- Expected permission: Active internal users may create and see their own tickets. Support staff may see assigned tickets.

### Department Head report export

- Status: EXISTS. `GET /api/reports/{id}/export/` uses the same internal report ownership and role checks as report detail. The Department Head screen retains its browser export with formula-injection protection.

## Budget Holder

### Budget Holder purchase orders

- Status: DONE. The Budget Holder Purchase orders page lists `GET /api/budget-holder/purchase-orders/` with `q`, `receiving_status`, `page` and `page_size`, and opens `GET /api/budget-holder/purchase-orders/{id}/` read-only. Both return only dispatched orders for requests in the holder's budget line scope. Detail lines use the saved `name`, `details`, `quantity`, `unit`, `unit_price` and `total` fields.

### Budget Holder report export

- Status: DONE. Budget Holder downloads use `GET /api/reports/{id}/export/`, which renders, scopes and audits the saved snapshot. The server exports only `csv` and `json` (`REPORT_EXPORT_FORMATS`), so the Budget Holder screen offers only those. Excel and PDF stay browser-built for Finance. Adding them to the server export is a backend decision and is not requested here.

### Budget Holder budget alert event

- Status: DONE. The backend creates "High budget usage" and "Out of budget" with event `budget_exhaustion`, and a data migration moved existing budget item alerts from `general` to `budget_exhaustion`.
- Screens: Budget Holder Overview (Budget Alerts and My Tasks) and the event alert panel on Notifications. `isBudgetAlert` (`src/lib/budgetHolder/overview.ts`) uses the event as its main rule. As a fallback it still accepts event `general` with `related_type` `configuration.BudgetItem`.
- Expected permission: unchanged, the recipient's own notifications.

### Budget Holder approval eligibility

- Status: DONE. `GET /api/requisitions/review/{id}/` and `GET /api/finance/review/{id}/` return `approval_blocked_reason`, a string or null. It is null exactly when `approve` is in `available_actions`. Otherwise it explains why the viewer cannot approve: segregation of duties (they submitted the request or acted at another stage), a total above their approval limit, the request not being at their stage, or an outstanding budget, cost or Finance check. The approve endpoint returns the same text.
- Screens: the Budget Holder review detail, the Exceptional Budget decision panel and the Finance review detail show the reason next to the disabled Approve button and as its tooltip (`src/components/approvals/ApprovalBlockedReason.tsx`).
- Expected permission: Same access as the scoped review detail.

## Finance

### Finance coding cost-centre budget totals

- Status: WAITING FOR BACKEND. The screen still calls `GET /api/budget-allocations/` and `GET /api/financial-years/`, which do not exist, and shows their error.
- Blocked screen: Finance Financial Coding, cost centre figures. This is a Finance-only caller found during the Budget Holder audit.
- Search done: Searched Django URL registrations and OpenAPI for budget allocations, financial years, cost centres, finance dashboard, budget items and budget submissions. Checked the configuration, budget and report views and serializers. Budget items report item-level amounts, the Finance dashboard aggregates by department, and the financial period model has separate IDs from the budget financial year model. None is a like-for-like replacement for the former cost-centre allocation list. Frontend history shows the legacy calls in Finance Financial Coding.
- Proposed route: `GET /api/finance/cost-centre-budgets/?financial_year={id}` with Finance budget financial-year options and per-centre allocated, committed, spent and available amounts as decimal strings.
- Expected permission: `CanAccessFinance`.

## Procurement

### Procurement contract visibility

- Status: WAITING FOR BACKEND.
- Blocked screen: Procurement Contracts shows an availability message.
- Search done: Checked Django URL registrations and the OpenAPI contract list, detail and resource paths, the contract serializers and permission classes, and the frontend history. The contract list requires contract management, CFO or administrator access under standard RBAC. Supplier awards and linked purchase orders are separate records.
- Proposed route: A Procurement read-only contract list and detail scoped to awarded purchase requests. Return contract reference, supplier, source request, stage and dates.
- Expected permission: `CanAccessProcurement` plus contract-level scope agreed with the Contract Officer.

### Procurement budget summary

- Status: DONE. Removed an unused caller of `GET /api/procurement/budget-summary/`. The Procurement overview keeps Approved Value Ordered, derived from approved requests and purchase orders.
- Search done: Checked Django URLs, the OpenAPI budget and dashboard operations, permissions and frontend history. The similar Finance dashboard uses Finance-specific access, and the old Procurement client had no caller.

### Procurement supplier category settings

- Status: WAITING FOR BACKEND.
- Blocked screen: Supplier Management, Categories and Settings. The sourcing method, approval route and switches are saved only in this browser. The button now says "Save on this device".
- Search done: Checked Django URLs and OpenAPI for categories and supplier settings. `frontend/categories/` serves catalogue item categories, not supplier sourcing settings. No supplier category settings model exists.
- Proposed route: `GET /api/procurement/supplier-category-settings/` and `PATCH /api/procurement/supplier-category-settings/{category}/` with sourcing method, approval route, active, multiple suppliers and campus restriction flags.
- Expected permission: `CanAccessProcurement` to read and change.

## Supplier

### Supplier invoices and payments

- Status: WAITING FOR BACKEND.
- Blocked screen: Supplier Invoices and Payments shows an availability message.
- Search done: Checked all Django URLs, the OpenAPI invoice, payment and supplier portal operations, and the invoice permissions, serializers and frontend history. Existing invoice and payment routes use Finance permissions. Suppliers can see their purchase orders, but have no portal invoice or payment resource.
- Proposed route: `GET /api/suppliers/me/invoices/` with paginated invoice reference, purchase order reference, amount, currency and status. Add a supplier-scoped payment summary when its display rules are agreed.
- Expected permission: `IsActiveSupplier` with supplier ownership checked on every record.

### Supplier contracts

- Status: WAITING FOR BACKEND.
- Blocked screen: Supplier Contracts and Awards, contracts panel. Awards are live.
- Search done: Checked OpenAPI supplier portal paths and `contracts/`. Supplier portal routes cover awards and purchase orders. `contracts/` uses `ContractAccess`, which suppliers do not have.
- Proposed route: `GET /api/suppliers/me/contracts/` and `GET /api/suppliers/me/contracts/{id}/` with reference, title, stage, start and end dates, and a signed copy download when one exists.
- Expected permission: `IsActiveSupplier` with supplier ownership checked on every record.

### Supplier delivery documents

- Status: WAITING FOR BACKEND.
- Blocked screen: Supplier Deliveries, document upload and download. Delivery updates are live.
- Search done: The `suppliers/me/purchase-orders/{id}/delivery-updates/` serializer has status, dates, carrier or reference, delay reason and note. It has no file field. No other supplier delivery document route exists.
- Proposed route: `POST /api/suppliers/me/purchase-orders/{id}/delivery-documents/` as multipart with the same 5 MB and file type rules as other attachments, plus a matching authorised download.
- Expected permission: `IsActiveSupplier` and ownership of the purchase order.

### Supplier document details and replacement

- Status: WAITING FOR BACKEND.
- Blocked screen: Supplier Supporting Documents. Suppliers can upload, download and delete. Editing details and replacing a file are explained as unavailable.
- Search done: `suppliers/me/documents/{id}/` supports `GET` and `DELETE` only.
- Proposed route: `PATCH /api/suppliers/me/documents/{id}/` for expiry date and an optional replacement file while the document is still pending review.
- Expected permission: `IsSupplier` and ownership of the document.

### Supplier registration invitation integration

- Available: GET and POST `/api/suppliers/invitations/`, POST resend and revoke actions, and public GET `/api/suppliers/register/invitation/{token}/`. Public code request and verification include `invitation_token`. The retired manual supplier POST is no longer called by the frontend.
- Invitation lists provide `registered_supplier_status` and `rfq_invitation_status` for each RFQ invitee. No additional field is needed to distinguish approval from delivery.
