# Workspace access matrix

The initial T3 review used backend `dev` at `561d242`. The dev merge rechecked the affected permissions at `c719159`. The T11 final pass rechecked the in-scope rows against backend `dev` at `02455ea`. The Budget Holder screens pass rechecked the Budget Holder rows against backend `dev` at `080742d`. Paths in the API column are relative to `/api/`. Rows group destinations only where they share the same clients or access decision. UI access permits opening a workspace, while Django also checks ownership, assignment, status and action. Public token routes and out-of-scope profiles retain their existing rules.

**Internal** below means the view combines `IsAuthenticated` or `IsActiveUser`, `IsInternalUser` and `IsNotStoreManager`. **Scoped** means class-level access agrees for the role, with record or action checks still applying.

| Page or destinations | Frontend roles | API and backend permission | Agreement |
| --- | --- | --- | --- |
| Department Head overview and purchase requests | Department Head | `department/dashboard/` and `requisitions/my/`, Internal | Scoped to department or requester |
| Department Head approvals and approval detail | Department Head | `requisitions/review/`, detail, approval, return and rejection actions, Internal plus workflow checks | Scoped |
| Budgets and budget detail | Department Head | `requisitions/budget/`, Internal and department scope | Scoped. Missing amounts display as unavailable |
| My Requests, Requests and detail, Drafts, Create Purchase Request, shared request creation and edit | Department Head, Budget Holder, Finance, Procurement. CFO may create and open drafts | `requisitions/my/`, `requisitions/`, detail, submit, tracking, approval history and attachments, Internal with requester and reviewer scoping | Class coverage agrees. Verify legacy paths by screen |
| Item Categorization | Department Head, Budget Holder, Finance, CFO, Procurement | Catalogue category and item reads, `IsStoreManagerReadOnly`; request writes, Internal | Scoped |
| Technical specifications | Department Head | Requisition delegation and specification routes, Internal and assignment checks | Scoped. Assigned requests and submissions use live data |
| Profile | Department Head | `users/me/` GET and PATCH, active signed-in internal user | Scoped to the current profile |
| Help & Support | Department Head, Store Manager | No support ticket route found | Unavailable message on both. See backend requests |
| Budget Holder dashboard, Request Review, Approvals, Department approvals, Incoming requests, Review, Approve, Return and Reject | Budget Holder | `budget-holder/budget-overview/`, `requisitions/review/` and detail, `requisitions/{id}/approval-history/`, approve, return, reject and `budget-exception/` actions, Internal with budget line scope, independent stages and approval limits | Scoped. Approval blocker reason is only returned on a rejected approve, see backend requests |
| Budget availability, including allocated, available, committed and exception views | Budget Holder, Finance | Budget view uses `requisitions/budget/`, budget items/submissions and lookup resources, Internal; the Budget Holder exception view also uses the scoped review detail and decision actions; Finance uses `finance/budget-dashboard/`, `CanViewFinanceBudget`; some legacy helper paths remain | Partial. T4c and T7 |
| Budget Holder Purchase Orders | Budget Holder | `budget-holder/purchase-orders/` and `{id}/`, `IsBudgetHolder`, dispatched orders in budget line scope. The shared `purchase-orders/` is not called | Scoped, read-only |
| Finance Dashboard, Approvals, Request Review, Catalogue approvals | Finance | `finance/review/` and Finance decision routes, `CanAccessFinance`; shared request actions use Internal plus workflow checks | Scoped. Escalation call and review differences are T4a/T4b |
| Financial coding and Payments | Finance | Budget and lookup calls have Internal or Finance checks; `finance/payments/` is `CanAccessFinance`; invoice and verification paths are also Finance-scoped | Agrees. Invoice and document verification use live Finance routes |
| Executive Overview, Approval queue and Verification reviews | CFO | `requisitions/` and `requisitions/review/`, Internal; `finance/review/`, `CanAccessFinance`; `budget-submissions/`, Internal with scoping | Scoped. The denied purchase-order metric was removed |
| School approvals and Configuration approvals | CFO | `configuration/changes/` and review actions, Internal with assigned reviewer checks | Scoped |
| Budget oversight | CFO | `finance/budget-dashboard/`, `CanViewFinanceBudget`, and financial period lookups | Scoped |
| Audit trail | Finance, CFO | `finance/audit-logs/` list and detail require `CanAccessFinance` | Agrees. Shared audit stays Procurement-only |
| Procurement dashboard and Requisitions | Procurement | `requisitions/`, review/tracking, Internal; solicitation reads and Procurement operations, `CanAccessProcurement`; the ordered-value panel derives its figures from approved requests and orders | Scoped for current resources |
| Supplier Management, Sourcing & RFQs, Supplier Quotations, Supplier Evaluation, Bid Evaluation and committee | Procurement | `suppliers/`, supplier actions and review, `requisitions/solicitations/`, `procurement/bid-evaluations/`, committee operations, Procurement permission and workflow checks | Scoped for current resources. Verification uses the backend Pending and Rejected states. Category settings are saved on this device only |
| Purchase Orders, Create Purchase Order, Purchase Order Tracking, Deliveries | Procurement | `purchase-orders/` list/detail and delivery updates, `CanAccessProcurement` or `IsStoreManager` for read where supported; generation and dispatch, `CanAccessProcurement`; requisition reads, Internal | Agrees for Procurement |
| Procurement Contracts | Procurement | Availability message. Live `contracts/` uses `ContractAccess`, typically contract officer, CFO, staff or superuser | Waiting for a scoped Procurement view |
| Reports | Department Head, Budget Holder, Finance, CFO, Procurement | `reports/` and types/detail are Internal with scope checks; Department Head also calls `department/dashboard/`; shared overview calls `admin/dashboard/summary/`, `IsSystemAdmin`; Procurement uses shared audit, `CanAccessProcurement` | Partial. Finance, CFO and Budget Holder skip the admin analytics call and hide the unrelated cards. Budget Holder downloads use `reports/{id}/export/` (CSV, JSON) |
| Board approvals and Exceptional approvals | Board Member | `evaluations/board/requisitions-for-review/`, `IsBoardMember` | Scoped to the Board queue. Exceptional approvals filters that queue. Django requires an active linked BoardMember record for non-admins. |
| Board request review | Board Member | `evaluations/board/requisitions/{id}/decision/`, `IsBoardMember` plus decision-stage checks. Shared requisition detail and tracking are Internal. Approval history also requires the requester, an eligible reviewer or an administrator. | Scoped. Decisions are offered for current queue items. |
| Board audit trail | Board Member | Board queue and shared requisition tracking and approval history use the permissions above. | Partial. Current queue and per-request history are available. No dedicated Board decision archive is called. |
| Audit overview, Audit reports | Internal Auditor | `audit/overview/` with `CanAccessAudit`; shared `reports/` routes admit auditors | Backend overview now validates date_from/date_to; verify aggregate scope |
| Procurement records and record detail, Financial records, Exceptions, Findings | Internal Auditor | Registered `audit/` record, financial, exception and finding routes with `CanAccessAudit` ([contract](auditor-api-contract.md)) | Current client consumes routes; verify scoped hosted journeys. Audit records read-only; permitted audit findings and exceptions are separate writes |
| Auditor audit trail | Internal Auditor | `audit-logs/` list and detail admit the Auditor group (`CanAccessAudit`) with every module | Agrees |
| Board Reports | Board Member | `reports/` and its catalogue, history and export use Internal with report-level rules. `admin/dashboard/summary/` uses `IsSystemAdmin`. | Partial. A Board-only account can read the catalogue and its authorized history. Report generation requires Finance, department assignment or administrator permissions depending on the report. Admin analytics is denied. |
| Supplier Dashboard, Opportunities / RFQs, Supplier Requisition Details, My Quotations, Messages | Supplier | `suppliers/me/rfqs/`, clarifications, quote and quotations resources, `IsActiveSupplier`; profile/doc reads also used on dashboard | Scoped. RFQ list and actions require an active account |
| Company Profile and Supporting Documents | Supplier | `suppliers/me/` and document routes, `IsSupplier` with object/action checks | Scoped. Uploads are checked for 5 MB before sending. Editing details and replacing files wait for the backend |
| Contracts / Awards, Purchase Orders, Deliveries | Supplier | `suppliers/me/awards/`, purchase-order detail, acknowledge, dispute and delivery updates, `IsActiveSupplier` | Scoped |
| Invoices & Payments | Supplier | No verified live Supplier data call; Finance invoices use `CanAccessFinance` | Availability message. Waiting for a supplier-scoped invoice and payment view |
| Overview, Delivery Tracking, Receive Goods, Purchase Orders and Goods Received Notes | Store Manager | `stores/purchase-orders/`, `stores/receipts/`, receipt verification, discrepancies, photos and score. `IsReceivingStoreManager`; selected reads also allow Procurement | Agrees. The intake list contains orders eligible to receive |
| Inventory & Stock | Store Manager | `stores/stock/`, detail, movements and adjustments; `stores/issues/` and detail, `IsReceivingStoreManager` with some Procurement reads. `departments/` GET uses `IsStoreManager` | Agrees |
| Reports & Analytics | Store Manager | `stores/sage-sync/`, detail, export and manual sync, receipt retry, and `stores/reports/consumption/`; `IsReceivingStoreManager`, with Procurement permitted on some reads | Agrees |
| Goods Return Notes | Store Manager | No live return-note route. See backend requests | Unavailable message only |
| Notifications | All seven scoped profiles and Board Member | `notifications/`, `IsActiveUser` with user-specific records; dedicated Finance routes, `CanAccessFinance` | Shared access agrees. The Finance page uses dedicated Finance notifications. Budget Holder uses the same page on its own `notifications/` feed |
| Personal settings | Department Head via its Profile, Budget Holder, Finance, CFO, Procurement, Board Member | `users/me/`, `IsActiveUser`, `IsInternalUser`, `IsNotStoreManager` | Agrees for remaining roles |

## Removed destinations

| Role | Destination | Reason |
| --- | --- | --- |
| Budget Holder | Audit trail | Shared audit requires Procurement privileges. Finance audit requires Finance privileges. |
| CFO | Purchase Orders | The page only called the shared purchase-order list, which grants GET to Procurement or Stores. |
| Supplier and Store Manager | Personal settings | The page's profile reads and writes use the internal `users/me/` view. Supplier Company Profile remains available. |
| Store Manager | Internal purchase-request creation and edit | Requisition data uses `IsNotStoreManager`. Store receipt entry remains available. |

## Role selection and deep links

The exact Supplier and Store Manager group names take precedence over internal groups, with Supplier first if both are present. Other precedence is administrator, general user, Department Head, Budget Holder, Procurement, legacy supplier aliases, contract officer, CFO, Finance, legacy Stores aliases, and Board aliases. Unknown-only groups show Access Not Configured. Finance recognizes only Finance and Finance Officer, while CFO recognizes CFO and Chief Financial Officer. Procurement Manager resolves to Procurement. Case and surrounding whitespace are normalized in the UI. Group precedence does not grant underlying Django permissions.

The authenticated app checks direct addresses before mounting the workspace. Restricted links go to the role's landing page with a short message. Department Head uses its separate supported address set. Existing sidebar controls still use role capabilities and page allowlists. Role Preview is unchanged.

Evidence: [Board permissions](../../pms-backend/evaluations/permissions.py), [Board views](../../pms-backend/evaluations/views.py), [Django core permissions](../../pms-backend/core/permissions.py), [requisition views](../../pms-backend/requisitions/views.py), [audit views](../../pms-backend/audit/views.py), [profile views](../../pms-backend/users/views.py), [supplier views](../../pms-backend/suppliers/views.py), [Stores views](../../pms-backend/stores/views.py), [reports views](../../pms-backend/reports/views.py), [notification views](../../pms-backend/notifications/views.py), [role profiles](../src/access/roleProfiles.ts), and [workspace addresses](../src/app/routes/workspaceAddress.ts).

### Supplier registration invitations

- Procurement staff can list, create, resend and revoke invitations in Supplier Management. Internal auditors can view invitations from Procurement records, with no write controls. The backend enforces access.
- Public supplier registration requires an invitation link and an email verification code. Pending suppliers can sign in to complete their profile and upload documents.
- Procurement can invite a new address from a saved RFQ. It does not count towards the minimum before approval. RFQ delivery status determines whether the list says the supplier was invited.
