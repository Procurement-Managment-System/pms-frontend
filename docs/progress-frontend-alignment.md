# Frontend alignment progress

Branch: `feature/frontend-alignment`. Base: `stores/suppliers` at `c8a8e46`.

| ID | Task | Status | Commits | Notes |
| --- | --- | --- | --- | --- |
| T0 | Setup and automatic endpoint check | TODO | | |
| T1 | Client foundation | TODO | | |
| T2 | Safety helpers | TODO | | |
| T3 | Role access matrix and route guards | TODO | | |
| T4 | Finance and CFO | TODO | | |
| T5 | Store Manager | TODO | | |
| T6 | Department Head | TODO | | |
| T7 | Budget Holder | TODO | | |
| T8 | Procurement | TODO | | |
| T9 | Supplier | TODO | | |
| T10 | Edge and token page headers | TODO | | |
| T11 | Final pass and report | TODO | | |

## Screen inventory

The URLs below are frontend paths. A role landing page can also open at `/`. Public links and sign-in are checked before these workspace routes. Source registries are `src/app/routes/pagePaths.ts`, `src/access/roleProfiles.ts`, `src/config/navigation.ts` and `src/pages/DepartmentHeadWorkspace.tsx`.

- **Department Head:** `/department-head`, `/department-head/purchase-requests`, `/department-head/approvals`, `/department-head/requests/:id`, `/department-head/my-requests`, `/department-head/create-request` (alias `new-request`), `/department-head/drafts`, `/department-head/item-categorization`, `/department-head/technical-specifications`, `/department-head/reports`, `/department-head/notifications`, `/department-head/profile`, `/department-head/help-support`, `/budgets`, `/budgets/:id`.
- **Budget Holder:** `/dashboard`, `/review-requests`, `/approval-queue`, `/department-approvals`, `/incoming-requests`, `/review-request`, `/approve-request`, `/return-request`, `/reject-request`, `/purchase-orders`, `/budget-availability`, `/reports`, `/audit-trail`, `/item-categorization`, `/requests`, `/drafts`, `/notifications`, `/personal-settings`.
- **Finance:** `/finance-dashboard`, `/budget-availability`, `/approval-queue`, `/catalogue-approvals` (hidden from the sidebar), `/request-review`, `/financial-coding`, `/payments`, `/reports`, `/item-categorization`, `/requests`, `/drafts`, `/notifications`, `/personal-settings`.
- **CFO:** `/executive-dashboard`, `/approval-queue`, `/school-approvals`, `/verification-reviews`, `/configuration-approvals`, `/purchase-orders`, `/budget-utilization`, `/reports`, `/audit-trail`, `/item-categorization`, `/drafts`, `/notifications`, `/personal-settings`.
- **Procurement:** `/dashboard`, `/requisitions`, `/supplier-management`, `/sourcing-and-rfqs`, `/bid-evaluation`, `/reports`, `/purchase-orders`, `/create-purchase-order`, `/purchase-order-tracking`, `/deliveries`, `/contracts`, `/item-categorization`, `/supplier-quotations`, `/supplier-evaluation`, `/requests`, `/drafts`, `/notifications`, `/personal-settings`.
- **Store Manager:** `/dashboard`, `/inventory-and-stock`, `/delivery-tracking`, `/receive-goods`, `/goods-received-notes`, `/goods-return-notes`, `/purchase-orders`, `/reports-and-analytics`, `/notifications`, `/personal-settings`.
- **Supplier:** `/dashboard`, `/opportunities-rfqs`, `/my-quotations`, `/messages`, `/company-profile`, `/supporting-documents`, `/contracts-awards`, `/purchase-orders`, `/deliveries`, `/invoices-and-payments`, `/supplier-requisition-details`, `/notifications`, `/personal-settings`.
- **Capability-gated requisition paths:** `/requisitions/new`, `/requisitions/:id/edit`, and `/other-request`. The main shell checks `createRequisition`. In scope, the flag is set for Budget Holder, Finance, CFO, Procurement and Store Manager. Supplier has no create capability. Department Head uses the separate workspace.
- **Public:** `?supplierOnboarding`, `?supplierInvitation=:token`, `/external-approval/:token`, `/committee-evaluation/:token`. Other signed-out paths show sign-in.
