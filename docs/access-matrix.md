# Workspace access matrix

Checked against backend `dev` at `561d242`. Paths in the API column are relative to `/api/`. Rows group destinations only where they share the same clients or access decision. UI access permits opening a workspace, while Django also checks ownership, assignment, status and action. Public token routes and out-of-scope profiles retain their existing rules.

**Internal** below means the view combines `IsAuthenticated` or `IsActiveUser`, `IsInternalUser` and `IsNotStoreManager`. **Scoped** means class-level access agrees for the role, with record or action checks still applying.

| Page or destinations | Frontend roles | API and backend permission | Agreement |
| --- | --- | --- | --- |
| Department Head overview and purchase requests | Department Head | `department/dashboard/` and `requisitions/my/`, Internal | Scoped to department or requester |
| Department Head approvals and approval detail | Department Head | `requisitions/review/`, detail, approval, return and rejection actions, Internal plus workflow checks | Scoped |
| Budgets and budget detail | Department Head | `requisitions/budget/`, Internal and department scope | Scoped. Data review in T6 |
| My Requests, Requests and detail, Drafts, Create Purchase Request, shared request creation and edit | Department Head, Budget Holder, Finance, Procurement. CFO may create and open drafts | `requisitions/my/`, `requisitions/`, detail, submit, tracking, approval history and attachments, Internal with requester and reviewer scoping | Class coverage agrees. Verify legacy paths by screen |
| Item Categorization | Department Head, Budget Holder, Finance, CFO, Procurement | Catalogue category and item reads, `IsStoreManagerReadOnly`; request writes, Internal | Scoped |
| Technical specifications | Department Head | Requisition delegation and specification routes, Internal and assignment checks | Scoped. Local storage follow-up in T6 |
| Profile | Department Head | `auth/session/` and `users/me/`, signed-in session and Internal | Agrees |
| Help & Support | Department Head | Legacy frontend support-ticket calls | Contract review in T6 |
| Budget Holder dashboard, Request Review, Approvals, Department approvals, Incoming requests, Review, Approve, Return and Reject | Budget Holder | `requisitions/review/`, `requisitions/`, decision actions, cost-center and budget lookups, Internal with department/approval checks | Scoped |
| Budget availability, including allocated, available, committed and exception views | Budget Holder, Finance | Budget view uses `requisitions/budget/`, budget items/submissions and lookup resources, Internal; Finance uses `finance/budget-dashboard/`, `CanViewFinanceBudget`; some legacy helper paths remain | Partial. T4c and T7 |
| Budget Holder Purchase Orders | Budget Holder | Current sample screen has no live call. `purchase-orders/` GET requires `CanAccessProcurement\|IsStoreManager` | No permitted live supply from this API. T7 |
| Finance Dashboard, Approvals, Request Review, Catalogue approvals | Finance | `finance/review/` and Finance decision routes, `CanAccessFinance`; shared request actions use Internal plus workflow checks | Scoped. Escalation call and review differences are T4a/T4b |
| Financial coding and Payments | Finance | Budget and lookup calls have Internal or Finance checks; `finance/payments/` is `CanAccessFinance`; invoice and verification paths are also Finance-scoped | Payments access agrees. Invoice UI still uses fixtures. T4c |
| Executive Overview, Approval queue and Verification reviews | CFO | `requisitions/` and `requisitions/review/`, Internal; `finance/review/`, `CanAccessFinance`; `budget-submissions/`, Internal with scoping; dashboard still calls `purchase-orders/`, `CanAccessProcurement\|IsStoreManager` | Partial. The dashboard PO query is denied for ordinary CFO-only users |
| School approvals and Configuration approvals | CFO | `configuration/changes/` and review actions, Internal with assigned reviewer checks | Scoped |
| Budget oversight | CFO | `finance/budget-dashboard/`, `CanViewFinanceBudget`, and financial period lookups | Scoped |
| Audit trail | Finance, CFO | Existing component calls `audit-logs/` and detail, `CanAccessProcurement`. Intended `finance/audit-logs/` list and detail require `CanAccessFinance` | Navigation agrees with intended API. Existing client still denied for ordinary Finance/CFO. T4a |
| Procurement dashboard and Requisitions | Procurement | `requisitions/`, review/tracking, Internal; solicitation reads and Procurement operations, `CanAccessProcurement`; legacy procurement budget summary helper | Partial. T8 |
| Supplier Management, Sourcing & RFQs, Supplier Quotations, Supplier Evaluation, Bid Evaluation and committee | Procurement | `suppliers/`, supplier actions and review, `requisitions/solicitations/`, `procurement/bid-evaluations/`, committee operations, Procurement permission and workflow checks | Scoped for current resources. Legacy callers are T8 |
| Purchase Orders, Create Purchase Order, Purchase Order Tracking, Deliveries | Procurement | `purchase-orders/` list/detail and delivery updates, `CanAccessProcurement\|IsStoreManager` for read where supported; generation and dispatch, `CanAccessProcurement`; requisition reads, Internal | Agrees for Procurement |
| Procurement Contracts | Procurement | Sample screen. Related live `contracts/` uses `ContractAccess`, typically contract officer, CFO, staff or superuser | No confirmed live supply for Procurement-only accounts. T8 |
| Reports | Department Head, Budget Holder, Finance, CFO, Procurement | `reports/` and types/detail are Internal with scope checks; Department Head also calls `department/dashboard/`; shared overview calls `admin/dashboard/summary/`, `IsSystemAdmin`; Procurement uses shared audit, `CanAccessProcurement` | Partial. Keep reports and correct ordinary Finance/CFO overview in T4a |
| Supplier Dashboard, Opportunities / RFQs, Supplier Requisition Details, My Quotations, Messages | Supplier | `suppliers/me/rfqs/`, clarifications, quote and quotations resources, `IsActiveSupplier`; profile/doc reads also used on dashboard | Scoped. Pending-account UX is T9 |
| Company Profile and Supporting Documents | Supplier | `suppliers/me/` and document routes, `IsSupplier` with object/action checks | Scoped |
| Contracts / Awards, Purchase Orders, Deliveries | Supplier | `suppliers/me/awards/`, purchase-order detail, acknowledge, dispute and delivery updates, `IsActiveSupplier` | Scoped |
| Invoices & Payments | Supplier | No verified live Supplier data call; Finance invoices use `CanAccessFinance` | T9. Classify real Supplier contract before wiring |
| Dashboard, Inventory & Stock, Delivery Tracking, Receive Goods, Goods Received Notes, Goods Return Notes, Purchase Orders, Reports & Analytics | Store Manager | Demo screens. Target `stores/` uses `IsReceivingStoreManager` or `IsStoreManager`, depending on view. Shared Notifications is separate | Target scope agrees for supported receiving and stock workflows. T5a–T5d |
| Notifications | All seven scoped profiles | `notifications/`, `IsActiveUser` with user-specific records; dedicated Finance routes, `CanAccessFinance` | Shared access agrees. Finance migration is T4b |
| Personal settings | Department Head via its Profile, Budget Holder, Finance, CFO, Procurement | `users/me/`, `IsActiveUser`, `IsInternalUser`, `IsNotStoreManager` | Agrees for remaining roles |

## Removed destinations

| Role | Destination | Reason |
| --- | --- | --- |
| Budget Holder | Audit trail | Shared audit requires Procurement privileges. Finance audit requires Finance privileges. |
| CFO | Purchase Orders | The page only called the shared purchase-order list, which grants GET to Procurement or Stores. |
| Supplier and Store Manager | Personal settings | The page's profile reads and writes use the internal `users/me/` view. Supplier Company Profile remains available. |
| Store Manager | Internal purchase-request creation and edit | Requisition data uses `IsNotStoreManager`. Store receipt entry remains available. |

## Role selection and deep links

The exact Supplier and Store Manager group names take precedence over internal groups, with Supplier first if both are present. Other precedence is administrator, general user, Department Head, Budget Holder, Procurement, legacy supplier aliases, contract officer, CFO, Finance, and legacy Stores aliases. Unknown-only groups show Access Not Configured. Finance recognizes only Finance and Finance Officer, while CFO recognizes CFO and Chief Financial Officer. Procurement Manager resolves to Procurement. Case and surrounding whitespace are normalized in the UI. Group precedence does not grant underlying Django permissions.

The authenticated app checks direct addresses before mounting the workspace. Restricted links go to the role's landing page with a short message. Department Head uses its separate supported address set. Existing sidebar controls still use role capabilities and page allowlists. Role Preview is unchanged.

Evidence: [Django core permissions](../../pms-backend/core/permissions.py), [requisition views](../../pms-backend/requisitions/views.py), [audit views](../../pms-backend/audit/views.py), [profile views](../../pms-backend/users/views.py), [supplier views](../../pms-backend/suppliers/views.py), [Stores views](../../pms-backend/stores/views.py), [reports views](../../pms-backend/reports/views.py), [notification views](../../pms-backend/notifications/views.py), [role profiles](../src/access/roleProfiles.ts), and [workspace addresses](../src/app/routes/workspaceAddress.ts).
