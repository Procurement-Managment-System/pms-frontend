# Budget Holder screens audit

Read-only audit against frontend baseline `f2f2e44`. Route names below come from `src/access/roleProfiles.ts`, `src/config/navigation.ts`, and the render branches in `src/app/admin/AdminApp.tsx`. Backend comparisons use the read-only backend handoff and its generated OpenAPI schema. The backend's checked-in `schema.yml` predates the handoff routes.

## Routes and Finance parity

| Budget Holder route | Budget Holder implementation and content | Finance counterpart | Differences observed |
| --- | --- | --- | --- |
| Dashboard | `BudgetHolderDashboardPage.tsx`, budget totals, review activity, shortcuts | `FinanceDashboardPage.tsx` | Separate dashboard and card markup, holder-specific summaries and shortcuts. No alerts panel. |
| Review Requests, Approval queue, Incoming requests | `BudgetApprovalPage.tsx`, filtered review lists | `FinanceApprovalsPage.tsx`, `FinanceApprovalQueuePage.tsx` | Multiple entry points and titles. Holder has separate queue layout, filters, paging, export and decision controls, plus a shell toggle for department proposals. |
| Review request | `BudgetApprovalPage.tsx`, focused request and budget review | `FinanceRequestReviewPage.tsx` | Holder embeds review in the queue and can open the first pending record. Detail sections, status and action presentation differ. |
| Approve request, Return request | `BudgetApprovalPage.tsx` mounts `BudgetHolderApproveRequestPage.tsx` or `BudgetHolderReturnRequestPage.tsx` | Finance review with `FinanceDecisionDialog.tsx` | Holder uses dedicated action screens and inline controls. Return-to-queue navigation has a failing baseline test. |
| Reject request | Registered role route, with reject UI inside `BudgetApprovalPage.tsx` | Finance review decision dialog | No matching standalone render branch for the registered route. |
| Department approvals | `BudgetHolderDepartmentApprovalsPage.tsx`, individual and bulk review of department proposals | No equivalent Finance workflow | Accessed through the approval workspace. Separate filters, decision note and feedback. |
| Budget availability | `BudgetHolderAllocatedBudgetPage.tsx`, `BudgetHolderCommittedBudgetPage.tsx`, `BudgetHolderBudgetAvailabilityPage.tsx`, `BudgetHolderExceptionalBudgetPage.tsx` and `BudgetSubmissions` | `FinanceAllocatedBudgetPage.tsx`, `FinanceBudgetAvailabilityPage.tsx` | Holder adds Committed and Exceptional tabs, per-tab actions and submissions. Finance has a Cost Centre tab. |
| Purchase orders | `BudgetHolderPurchaseOrdersPage.tsx`, unavailable message only | No equivalent Finance order workspace | Neither scoped list nor detail is wired. The route is absent from the holder sidebar. |
| Reports | Shared `ReportsPage.tsx` | Same page in Finance mode | Holder defaults to Department Spending, all dates and CSV, with department filters. Shared download builds the file in the browser. |
| Notifications | `NotificationsPage.tsx` renders `ApiNotificationsList` through `ModulePage.tsx` | `FinanceNotificationsPage.tsx` | Finance uses a different notification collection, filtering and detail actions. The shared header independently polls recipient notifications for the bell count. |
| Personal settings | Shared personal settings workspace | Shared personal settings workspace | Shared route. |
| Create Requisition, Item Categorization, Requests, My Drafts | Shared requisition form, catalogue, requester list and drafts | Shared requester tools where role access permits | Holder requester list uses “My requests”. The shared form already has a justification step. |
| Approval history | Request-level history | `FinanceAuditTrailPage.tsx` for Finance activity | Holder has no dedicated approval history route. Keep the Finance audit route guarded. |
| Alerts | Recipient notifications | Finance dashboard and notification workspace | Holder dashboard has no budget alert panel. |

## Browser addresses

- Dashboard is the landing page at `/`, with `/dashboard` registered for the Dashboard destination.
- Review addresses are `/review-requests`, `/approval-queue`, `/department-approvals`, `/incoming-requests`, `/review-request`, `/approve-request`, `/return-request`, and `/reject-request`.
- Budget and activity addresses are `/budget-availability`, `/purchase-orders`, `/reports`, and `/notifications`.
- Requester and account addresses are `/requisitions/new`, `/item-categorization`, `/requests`, `/drafts`, and `/personal-settings`. The shared router also handles requisition edit links and request selection in the query string.
- Dedicated approvals history and alerts addresses are absent. Finance-only audit and payments destinations remain restricted.

Both roles use the shared shell. Holder-specific sidebar entries and content styling diverge from Finance. The table describes source-level differences. Verify the rebuilt layouts at 360, 768 and 1280 px as part of each screen task.

## Endpoint findings

| Area | Existing frontend call or gap | Backend contract |
| --- | --- | --- |
| Dashboard | Reads `GET /api/auth/session/` and `GET /api/cost-centers/assigned/`, then calls `GET /api/requisitions/budget/` for each assigned department and reads the review collection. Aggregation drops failed department calls when at least one succeeds, which can understate totals. | `GET /api/budget-holder/budget-overview/` is available and accepts `financial_year`. The overview returns `allocated`, `pending`, `committed`, `spent`, `available`, period metadata, currency, and department totals with `has_budget`. Use these values directly. |
| Queue and details | `listReview`, `getReview`, and ancillary `getVisible` lookups. Department balances come from the budget adapter. | `GET /api/requisitions/review/`, `GET /api/requisitions/review/{id}/`, and `GET /api/requisitions/{id}/` are scoped. The list accepts `page`, `page_size` and `search` and returns a page of normalized requisitions. Review detail exposes exact decimal strings, `available_actions`, line names and attachments. The frontend accepts string estimates and already models department totals. Preserve missing budget values and backend decision eligibility. |
| Decisions | Approve, return, reject and budget exception use requisition actions. | `POST /api/requisitions/{id}/approve/`, `return/`, `reject/` and `budget-exception/` exist. The frontend sends `comment` for approve and `reason` for return, reject and referral, matching the action schema. Approval uses independent stages and configured limits. Reject requires a reason. Exception referral goes to independent Finance review. |
| Budget tabs | Department budget snapshots, budget items, `GET /api/financial-periods/`, budget submission options and tracked requests. The exceptional tab calls approve, return and reject directly. | `GET /api/requisitions/budget/` and `GET /api/budget-items/` apply line scope. Check period filters and response fields against each tab. |
| Request evidence | Shared requisition detail and attachment UI. | Shared file and download calls, tracking and approval-history routes enforce holder visibility. Approval history identifies the branch that returned a request. |
| Purchase orders | No call. | `GET /api/budget-holder/purchase-orders/` and `GET /api/budget-holder/purchase-orders/{id}/` both use dispatched order and budget line scope. The list supports `department`, `receiving_status`, `q`, `page` and `page_size`, and returns a paginated collection. Detail includes lines, delivery address, terms and dispatch date. |
| Reports | Types, history, generate, detail. Download fetches detail and builds CSV, Excel or PDF locally. | `GET /api/reports/types/`, `GET/POST /api/reports/`, `GET /api/reports/{id}/` and `GET /api/reports/{id}/export/` exist. Server export takes `export_format=csv` or `json` and returns a file. Holder UI currently offers Excel and PDF that the server does not export for this audience. Older unscoped snapshots must be regenerated. |
| Department proposals | `GET /api/configuration/changes/?assigned=true&include_reviewed=true&kind=Department` and `POST /api/configuration/changes/{id}/review/`. | Review response updates the proposal status. The collection is separate from requisition review. |
| Alerts and notifications | `GET /api/notifications/`, `POST /api/notifications/{id}/read/` and `POST /api/notifications/read-all/`. Finance uses its own notification namespace. | Recipient notifications can carry budget alerts. Threshold and repeat interval are configured by administrators. |
| Personal settings | Reads and updates `/api/users/me/` with profile fields. Language and theme are handled in the shared settings UI. | Profile detail is documented in OpenAPI. |
| Budget submissions | Reads `/api/budget-submissions/` and `options/`. Authors can extract a file, submit rows, and download a template. | The collection, options, extract, template, and detail download routes exist. Review is a separate action carried by the shared component. |
| Create and edit requests | `CreateRequisitionModal.tsx` already exposes justification. `RequisitionMapper.ts` reads it from persisted requests and includes it in create/update payloads. The non-catalogue form maps Business Need into the same field. | Optional `justification` is accepted by `POST /api/requisitions/my/` and `POST /api/requisitions/` and their detail PATCH routes. Review returns it. |

## Story coverage

| Story | Current coverage and gap |
| --- | --- |
| BH-001 | Dashboard shows budget summaries. Connect the aggregate overview. |
| BH-002 | Request and availability pages show budget checks. Verify line balance, commitments and utilisation together. |
| BH-003 | Queue and detail exist. Verify scoped attachment handling and display justification. |
| BH-004 | Approve action exists. Reuse the Finance dialog and honor server eligibility. |
| BH-005 | Return action exists. Fix return-to-queue behavior and reuse the Finance dialog. |
| BH-006 | Reject action exists. Verify required reason and align dialog. |
| BH-007 | Backend blocks independent-stage violations. Surface its reason consistently. |
| BH-008 | Exception referral exists from review. Verify UI supports approval-limit and insufficient-funds referral. |
| BH-009 | Recipient notifications exist. Add dashboard panel. |
| BH-010 | Reports generate from the server. Move Holder exports to the server download. |

The server accepts blank ordinary justification, while the shared form currently requires it on submission. Test create, edit, draft reopening and returned-request resubmission before changing this rule. The shared `RequestDetailsPage.tsx` already shows the saved purpose. Verify the dedicated Budget Holder decision screens, Department Head approvals detail and `FinanceRequestReviewPage.tsx` display the same saved field. Emergency justification remains a separate field.

The purchase order placeholder and registered reject route are confirmed unfinished surfaces. The dashboard and purchase order code examined here have no runtime sample records, and the purchase order test explicitly expects the placeholder. `NotificationsPage.tsx` still defines an illustrative `initialNotifications` dataset in the unused notifications presentation. The Budget Holder route renders `ApiNotificationsList` and uses live records.

### Review and notification behavior

- The Holder queue has local export and refresh controls, a separately styled action view, and queue-specific pagination. Finance has its own approval queue, review filters, status badges and shared decision dialogs. Queue/sidebar counts must use the same live review scope as the table.
- The Holder review deep link opens a separate shared requisition details component with history and attachments. Finance opens a detail surface in its own review page. The Holder page uses desktop-width grids and wraps utility controls at narrower widths. Finance uses its own review breakpoints and scrollable tables.
- Budget Holder notifications currently show unread records, include a role-specific event alert panel and provide one-click mark-read. Finance adds age, urgency, department and status filters, and combines finance notifications with pending requests.
- The shared Reports component changes initial filters, report audience and options for the Holder. Its shared layout already handles viewport changes. Budget Holder budget tabs still use individual tables and toolbars with independent breakpoint rules.
