# Frontend alignment progress

Branch: `feature/frontend-alignment`. Base: `stores/suppliers` at `c8a8e46`.
Part 2 continues on feature/frontend-alignment-part2 from dev at c476bba.

| ID | Task | Status | Commits | Notes |
| --- | --- | --- | --- | --- |
| T0 | Setup and automatic endpoint check | DONE | `06ff488`, `d0a4135` | Baseline and screen inventory recorded. Static endpoint results need contract review. |
| T1 | Client foundation | DONE | `fb2ac8a`, `43a1aac`, `6935e78`, `7345d2e`, `6abb3cd` | One CSRF retry, field errors and session-expired sign-in. Type checks, lint and Node tests pass. |
| T2 | Safety helpers | DONE | `48f837a`–`835b2ed`, `10b41e3`, `ab1db0c` | Final local pass verified. Broader storage and date changes are recorded for the screen tasks. |
| T3 | Role access matrix and route guards | DONE | `c3cddf3`–`54901b2` | Role groups and direct links aligned. Finance audit destination awaits client wiring in T4a. |
| T4a | Finance and CFO audit, reports and escalation | DONE | `ad9a9f3`–`d62e794` | Scoped audit live. Finance report activity remains hidden. Manual escalation removed. |
| T4b | Finance and CFO decisions and notifications | DONE | `b1bc752`–`7e1e9bb` | Finance decisions require confirmation. Finance notifications use scoped routes and server due dates. |
| T4c | Finance and CFO invoices, payments and document verification | DONE | `3c23b87`–`0a10d90` | Live invoice and document decisions. Payments show server checks. Budget fixtures removed from review. |
| T5a | Stores purchase orders and receipts | DONE | `5843a2f`–`b4c7f79` | Intake search, live receipt drafts and verification replace demo data. |
| T5b | Stores discrepancies, photos and scores | DONE | `b8a1b64`–`39d30cb` | Receipt problems, private photos, resolution and verified-only scoring are live. |
| T5c | Stores stock, issues and adjustments | DONE | `09a995f`–`7927ca0` | Live inventory, reorder levels, movements, issues and opening balances. |
| T5d | Stores Sage, consumption, dashboard and notifications | DONE | `6e13bb0`–`b3a5bbf` | Live reports, Sage actions and counts. Return notes have a documented backend gap. |
| T6 | Department Head | DONE | `24a624e`–`862f1ad` | Owner-scoped drafts, real profile and budgets, shared reason dialogs and honest support state. |
| T7 | Budget Holder | DONE | `49f4992`–`ba30516` | Live workflow stages, shared reason dialogs, and a clear purchase-order access gap. |
| T8 | Procurement | DONE | `8770e30`–`0532028` | Live supplier review and direct purchases, contract access gap, and unused budget client removed. |
| T9 | Supplier | DONE | `a950caf`–`4f10cbf` | Public registration, resumable quote attachments, order decisions and spreadsheet downloads. |
| T10 | Edge and token page headers | DONE | `a312e86` | Report-only CSP, cache headers and token referrer policy. Caddy validation unavailable. |
| T11 | Final pass and report | DONE | `2da3f2a`–`98c7df8` | Stale tests fixed, inactive Supplier notice restored, demo and jargon removed, docs consolidated, opt-in responsive sweep. |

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

## Baseline

- App and test TypeScript configurations pass with `--noEmit --incremental false`.
- Oxlint reports 175 warnings and zero errors. The Node unit suite passes 44 of 44 tests.
- Vitest/Playwright tooling dependencies were absent in the preceding audit. No packages installed.
- `/tmp/pms-schema.yml` contains the generated OpenAPI schema. Spectacular reports 88 warnings and 183 errors, including incomplete serializer inference.
- Run `node /tmp/pms-check-connectivity.cjs` from the frontend root to refresh `/tmp/connectivity.tsv`. Baseline candidate rows with Django auth fallback: 208 EXISTS, 39 MISSING, 97 UNRESOLVED, zero WRONG METHOD. These are source call sites, not distinct operations. Dynamic routes/methods and incomplete schema entries require Django-source checks. The scan does not establish payload or role compatibility.

## T1 verification

- App and test TypeScript configurations pass. Lint remains at 175 warnings and zero errors. All 44 Node test files pass, including the expanded auth cases.
- Added a Playwright case for the Finance session-expired banner. Playwright is unavailable in this checkout, so this browser case remains unrun.
- Static connectivity after T1: 209 EXISTS, 39 MISSING, 97 UNRESOLVED, zero WRONG METHOD. The extra resolved call refreshes CSRF. The scan uses Django URL and view definitions for the three auth routes absent from OpenAPI.
- Role Preview retains its existing configuration. The main shell uses the authenticated profile. A seeded Department Head identity affects API requests only in development, sending the preview header and omitting cookies on applicable requests. Production builds strip any caller-supplied preview header and use cookies for authenticated calls. Explicit public requests still omit cookies.

## T2 checkpoint

- Browser report and operational CSV exports in scope use the shared cell encoder. Tests cover all six formula prefixes, real negative numbers and leading-zero identifiers. Administrator-specific export pages were left alone.
- Payment, Finance budget review and Department Head help draft keys now use the authenticated user ID. Old unscoped versions are discarded because their owner is unknown. Successful logout clears the current user's copies. Tests cover two accounts and logout.
- Remaining storage review: `gh-profile` and its shared profile readers and writers, legacy `gh-drafts` and `gh-requisition-drafts`, account-scoped `greenhill.catalogue-cart.<id>` logout cleanup, `greenhill.technical-specification-delegations`, `greenhill.department-head.pending-approvals`, `greenhill.department-head.viewed-approvals.v1`, `greenhill.budget-holder.approvals-completed`, and `greenhill-store-demo-grns`, `greenhill-store-demo-last-grn`, `greenhill-store-demo-returns`. Check Supplier category settings for locally persisted supplier-related text. Theme, layout, language, notification preferences, the active supplier tab and the dedicated development preview controls are separate from operational records.
- Kampala date helpers have tests for the three requested instants and date-only API values. Converted Procurement Reports, Procurement Officer Dashboard, Procurement Deliveries, Finance Financial Coding, Finance Audit Trail and Supplier Dashboard.
- Remaining date review includes shared Reports and request lists, Department Head reporting and calendar controls, Finance invoice filters, remaining Supplier message, quotation and delivery dates, sourcing and external approval date inputs, Stores fixtures, and any other local-calendar business rules in the in-scope screens. Leave elapsed-time calculations and ISO instants alone where the code correctly measures a duration or transmits an instant.
- Static connectivity is unchanged from T1. No screen was rendered for visual verification. T3–T11 have not started.
- Checkpoint verification passed for the app and test TypeScript configurations, with 173 lint warnings and zero errors. All 47 Node test files passed. Playwright and Vitest remain unavailable.

## T2 resume checkpoint

- All three T0 files in `/tmp` were present. The resume app/test type checks and 47 Node test files passed before work continued.
- `2eeab80` scopes the selected Supplier RFQ ID to the authenticated account, discards the unscoped value, and clears the departing account on logout. Added a two-account test.
- `6e434b1`, `e71e59f`, `6f7f38e`, `9737a8c`, and `a125f72` move Supplier delivery, purchase order, award, quotation-list, and document dates to the Kampala formatter. Document expiry badges now count Kampala calendar days.
- `57027a0` removes the write-only approval ID list and clears its old key on logout. `835b2ed` uses the Kampala year for Finance request references.
- T2 remains the first unfinished task. The remaining storage and date review listed above is still open. The endpoint inventory has the same counts as before.
- Resume checkpoint verification: app and test TypeScript checks passed, all 48 Node test files passed, and lint reported 172 warnings and zero errors. Static connectivity remains 209 EXISTS, 39 MISSING and 97 UNRESOLVED.

## T2 final pass

- The backend had moved to `dev` at `561d242` after the previous snapshot. Regenerated the schema and connectivity table under `/tmp` using the existing checker. The pre-change app/test type checks and all 48 Node test files passed.
- `10b41e3` scopes the Budget Holder approval count to the signed-in account, discards its legacy unscoped key, and clears the departing account's count on logout. Logout also removes the unused legacy request draft keys. `ab1db0c` uses the server timestamp and the Kampala formatter for Supplier messages.
- This final pass was intentionally local. Carry forward the shared profile cache and cart cleanup, Department Head approval badges and specification delegation storage, Stores demo persistence, and Supplier category settings to the relevant screen tasks. Also carry forward date handling in shared reports and request lists, Department Head reporting and calendar controls, Finance invoice filters, the remaining Supplier date views, sourcing and external approval inputs, and Stores screens. No visual checks were performed.
- Final verification passed for app and test TypeScript configurations, all 48 Node test files, and lint with 172 warnings and zero errors. Connectivity remains 209 EXISTS, 39 MISSING, 97 UNRESOLVED and zero WRONG METHOD for the static candidates. T3 is next.

## T3 verification

- Starting branch was clean at `296b170`. The schema and connectivity output still matched backend `dev` at `561d242`. No backend files changed.
- The [workspace matrix](access-matrix.md) records role precedence, permission mismatches, removed destinations and follow-up work. Direct-address tests cover all seven roles. Finance and CFO can open Audit trail, which shows an unavailable message until T4a wires the existing Finance audit API.
- Final app and test TypeScript checks passed. Lint reported 172 warnings and zero errors. All 49 Node test files passed. Playwright and Vitest remain unavailable. The seven added browser cases and visual layout remain unverified.
- Static endpoint results remain 209 EXISTS, 39 MISSING, 97 UNRESOLVED and zero WRONG METHOD. The scanner includes retained client modules even when their pages are unreachable.
- Milestone 1 depends on the checked-in Django session, internal requisition, profile, shared notification, Supplier portal, Stores and PO permission contracts. The Finance audit list and detail endpoints also exist on backend `dev`, with frontend integration next in T4a.

## T4a verification

- App and test TypeScript checks, changed-file lint with zero errors, and the two audit and API Node test files passed. Static connectivity is 211 EXISTS, 37 MISSING, and 97 UNRESOLVED. The Finance budget dashboard measures money, so the existing conditional that hides Finance and CFO activity cards stays in place. The overview and manual escalation proposals are in backend requests.

## T4b verification

- App and test TypeScript and changed-file lint passed. All 49 Node files passed during the task, with notification and audit tests rerun after the last correction. Added two dialog UI cases. Vitest is unavailable in this checkout, so those cases were not run. Static connectivity is 215 EXISTS, 37 MISSING and 97 UNRESOLVED. The shared request detail already confirms approval, return and rejection.

## T4c verification

- App and test TypeScript checks passed. All 50 Node test files passed, including invoice API, private download, decision payload and matching tests. Lint has 168 warnings and zero errors. Added UI cases for purchase order lookup and mismatch overrides, unrun because Vitest is unavailable. Static connectivity is 226 EXISTS, 37 MISSING and 97 UNRESOLVED.
- The invoice entry and payment screens use an explicit numeric purchase order ID lookup. The payment submission remains keyed by the approved purchase request reference per Django. Finance purchase order search is recorded in backend requests. The separate ledger and mapping tabs still have reference fixtures outside the invoice workflow.

## T5a verification

- App and test TypeScript, changed-file lint with zero errors, and all 51 Node files passed. Receipt and logout tests were rerun after removing an unused fixture. Static connectivity is 233 EXISTS, 37 MISSING and 95 UNRESOLVED. Stores intake only lists orders eligible for receiving; receipt history shows completed receipts. The API supplies whole quantities and dates, but no intake monetary totals. No visual verification was performed.

## T5b verification

- App and test TypeScript, changed-file lint and the receipt quality and receiving Node tests passed. Static connectivity is 240 EXISTS, 37 MISSING and 95 UNRESOLVED. Receipts show how to record extra items before verification. Browser checks remain unrun.

## T5c verification

- App and test TypeScript, changed-file lint and the three Stores Node test files passed. Static connectivity is 249 EXISTS, 37 MISSING and 95 UNRESOLVED. Optional cost centre and purchase request values use numeric IDs. Stock shortages report the available quantity returned by Django.

## T5d verification

- App and test TypeScript passed. Tooling still reports the two pre-existing TS2307 errors for missing Playwright and Vitest modules. Lint reported 163 warnings and zero errors. All 54 Node test files passed. Vitest and Playwright are unavailable in the checkout. No visual checks were performed.
- Connectivity is 256 EXISTS, 37 MISSING, 95 UNRESOLVED and zero WRONG METHOD in the static table. Backend `dev` at `561d242` already has the Stores and Finance routes wired during this run. Sage integration depends on deployment configuration. Goods returns and Finance purchase-order lookup and analytics remain documented backend requests.
- T6 is next.

## Dev merge

- merged dev at `719b501b1769e42d9ce9cee9c3afdae313e42dc8` into `feature/frontend-alignment`.
- Preserved the Finance decisions and T3 access rules. The access matrix records the Board workspace and its backend permissions.


## Part 2 baseline and T6 verification

- Started on clean `dev` at `c476bba`. Backend inspected read-only on `dev` at `02455ea`. Regenerated the OpenAPI schema and static connectivity files in /tmp.
- Baseline app and test TypeScript passed, with 166 lint warnings, zero errors and 56 passing Node test files. The two missing test tools and Chromium were installed without tracked dependency changes. The sandboxed registry attempt failed with DNS resolution and the network-enabled run succeeded.
- T6 app, test and tooling TypeScript passed. Lint had 163 warnings and zero errors, all 56 Node files passed, and the three focused Vitest files passed all 9 tests. The Department Head Playwright suite passed 42 cases during T6, covering light, dark and phone navigation. The final 360, 768 and 1280 px sweep remains T11.
- Connectivity baseline was 258 EXISTS, 37 MISSING, 95 UNRESOLVED. After T6 it was 254 EXISTS, 38 MISSING, 94 UNRESOLVED. The scan cannot resolve dynamic draft path selection or the literal people lookup against the schema's `{kind}` route. Checked both draft scopes and the people lookup directly in Django.
- Support tickets have no backend route. Authorised attachment downloads are still waiting for the separate backend work. The Department Head report browser export retains its formula-injection protection.


## T7 verification

- Budget Holder uses assigned cost centres, department budget, budget items, budget submissions and financial period reads. The removed allocation helpers had no callers. The two remaining legacy budget calls are Finance-only and documented in backend requests. Configuration period IDs and budget financial-year IDs come from different models.
- App, test and tooling TypeScript passed. Lint had 163 warnings and zero errors. All 56 Node files passed, and the focused Vitest run passed 13 tests across seven files. Full Vitest passed 305 tests with one pre-existing Supplier CSV preview failure reproduced on the starting revision.
- Static connectivity is 254 EXISTS, 37 MISSING and 94 UNRESOLVED. The pending Procurement and Supplier checks and the full responsive sweep start after this checkpoint.
- The test-tool install reconciled the local node_modules tree. No tracked dependency file changed.
- T8 is next.


## T8 verification

- Procurement directory uses live supplier records, pending filtering, approval, rejection, account links and scoped document review and download. Staff registration already used the live create endpoint. Purchase-order dispatch and retry already display the server failure reason. The ordered-value panel stays live.
- Single-source recording uses the immutable backend purchase record for approved requests. It records justification with existing supporting document references. The API has no separate draft, approval submission or evidence upload for this record.
- App and test TypeScript passed. Lint reported 163 warnings and zero errors. Focused checks passed 18 Vitest tests and three Node test files. Connectivity is 258 EXISTS, 32 MISSING, 94 UNRESOLVED.


## T9 verification

- Supplier registration uses the public registration endpoint and explains pending approval. Quote submission retries only outstanding attachments. Purchase orders support acknowledgement with an optional note and dispute with a required reason. Supplier invoices have a documented backend gap.
- The CSV failure was a real missing toolbar action. The original file download was restored and the test now also checks the filename.
- App, test, tooling and e2e TypeScript passed after correcting the Procurement contracts layout import. Node passed 56 files. The full Vitest run passed 309 tests, and the final focused Supplier run passed five tests, including the subsequently added attachment retry test. Full Playwright is scheduled for T11.


## T11 verification

- Reviewed the interrupted run's uncommitted work. Kept: Supplier review filters use the backend Pending and Rejected states; Store Manager help explains that support requests are unavailable (no ticket route exists); the unused clarification client was removed (its route does not exist); two browser tests and the shared mock now match the intended behavior.
- Fixed a T9 bug: the Supplier "account must be active" notice was inside the data effect and never showed. It now renders, with a Vitest case.
- Removed the unreachable Department Head sample request mode and unused local delegation storage. Sign-out also clears the old delegation key. Supplier and Procurement messages no longer mention the API, backend or endpoints. Supplier profile uploads check the 5 MB limit. Procurement category settings say they are saved on this device only.
- Security checklist: route guards and the session ended message are covered by earlier tasks and browser tests. No raw HTML in in-scope screens (the admin print table escapes values). No secrets in tracked files. Browser storage holds preferences, drafts scoped to the account and a profile copy cleared at sign-out. Exceptions are in the T11 report and backend requests.
- Static connectivity with the current checker: 251 EXISTS, 9 MISSING, 53 UNRESOLVED. In-scope MISSING calls are Finance coding (two legacy budget calls) and support tickets, both recorded in backend requests. The others are System Administrator screens outside this job. UNRESOLVED rows build their paths at run time.
- Final checks: app, test, tooling and e2e TypeScript passed. Lint 160 warnings and zero errors. Node 57 files, 240 tests passed. Vitest 78 files, 312 tests passed. Playwright 131 passed and 24 skipped (the opt-in responsive sweep).
- The responsive sweep is opt-in because it takes over 15 minutes. It passed all 24 cases (eight roles at 360, 768 and 1280 px). Run it with:

  `RESPONSIVE_SMOKE=1 PLAYWRIGHT_CHROME_PATH=/usr/bin/google-chrome npx playwright test e2e/responsive-smoke.spec.ts`
