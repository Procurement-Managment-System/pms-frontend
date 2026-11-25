# Budget Holder overview cards check

Read-only check of the cards area on the Budget Holder Overview page (`src/pages/BudgetHolderDashboardPage.tsx`), against backend `dev` at `080742d`. The top bar, title, subtitle and sidebar are out of scope.

## Data sources

The page loads three sources in parallel with `Promise.allSettled`:

| Source | Call | Used by |
| --- | --- | --- |
| Budget totals | `GET /api/budget-holder/budget-overview/` (default financial year) | Budget allocated, Committed budget, Budget remaining, Spend by Department, Budget Utilisation |
| Scoped review queue | `GET /api/requisitions/review/?page_size=100`, every page followed by `listRecords` | Pending approvals, Request Status, Recent Requests |
| Recipient notifications | `GET /api/notifications/` | Budget Alerts |

Backend facts confirmed in code:

- `requisitions/budget.py` `department_budget(..., holder=user)` keeps only allocations whose cost centre is owned by the holder and active. Each department row returns `available = allocated - committed - spent` with `Decimal` values. `requisitions/budget_holder_overview.py` sums the department rows with `Decimal` for each total. The totals therefore satisfy `allocated - committed - spent = available` exactly, and the department rows add up to the totals. `pending` is reported separately and is not subtracted.
- The backend defines utilisation as `(committed + spent) / allocated` (`utilization_percent` in `department_budget`).
- `RequisitionReviewListView.get_review_queryset` gives a Budget Holder requests in their budget line scope that are at their budget stage, or have a budget reservation, or have a past Budget Holder review. The requester's own requests are excluded. `can_review` marks requests at the viewer's current stage. So the queue holds every status, not only `SUBMITTED`.
- `configuration/budget_alerts.py` creates budget alerts as `Notification` rows with `related_type="configuration.BudgetItem"`, title "High budget usage" or "Out of budget", and **no event**, so `event` is the model default `general`. `budget_exhaustion` exists as a choice but nothing sends it.

## Card by card

| Card | Fields and calculation | Correct for this holder's lines? | Finding |
| --- | --- | --- | --- |
| Pending approvals | Count of queue records with `status === 'SUBMITTED' && can_review` | Yes. Same rule as `listForBudgetHolderReview`, all pages loaded | Number correct. Opens Approval queue, not Request Review. Only card with a helper line, so the four cards are misaligned. |
| Budget allocated | `allocated` from overview | Yes | Correct. Opens Budget availability, Allocated tab. No helper line. |
| Committed budget | `committed` from overview | Yes | Correct. Opens Budget availability, Committed tab. No helper line. |
| Budget remaining | `available` from overview | Yes. Equals `allocated - committed - spent` exactly | Number correct. **Link wrong: opens Reports instead of Budget availability.** |
| Request Status | Centre: `records.length`. Segments: Pending `SUBMITTED`, Approved `APPROVED`, Returned `RETURNED`/`RETURNED_FOR_REVISION`, Rejected `REJECTED` | Queue is scoped | **Counts do not add up.** `RECEIVED`, `DELIVERED`, `VERIFIED`, `DISPUTED` and `DRAFT` are counted in the centre but in no segment. "Pending" also counts `SUBMITTED` requests waiting at another stage, so it can disagree with Pending approvals. No click-through. |
| Spend by Department | Top four `has_budget` departments by `spent` (`Number`) | Yes, same department rows that sum to the KPI totals | Uses `spent` only, no committed. When every value is 0 the chart draws empty bars. Y-axis uses full `formatMoney` of rounded thirds, so small maxima repeat labels (`UGX 1, UGX 1, UGX 0`). Long department names overlap. |
| Budget Utilisation | `spent / allocated` | Same overview totals | **Wrong measure.** Ignores committed, unlike the backend's `(committed + spent) / allocated`. Shows Spent and Allocated only. No error state: a failed overview shows a dash gauge with no message. |
| Recent Requests | Five newest queue records by `updated_at`, `status_display` badge | Yes | Newest first and correct status. Row opens the request in the Approval queue dialog. "View all" opens Review Requests. No avatar or row actions. |
| Budget Alerts | Unread notifications with `event === 'budget_exhaustion'` | Recipient feed is the holder's own | **Real alerts never show**, because the backend sends them with event `general` and `related_type` `configuration.BudgetItem`. The panel is mostly empty. "View all" opens Notifications. |

## Loading, empty and error states

All three sources share one `loading` flag, so every card waits for the slowest source. Errors are collected into one banner with a single Retry that reloads everything. Request Status, Spend by Department, Recent Requests and Budget Alerts show their own "unavailable" text. Budget Utilisation has none. A failure in one source does not blank the other cards, but no card can be retried on its own.

## Fixes before display work

1. Request Status: count every status in a segment, so the segments always add up to the centre. Split "Awaiting you" (`SUBMITTED` and `can_review`, equal to Pending approvals) from "With other approvers" (`SUBMITTED`, not `can_review`). Group later stages under Approved, and keep a catch-all only when it is non-zero.
2. Budget Alerts: treat a notification as a budget alert when `related_type` is `configuration.BudgetItem` (any case) or `event` is `budget_exhaustion`. Ask the backend to send `budget_exhaustion` (recorded in `docs/backend-requests.md`).
3. Budget remaining opens Budget availability (Available tab). Pending approvals opens Request Review.
4. Give each source its own loading, error and Retry, so one failing source affects only its cards.
5. Budget Utilisation uses `(committed + spent) / allocated` with exact decimal maths (part of display step 4).
