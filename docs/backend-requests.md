# Backend requests and integration status

Reviewed 26 December 2026 against the working frontend dev code and backend dev
`1bdeb58`. This is a maintained inventory, not a list of immutable proposed
endpoints. The backend's actual Django URL registrations, views, permissions,
serializers and tests take precedence. An existing route is not evidence of a
successful hosted journey. The previous request history remains in Git.

## Verified in current code

| Area | Contract or capability | Current evidence and next step |
| --- | --- | --- |
| Shared | `GET /healthz`, `GET /healthz/ready` | Implemented in backend `core/urls.py`, `core/health.py`; public liveness and database readiness; readiness returns 503 when unavailable. Test and monitor after deployment, not a new feature. |
| Shared | Requisition and quotation attachment downloads | Implemented in `requisitions/urls.py` and `suppliers/urls.py`; backend-scoped authorized download views in `requisitions/attachment_downloads.py`. Frontend consumes returned `download_url`. Verify role and parent-record access. |
| Stores | `GET /api/stores/purchase-orders/?q=&page=` | Implemented in `stores/views.py` and `stores/services.py`; database-side eligibility and search, paginated by the view. Frontend client: `src/api/stores/receiving.ts`. |
| Stores | Requester access | Backend `IsRequester` includes active internal Store Managers; own-record restrictions apply. Retain shared requester flow and verify actual role. |
| Finance | `GET /api/finance/budget-financial-years/`, `GET /api/finance/cost-centre-budgets/?financial_year={id}` | Implemented with session authentication and `CanAccessFinance` in `requisitions/finance_budgets.py`. Frontend legacy BudgetService still references old allocation/year paths; align financial-coding consumers and test the actual response before closing. |
| Finance | `POST /api/finance/review/{id}/escalate/` | Registered in `dashboard/urls.py`. Review the current policy and action availability before adding or restoring a manual escalation control. |
| Finance | `GET /api/finance/purchase-orders/{id}/payment-readiness/` | Actual readiness endpoint in `invoices/urls.py` and frontend `src/api/finance/invoices.ts`. Dedicated Finance searchable order list remains a separate requirement. |
| Budget Holder | Review details, blocked reason, scoped orders | Current review and Finance detail contracts expose approval eligibility; dedicated `/api/budget-holder/purchase-orders/` list/detail exist. Retain server decisions and dispatch/budget scope. |
| Reports | `GET /api/reports/{id}/export/` | Existing scoped report export; use supported server formats rather than claiming unsupported formats. Browser-built formats are separate. |
| Notifications | Budget alerts; approval handoff | Current code has budget-exhaustion event and role-scoped notification handling. The tested late-assignment reconciliation addresses backend #38; verify hosted role scoping (#36/#48) and alerts after deployment. Reminders/email/delegation are separate issues #45/#46. |
| Procurement | `GET /api/contracts/` and detail | `ContractAccess` grants permitted Procurement read operations; do not assume absent contracts API. Confirm specific screens, scopes and action permissions before new work. |
| Auditor | `/api/audit/records/`, documents, financial records, form options, exceptions, findings, evidence | Registered in `audit/urls.py`; frontend `src/api/audit/auditor.ts` consumes them. Procurement records are read-only for audit roles; permitted audit findings/evidence have their own writes. |
| Auditor | `GET /api/audit/overview/?date_from=&date_to=` | Backend accepts and validates date filters in `audit/views.py`. Confirm each aggregate/series payload and period scope against UI before claiming all requested overview fields exist. |
| Supplier | Invitations and registrations | `/api/suppliers/invitations/`, resend/revoke and public invitation lookup routes exist; frontend uses `src/api/supplierInvitations.ts`. Keep token/OTP validation. |
| Supplier | Documents and delivery updates | Own-document list/detail/download and delete exist; delivery updates exist on own purchase orders. Document replacement is not implemented by the detail view. |
| Admin | `/api/users/management/`, `/api/users/`, `/api/roles/` | Current registered routes, with management consumed by `src/pages/Users&Permissions.tsx`. Legacy frontend staff/role aliases should not be treated as a required new API. Support-ticket calls remain separate. |

## Remaining decisions or gaps

These are follow-ups, not instructions to add speculative endpoints. Confirm
current backend source and the affected frontend caller before implementation.

| Area | Gap or follow-up |
| --- | --- |
| Finance | Dedicated scoped report/activity aggregation and searchable purchase-order picker, where the current UI actually needs them. |
| Stores | Goods return notes (no dedicated return-note route identified in current URL configuration); agree receipt/stock reversal semantics before implementation. |
| Support | Legacy `/api/frontend/support-tickets/` caller is still present without a matching registered route. Reconcile with the role-specific Help guide and agree whether a real ticket service is wanted. |
| Procurement | Supplier category settings: no matching dedicated settings route identified; confirm intended behavior rather than duplicating catalogue management. Procurement dashboard count overlap and COI/report data remain tracked. |
| Supplier | Dedicated own invoices/payments, signed contract access, delivery-document upload/download and document metadata/file replacement: distinguish actual portal routes from internal Finance/contract routes. Supplier document replacement/selection remains frontend #59. |
| Requisition | Preserve current catalogue readiness, staffing warnings and routing; named higher-stage assignees and authoritative price confidentiality remain tracked (#52, backend #39/frontend #50). |
| Auditor | Verify remaining overview aggregate/series needs against response payloads rather than creating duplicate endpoints. |
| Integrations | Confirm Sage and real email delivery in the authorized environment; local UI or API tests are not proof of external integration success. |

## How to maintain this file

When a backend contract changes, update its implementation, permissions and tests,
then the frontend client and UI. Record both commit IDs, actual method/path,
response and authorization requirements, affected journeys, local test evidence
and separate hosted verification. Use existing contracts when suitable rather
than inventing endpoints from historic mockups. Keep issue status open until
the intended behavior is verified; use `docs/integration.md` and the backend
`docs/backend-handoff.md` and `docs/deployment-runbook.md` for current technical
context.
