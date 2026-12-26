# Budget Holder screens progress

> Historical progress record. For current backend availability and permission contracts, use `backend-requests.md` and the actual backend source. The previous waiting-for-backend entries are not current status.


- [x] F0 Baseline checks
- [x] F1 Route, Finance parity, endpoint, and story audit
- [x] F2 Share Finance components and verify Finance output
- [x] F3 Budget dashboard and alerts
- [x] F4 Review queue and request detail
- [x] F5 Decision dialogs and segregation of duties
- [x] F6 Approval history and scoped purchase orders
- [x] F7 Reports and server export
- [x] F8 Notifications, justification, and remaining screens
- [x] F9 Final checks, access matrix, backend requests, and report

## F0 baseline at `f2f2e44`

| Check | Result |
| --- | --- |
| Lint | 0 errors, 163 warnings |
| TypeScript | All 5 configs passed |
| Node | 62 passed, 1 failed, 0 skipped |
| Vitest | 394 passed, 1 failed across 93 files. Focused rerun passed both cases. |
| Playwright | 178 passed, 15 failed, 24 existing opt-in cases skipped. System Chrome, 2 workers, 25.2 minutes. |

Node detected a mismatch between the Caddy policy hash and the inline script. The Vitest failure occurred before clicking Back, in a test with local requisition mocks that never requests approval history. Playwright reported the collapsed rail icon size in 13 cases and outdated Store Manager route expectations in 2 cases.

Baseline fixes are authorized before the standalone audit commit. F1 audit is committed as `beb91e3`.

## Baseline repair verification

- Recomputed the inline script SHA-256 and changed only the Caddy policy hash. The edge-header test passed. Caddy is unavailable on the execution host.
- Restored 20 px icons for the collapsed shared sidebar, matching the design system.
- Updated the two Store Manager browser cases to exercise a restricted Finance route and an available secondary page. The Store Manager profile now permits requester creation and omits notifications.
- The Budget Holder navigation test passed in the focused run and in the complete two-worker Vitest rerun. Its expected behavior remains correct and the backend history change is outside the mocked test path. Neither the implementation nor the test was changed for this baseline finding.
- Lint remains at 0 errors and 163 warnings. All five TypeScript configs passed. Node passed 63 of 63. Vitest passed 395 of 395 across 93 files. Playwright passed 193 tests with 24 existing opt-in cases skipped.

Baseline fix commits are `2ed24ad` (Caddy hash), `2b4e019` (collapsed rail), `7ede1a9` (Store Manager route guard), and `891fe81` (Store Manager spacing).

## F2 verification

The existing decision dialog and status badge implementations now live in shared approval and status components. Finance imports remain compatible, and both Finance and Budget Holder callers use the same decision component. Added a Finance badge DOM test for the existing label, tone and class behavior.

- Lint ran with 0 errors and 163 warnings.
- All five TypeScript configs passed. Node passed 63 of 63. Vitest passed 396 of 396 across 94 files.
- Playwright passed 193 tests with 24 existing opt-in cases skipped.

## F3 verification

The dashboard uses scoped server totals and recipient budget alerts with the Finance dashboard layout, charts and table. All five TypeScript configs, 63 Node tests and 396 Vitest tests passed. Playwright passed 196 cases, including the dashboard at 360, 768 and 1280 px, with the same 24 opt-in cases skipped.

## F4 verification

The Budget Holder queue and detail now use the Finance review layout, with the scoped list and review detail endpoints. The detail shows budget line, available balance, commitments, utilisation, justification, and scoped attachment previews. All three new browser cases passed at 360, 768 and 1280 px after correcting the test locator to use the table's named region. Lint passed with 162 warnings and 0 errors. All five TypeScript configurations, 63 Node tests, 396 Vitest tests and 199 browser tests passed. The existing 24 opt-in browser cases were skipped.

## F5 verification

Approve, return, reject and exception referral use the shared decision dialog and scoped action routes. All five focused decision cases passed, including the server explanation on an approval conflict. The review detail has no blocker explanation for an already disabled decision, recorded in backend requests.

Lint passed with 162 warnings and 0 errors. All five TypeScript configs, 63 Node tests, 396 Vitest tests and 204 browser tests passed. The 24 existing opt-in cases were skipped.

## F6 verification

Took over the uncommitted F6 draft. Kept the approval history section and its browser case. Rewrote the purchase order page on the Finance audit trail pattern: `DashboardPageLayout`, the shared `DataTable` with server search, receiving status filter and paging, and a read-only `Drawer` for `GET /api/budget-holder/purchase-orders/{id}/`. Order lines now use the backend line fields (`name`, `details`, `quantity`, `unit`, `unit_price`, `total`). Removed the unused placeholder stylesheet. Purchase orders are in the Budget Holder sidebar.

The review detail loads `GET /api/requisitions/{id}/approval-history/` on request and shows the recorded stage, decision, reviewer and reason in the shared decision history table. Finance review is unchanged.

Lint passed with 162 warnings and 0 errors. All five TypeScript configs passed. Both purchase order Vitest cases passed. The order browser case passed at 360, 768 and 1280 px, together with all nine review cases including approval history.

## F7 verification

The previous agent's F7 script was never applied; it was read as notes only. The Budget Holder reports page now renders the shared Finance report layout. That covers the shell heading with the timestamp and Refresh, the compact report builder and the report history table. The separate Budget Holder markup and its 141 lines of styles are removed. Holder filters stay as before: date range, assigned department and, where the report type supports it, request status.

Downloads go through `GET /api/reports/{id}/export/`. The backend exports only `csv` and `json` (`REPORT_EXPORT_FORMATS`), so the holder format list shows only those formats from each type's `export_formats`. Excel and PDF are not offered to Budget Holders. Finance still offers PDF, Excel and CSV built in the browser, unchanged.

Lint passed with 161 warnings and 0 errors. All five TypeScript configs passed. Two new Vitest cases cover the format guard and the export URL. The new browser case passed at 360, 768 and 1280 px. The responsive smoke and error cases passed, with the 24 opt-in cases skipped.

## F8 verification

- Notifications: Budget Holders now get the Finance notifications and pending actions page, with its summary, event alerts, filters and tabs. Their feed is the recipient endpoint `/api/notifications/` (same serializer as the Finance feed, including `open/`), and pending actions come from the scoped review queue. Finance keeps `/api/finance/notifications/`, `/api/finance/review/` and its wording.
- Justification: optional on create and edit in both request forms used by every requester role. The catalogue form labels it "Business need (optional)" and shows "No justification provided." on review. The non-catalogue form still requires the business need for an emergency request, because it doubles as the emergency justification. The Budget Holder and Finance review details show the saved justification. Department Head reviews already show it as Purpose in the shared request details page.
- Remaining page: the Exceptional Budget tab now uses the shared decision dialog with the review screen's eligibility, calls and messages, including exception referral to Finance (BH-008). It also uses the shared `DataTable` for assigned budget codes. The inline approve, return and reject controls and the unsent "Proposed resolution" preview are removed.
- The Node sidebar test now expects Purchase orders (added in F6). The validator test no longer expects a blank justification to fail.

Lint passed with 161 warnings and 0 errors. All five TypeScript configs passed. Node passed 275 of 275. The form Vitest files passed 18 of 18. Browser cases passed for notifications and the exceptional budget tab at 360, 768 and 1280 px, Finance notifications, justification on the Budget Holder and Finance reviews, and workspace spacing for every role.

## F9 final verification

| Check | Result |
| --- | --- |
| Lint | 0 errors, 161 warnings (baseline 162) |
| TypeScript | All 5 configs passed |
| Node | 275 passed, 0 failed, 0 skipped |
| Vitest | 401 passed across 95 files |
| Playwright | 241 passed, 0 failed, 24 existing opt-in cases skipped. System Chrome, 2 workers, 21.3 minutes. |

Added `e2e/budget-holder-flow.spec.ts`. At 360, 768 and 1280 px it opens the queue, opens a request, sends it back with a reason, rejects it with a reason and approves it, checking the request bodies and that the page never scrolls sideways. It also checks that the main Budget Holder pages fit at each width: overview, approval queue, budget availability, purchase orders, reports and notifications.

Updated `docs/access-matrix.md` and `docs/backend-requests.md` against backend `dev` at `080742d`. Purchase orders and report export are DONE. The approval blocker explanation stays WAITING FOR BACKEND: review detail returns eligibility, but the segregation-of-duties reason only comes back when an approval attempt is rejected.
