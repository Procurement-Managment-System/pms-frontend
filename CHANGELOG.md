# Changelog

Project changes are recorded here so dashboard and design-system work stays reviewable.

## 2026-12-26

- Standardize workspace table columns, headers and draft titles on left alignment. Preserve printed document previews and leave request icons unchanged.

- Stop repeated staff SSO redirects; show a lightweight GreenHill sign-in screen, handle expired sessions explicitly, and bound failed session checks with a retry. Preserve supplier sign-in and backend authorization.

- Render only the current session photo supplied by the backend. SSO now uses the verified Google picture claim, otherwise account initials; remove the independent legacy profile fetch.

- Refine My requests table ID and title typography to medium weight and align the summary with Approved instead of Delivered. Approved is counted separately from In progress; delivery remains an available status filter.

- Keep the administrator directory avatar square and its initials on one line at every responsive breakpoint; preserve wrapping of long account details.

- Requester submission success now shows one concise awaiting-assignment notice rather than internal staffing configuration details. Retain server warnings for routing logic and preserve true blocking errors; administrator-specific actionable staffing reporting is a separate follow-up.

- Use the signed-in account's session photo consistently, including restrictive roles; only verified same-account legacy profile data is used as fallback. Use actual account initials when no photo exists, never dashboard demo identity.

- Remove the redundant administrator dashboard eyebrow and subtitle, correct mobile/tablet lower-card grid spans and allow user-directory details to wrap cleanly. The dedicated user-management page and existing dashboard summaries remain available.

- Avoid redundant General User workspace selection for operational roles whose own workspace already contains owner-scoped requester pages. Preserve real multi-role workspace choices, supplier/store restrictions and the Finance/CFO fallback pending personal-request routing alignment.

- Profile popover dismisses on outside pointer interaction and Escape, while internal controls remain usable and Escape returns focus to its trigger.

- Final guidance consistency pass: removed historic image references from active design instructions. The working application and shared UI components are the baseline; retained approved branding, actual data/permissions and responsive checks. Corrected current Procurement contract access and labeled historical progress notes.

### Reconcile guidance with the actual backend

- Rechecked frontend API contracts against backend dev 1bdeb58; corrected stale health checks, attachment downloads, Store intake, Finance budgets, Auditor routes and staff session/auth documentation. Distinguished implemented routes from incomplete frontend integration and hosted verification. Corrected the README primary color and marked old purple decisions historical. Documentation-only change.

### Design guidance refresh

- Recast earlier dashboard and requisition mockups as historical references, with current approved role-specific layouts and shared visual patterns taking precedence. Clarify requester colors, neutral operational metrics, concise copy, form states, and single-checkout Git workflow. Preserve functional and authorization requirements. Documentation only; no application code or remote branches changed.

- System Admin reports now own one clear Reports heading, without redundant introductory text; existing generation, system activity and exports retained.

### Operational route headings

- Add shared page titles to Admin configuration and staff management and the supplier unselected RFQ detail state; let the shared Help guide own its heading instead of duplicating it in the workspace shell. Existing routes, actions and permissions are unchanged.
- Added heading assertions to the staff and supplier component tests; final verification is included in the integrated frontend run.

### Keep partial reviewer load failures actionable

- Preserve bounded error messages from failed queue/history endpoints instead of masking them with an indistinct summary, while still showing successfully loaded sources and retry. Browser regression now checks the real error, visible review queue and retry control.

### Operational-role UI review (screens 145–386)

- Procurement, supplier, stores and contract workspaces put the existing requisition/opportunity/work queues and actions before supporting analytics; retained their role-specific data and charts.
- Procurement report controls and results now form one concise, responsive panel. Supplier document table follows the actual content, with theme-aware controls, green primary upload, and local wide-table scrolling. Supplier order empty state shows text instead of an empty chart ring.
- Executive metrics and decision agenda size to content; Board approval alert appears only when action is required. Contract queue empty state now follows its actual task rows, including existing pending changes and evidence.
- No access, API, approval routing, document persistence, inventory calculations, live records or permissions changed. See the numbered [role-review notes](docs/refactor/SCREEN-REVIEW-145-386-2026-12-25.md) for dispositions and functional follow-up candidates.
- Validation: 12 targeted light/dark mocked browser checks, 24 existing focused component tests and one new contract queue regression (25 distinct component cases), type checking, UI metrics and strict import boundaries passed. Screenshots are fictional local renders.

### Submission confirmation focus

- Start the confirmation at the top of its card and focus the heading instead of retaining the previous form footer's scroll offset. The successful submission and staffing warning are immediately visible in a short viewport.
- 19 form tests, standalone TypeScript and all 3 warning/legacy Chromium journeys passed, including full success-icon visibility and focused heading in both themes.


### Named approval progress (frontend #52, partial)

- Display actual recorded catalogue reviewer and approver claimant names, and distinguish unclaimed review/approval tasks from a named claim; show server-provided pending approver names in the legacy requester tracking view. Preserve workflow actions, access checks and correction flows.
- Higher catalogue approval steps still have only a configured role/name and no person-level assignment or claim in the API. No identity is guessed; a follow-up backend contract and workflow decision are needed before reporting names for those stages.
- Local regression: 12 component tests, app TypeScript check, and 5 Chromium tests covering catalogue claimant views (light/dark) and existing legacy requester details/edit and document actions all passed.


### Requisition staffing warnings (frontend #49)

- Preserve the server's non-blocking catalogue routing warnings (including missing reviewer or higher-stage approvers) and display them on the actual successful submission confirmation, explicitly distinguishing the routing snapshot from current assignment.
- Keep true routing/setup failures blocking, retain existing retry semantics, and clear warnings when starting another request. Legacy routes continue to submit without a warning.
- Local regression: 8 requisition-service tests, 24 form and hook tests, and 3 Chromium journeys (both catalogue staffing-warning themes plus existing legacy draft submission) passed. No production request was submitted or modified.

### Reduce report and notification clutter

- Removed the non-functional saved report configurations shortcut; all supported report generation, filters, export and history remain.
- Finance and Approver notifications now show a compact summary instead of repeated large cards, keep the existing recipient-specific filters and pending action tabs, and reserve special labels for real urgent or overdue records. No reminder delivery or authorization behavior changed.

### Align the reviewer, approver and Finance queues

- Use a shared search, status pills, consistent table presentation and existing review/decision controls. Existing request history remains an approval-section tab, rather than a disconnected navigation destination; department proposal and budget approval workflows remain available.
- Mark confirmed emergency requests in queue rows, with an optional catalogue workflow API flag. No emergency label is guessed for legacy API responses without this field.
- Keep Finance's totals, budget filters, export, history, validation, review actions and budget submissions, while removing redundant explanatory copy and static reminder visual clutter. Automated reminders and delegation are tracked separately as backend #45 and #46.
- TypeScript passed. Original dashboard suite 62/63 passed; stale heading assertion corrected to match the approved restored layout. Broader test run follows.

### Simplify reporting and budget allocation presentation

- Replaced the reviewer report charts and duplicate summaries with neutral status figures and a compact optional recent-assignment table. Moved report filters into the available-reports table; report generation, history, open and export remain available.
- Reduced the Finance and CFO audit trail to the searchable/paginated table, integrated filters, matching count, CSV and audit-detail drawer. Removed misleading current-page summary tiles.
- Preserved existing budget authoring and allocation controls; moved the budget submission section after the approved budget content. Budget eligibility, authoring and approval behavior remain unchanged pending the separate policy review.
- TypeScript check passed.

### Restore distinct Reviewer and requester dashboards

- Restored the original requester dashboard tile order (indigo, green, gold, red) and scoped full-color tiles to the shared requester dashboard and requests list in both themes; kept neutral surfaces with functional icons for reviewer, approver, Finance and other role overviews.
- Restored the reviewer overview's four operational metrics, readable review status, individual tasks and recent-request history. The combined catalogue/legacy queue, actions, alert count and permission checks remain intact. Category totals use the existing reviewer dashboard API; pending review count uses the actionable queue instead of its historical inaccurate count.
- TypeScript check passed; updated the reviewer browser assertions for the restored dashboard layout.

## 2026-12-25

### Final visual checks for reviewed screens

- Matched reviewer KPI numerals and page heading to the shared visual scale, aligned notification headers and action contrast, and made catalogue searches the same compact height as their adjacent controls.
- Final visual evidence: all 51 numbered screens captured locally from the updated app, including replacements for legacy settings and blocked budget routes, with zero recorded browser errors. Final targeted polish checks: 10 passed. Broader review suite: 53 browser tests and 12 notification tests passed; 686 component and 303 logic tests passed, typecheck, UI metrics, boundaries and lint passed (existing warnings).

### Reviewed screens 039–040: role-specific Help

- Replaced the generic help panel with a shared guide tailored to each full workspace, with practical steps, links to permitted pages, and an actual sample-data screenshot from the corresponding role. All assets are compressed, local and fictional; clicking enlarges the example.
- Added a small contact-administrator action (existing issue reporting where available; guidance otherwise). Role access remains server-controlled, and invited-only Board accounts retain their restricted scope.
- All 12 Help-guide browser checks and 53 targeted browser tests passed. Temporary approval delegation is a separately planned feature, with no new delegation grants enabled.

### Reviewed screens 031–032 and 051: one Reviewer queue

- Consolidated current catalogue and legacy requests plus recorded decisions into one searchable, status-filtered review table backed by the same data source as the dashboard. Retained the existing request drawer/approval detail decision workflows, including the decline regression.
- Kept the older reusable approvals component unchanged for other consumers; no backend or permission grants were changed. Both light/dark populated queue tests and Reviewer browser journey checks passed.

### Shared style regression compatibility

- Retained the full filter labels as a single text string for keyboard/accessibility and existing catalogue consumers. Updated shared metric snapshots and assertions to verify the deliberately restored distinct colored surfaces with visible icons.
- Affected catalogue, shared metric and compatibility approval tests: 13 passed.

### Reviewed screens 011–012 and 047–048: shared notification workspace

- Requester, Reviewer, Store Manager and other active roles use a full-width, spacious notification feed with consistent heading and rows. Finance and Approver retain their dedicated actions and filters on the same visual shell. Removed duplicate event lists and standalone assigned-configuration approval cards from notifications; the configuration/Finance approval pages remain available to their authorized roles.
- Store Manager can use the existing recipient notification endpoint via the shared page. No changes to server-side notification routing, delivery, or authorization; user-facing opt-out settings remain removed.
- TypeScript and 12 notification browser tests passed, including mobile/light/dark general, reviewer, supplier and store roles plus distinct Finance and Approver API scoping.

### Reviewed screens 023–038 and 051: focused reviewer work

- Replaced the crowded Reviewer dashboard with four semantic cards (pending review, reviewed, returned and rejected), a short actionable queue and unread alerts. Counts derive from the current catalogue and legacy review/history endpoints, merge overlapping requests and show unavailable rather than fabricated totals. Both existing approval entry points remain usable.
- Purchase Requests now opens Reviews rather than a duplicate dashboard. Removed irrelevant chart, duplicated summary/review copy, Reviewer contracts navigation and direct route. Reviewer budget addresses remain denied; backend permissions and workflows unchanged.
- Verified populated catalogue and legacy queue in both themes, 25 Reviewer browser checks passed in the first run; the decline workflow also passed on an isolated rerun after restricting mock theme setup to top-level documents (embedded attachment preview cannot access localStorage).

### Reviewed screens 013–014 and 049–050: Auth-managed profile

- Removed personal-settings and reviewer profile navigation; legacy bookmarks return to the account's workspace. The shared profile popup reads name and email from the session and the photo from the authenticated profile response only when it belongs to that session.
- Retained theme, sign-out and multi-workspace selection. Removed notification-settings link, editable personal settings and draft-management settings from the active UI. Existing notification delivery and all draft data remain unchanged; no Auth or backend permission changes.
- TypeScript and 29 shared header/account-menu/ReviewerFrame tests passed.

### Reviewed screens 001–051: shared palette and controls

- Restored semantic blue, green, amber/yellow and red summary surfaces in shared dashboard/list cards with readable theme-aware foregrounds. Preserved requester layout and actions.
- Refined shared catalogue filters and search controls (009–010, 041–042), including the requisition picker; kept keyboard access, filter counts and existing behaviour.
- Slightly lightened fixed-value surfaces across forms (017–022); no field state or permissions changed.
- Focused requester, catalogue and filter tests: 11 passing; TypeScript passed before the accessible-name refinement.

### Requester status label readability

- Populated visual review exposed clipping of the existing "Returned for revision" badge. Rebalanced the status column and let the badge wrap rather than truncate meaningful status information; no status or workflow logic changed.
- Browser regression checks passed in both light and dark themes at desktop and mobile widths.

### Consistent editable and fixed form fields

- Shared form state styling separates editable controls from readonly/disabled values using theme-aware surfaces and legible muted text, including native and legacy fields, requisition forms and dialogs. No field permissions, data, submission or validation rules changed.
- Both light and dark browser checks confirmed distinct editable/readonly colours and successful native picker opening from the text side of the date field. 25 browser tests passed (all role landing-page scrolling checks, shared request entry points and both feedback themes); 686 Vitest and 303 Node tests passed. Typecheck, UI metrics, and import boundaries passed.
- The role-first design guidance now explicitly avoids feature expansion and unnecessary analytics. All changes remain local on the review branch.

### Native date and time field interaction

- Enabled full-field clicks for editable native date/time inputs via a single guarded handler. Existing browser calendar UI, keyboard input, required/min/max constraints, readonly and disabled behavior remain in place.
- Added six focused tests for supported input types, disabled/readonly and fallback behavior; all passed. Browser verification follows in the form consistency pass.

### Requester dashboard: keep only operational summaries

- Retained the four existing KPI cards, request list, request search, status, and action-needed panel. Removed the legacy requester-only Insights section (trends, most-requested items and category charts) and its unnecessary catalogue/category requests. Other roles’ existing operational panels remain untouched.
- Updated requester regression tests to check the four cards and useful actions without analytics. Both focused requester tests, server-rendered dashboard regression assertions and TypeScript passed; no new features, API changes, or deployment.

### Frontend workspace consistency: viewport and scroll contract

- **Baseline:** `63a001d5` (synchronized main/dev). Work is isolated on `ui/consistent-workspace-20261225` and addresses frontend issue #58.
- `src/design-system/workspaceSpacing.css`: the shared workspace shell owns the dynamic viewport, the header keeps its intrinsic height, and main content takes the remaining space as the single vertical page scroller.
- `src/components/layout/reviewerFrame.css`: removed hard-coded viewport-minus-header height calculations that clipped content when the mobile header wrapped, without changing navigation, approvals, or page data.
- `src/pages/ProcurementOfficerDashboard.tsx`: anchored visually hidden accessible labels inside their controls so the dashboard does not extend the document's scroll area. Accessible text and task navigation are retained.
- `e2e/workspace-scroll.spec.ts`: added regression coverage for all twelve role landing pages and additional requester/reviewer routes at mobile and desktop widths; verifies viewport alignment, the scroll owner and reachability of long content.
- **Baseline evidence:** 10 of 12 role tests passed; the Reviewer and Procurement tests reproduced overflow. After the changes all 12 role viewport tests passed. All 45 targeted Playwright scroll/sidebar/spacing tests, 303 Node tests, and 678 Vitest component tests passed. Typecheck, UI metrics and import boundaries passed. Browser checks used mocked API data and local Chrome, not the deployed service.
- **Scope:** frontend presentation/layout only. No API, roles, permissions, form submission or backend changes. No push, merge or deployment.

### Shared visual feedback, route audit, and simplified presentation

- **Shared layout / access notice:** relative scroll container prevents absolute hidden controls leaking outside the viewport. Denied-route notices reserve space in the viewport grid; removed duplicate Supplier shell heights and Reviewer approvals gutter overrides.
- **UI feedback:** added reusable `InlineAlert` and `FieldError`; Finance and API feedback, requisition and catalogue forms, and supplier opportunities use consistent semantic colors, icons and accessible alerts. Existing actions, validation and retry behavior are unchanged.
- **Dashboard consistency:** neutral KPI panels, colored semantic icons, corrected pending/approved tones, shared border and radius tokens, and theme-aware link contrast. Budget cards use readable token-based text.
- **Clean page structure:** Reviewer greeting, Budget pages, Notifications, Supplier opportunities and Personal settings use clear headings; removed repeated step instructions, duplicate RFQ headings/errors and obvious dashboard captions while retaining meaningful constraints.
- **Testing:** expanded mocked viewport checks to six sizes, added light/dark feedback checks, and introduced opt-in page-by-page screenshots and geometry in responsive smoke tests. Test login theme setup now skips about:blank's denied storage.
- **Evidence:** see [frontend visual audit](docs/refactor/UI-AUDIT-2026-12-25.md). Final checks: 336 light and 336 dark screen measurements, zero vertical or horizontal overflow failures (44 and 29 Playwright tests passed); final Reviewer approvals gutter retest (3 passed); 303 Node, 680 component tests, typecheck, UI metrics, import boundaries and lint (warnings only) passed. No production changes.

## 2026-12-22

### CI checks pass again

- The supplier reset form and the "Forgot password?" link use the design system's `Input`, `Button` and accent tokens instead of inline styles and raw inputs.
- The user Add/Edit dialog moved to `components/users/UserAccountDialog.tsx`, with design-system checkboxes for roles. The catalogue section of the approvals page moved to `components/approvals/CatalogueApprovalsSection.tsx`. No change on screen; this keeps `Users&Permissions.tsx` and `ReviewerApprovalsPage.tsx` under 400 lines.
- An unused `hideWhenEmpty` option was removed from the department review page.
- Tests: the draft payload now includes `selected_category`; the Personal Settings "Manage account in Green Hill" link is tested both with and without somewhere to manage access.
- Verification: lint, `check:ui`, `check:boundaries`, Node tests (303), Vitest (678), build and Storybook build.
- Browser tests follow the new approval screens: the Budget Holder Approval queue is checked through the Requisitions table (the older department review flow tests are removed with that queue), the Reviewer error test uses the requisitions table, and the reviewer category test uses the GreenHill Auth wording.

### Supplier password reset

- "Forgot password?" on the supplier sign-in form emails a 6-digit code to the supplier's registered address; the supplier enters it with a new password (twice) and is returned to sign-in with their email filled in. Only supplier accounts get a code; staff and unknown addresses get the same answer and no email. Requests share the registration limit (5 per hour), and a new password ends the supplier's other sessions. Needs the backend's `suppliers/password-reset/request-code/` and `suppliers/password-reset/confirm/`.
- Verification: TypeScript; sign-in and reset Vitest tests; backend `suppliers` reset tests.

### Always show requisition amounts

- Review and approval cards and the read-only request panel show each line's unit price and line total and the requisition's total, from the line prices rather than the budget reservation (which is zero without a budget). Lines without a price say so.
- Reviewers see the Amount column and can sort by amount in the review list again.
- Verification: TypeScript; approvals, pages and utils Vitest suites.

### Add and edit users from the staff directory

- System Admin can add users again and edit their roles from Users & permissions; nobody can be deleted (the user API no longer accepts DELETE).
- With GreenHill sign-in, the account is saved in GreenHill Auth with its PMS roles (at least one) and an optional school, and PMS applies Auth's answer at once, so the next access sync agrees. The email is fixed once created, no password is set, and roles in other systems are untouched. Suspended Auth accounts are refused. Needs the Auth backend's `systems/<scope>/roles/` and `systems/<scope>/users/` endpoints and the PMS backend's `users/management/`.
- With local sign-in, PMS accounts keep the username, password and active switch.
- Verification: TypeScript; Users & permissions and pages Vitest suites; backend `shared_auth`, `users` and `audit` tests; Auth `test_system_users`. Not yet tried against a running Auth server.

### Catalogue requisition review and approval (21–22 Dec)

- One requisitions table for reviewers and approvers (waiting for you with the claim, in review, approved, returned, rejected); approvers claim before deciding; every requisition is reviewed before approval, including items not in the catalogue (Other requests now go through the catalogue workflow); the school dropdown and item lists follow the requester's schools and shops; catalogue items carry a unit price used on request lines; draft category filters are kept.
- Verification: TypeScript on every commit; the full Vitest suite (673 tests).


### Reviewer approvals toolbar alignment

- Expanded the approvals search to use the available left-side space and aligned sort and filter controls to the right, following the Configuration Rules toolbar reference.
- Kept existing search, sorting, and filter behavior and added green-token focus feedback for the controls.
- Capped the search width at 520px, set a 40px height, and made the sort list use the searchable dropdown panel to match the reference.
- Verification: source diff reviewed; automated tests were not run.

### Workspace sent with API requests

- Signed-in API requests and downloads now send the active workspace as `X-PMS-Workspace`. With the matching backend change, Auditor limits no longer apply while the person works in another workspace they hold. Store Managers keep a single workspace.
- Verification: TypeScript and Node API client tests; Users and Organisations endpoints checked per workspace.

### Account menu in the header

- Moved the theme toggle and Log out from the sidebar's Account & appearance menu to the header profile menu, and removed the sidebar menu. View profile opens Personal settings as before. The role name shows there when the account has a single workspace.
- Verification: TypeScript, the Node suite and the layout Vitest tests. The updated Playwright navigation checks were not run.

### General User request flow

- "Request clarification" now saves the draft and sends the question to the chosen team. They answer from their notification, and the reply appears in the request form. It moved from the Justification step to Items & services. Needs backend migration `requisitions.0061_requisition_clarifications`.
- A goods line now needs a specification before submission, as a service line already did. The backend enforces this for catalogue requests, including corrected ones.
- Requesters see "Returned for revision", and the request under "Action needed", while any part of a catalogue request waits for their correction.
- Follow-on requests created on approval are folded into the original request in the requester's dashboard and list, so each request is counted once. The request page links to them.
- Verification: full flow run in Chrome against an isolated database; TypeScript and the Node and Vitest suites.

### Catalogue review and approval screens

- Reviewers, Approvers, the CFO, Finance and Board members can now act on catalogue requests. Their approval pages list requests waiting for them, with a drawer to claim a review and to approve, send back or reject.
- The same controls appear on the request details page, and that page now loads catalogue requests for people who can read them but do not own them.
- Available actions come from the server's action flags. Review decisions show no amounts. If someone else acted first, the latest version is loaded instead.
- The panel is hidden when nothing is waiting. Dashboard and sidebar counts do not include catalogue requests yet.

## 2026-12-15

### Reviewer overview restoration

- Replaced the Reviewer Overview's standalone pending list with the existing dashboard layout: current review queue summary, request status, recent assigned requests, and review tasks.
- Added a Reviewer-scoped request type breakdown so the summary cards show real goods, services, and mixed request counts. Budget, spend, and Purchase Order figures remain outside the Reviewer overview.
- Kept request rows routed to the existing Reviewer review and request detail screens.
- Restored a time-of-day greeting that displays the signed-in Reviewer's full name.
- Removed the duplicate dashboard title above the summary and renamed the Reviewer sidebar item from "Reviews" to "Approvals".
- Added the live pending review count to the Reviewer status donut.
- Verification: `npm run typecheck` passed; backend Python syntax compilation and `git diff --check` passed. Automated tests were not run.

## 2026-12-14

### Reviewer budget visibility

- Removed request amounts and amount-based sorting from the Reviewer approvals queue. Approver views continue to show amounts; the Reviewer request detail view continues to hide budget information.
- Renamed the Reviewer sidebar entry from Approvals to Reviews while keeping its existing route and review actions.
- Verification: TypeScript completed; Vite build was blocked when Windows could not load the Tailwind native module (`spawn EPERM`). `git diff --check` passed. No test suite run.

### GreenHill Auth organisation directory

- PMS now reads the PMS-scoped Auth organisation directory and creates or links local campuses, schools and shared departments by stable Auth IDs during SSO sign-in and session refresh. Existing PMS business settings and historical records are preserved; ambiguous name or campus conflicts are logged and skipped.
- School and department names now support Auth's 150-character limit. Apply the PMS backend migration `departments.0018_auth_organisation_directory` and deploy the matching Auth claim before expecting the directory to sync.

### Category-level reviewer routing

- Added a default reviewer category to catalogue categories. The mapping routes existing and future items in the category through the same reviewer team, while leaving historical request routing unchanged.

### Clarify organisation and reviewer assignments

- Clarified that department scope is optional for organisation placement; selecting a school and department is required only to make that pair the user's default requisition assignment.
- Hid the manual reviewer-scope form unless the user has the Reviewer role, and added backend enforcement requiring a current GreenHill Auth review grant when PMS SSO is enabled.
- Filtered reviewer routing against the current Auth review grant so an old manual reviewer assignment cannot keep routing work after the grant is removed.

### Reviewer workspace rename

- Renamed the active workspace page, approvals, frame, sidebar, profile, reports, support, notification, hook and style identifiers from Department Head to Reviewer. Updated internal navigation and browser routes from `/department-head` to `/reviewer`.
- Kept the existing request, approvals, drafts, item categorization, contracts, reports, profile, help and notification modules. Reviewer navigation and workspace routes continue to omit budgets and Purchase Orders; shared budget functionality for other roles remains in its generic hook.
- Grouped Reviewer work under Works, with Contracts alongside reviews. Order and delivery links are omitted from the Reviewer sidebar.
- Kept existing visual declarations unchanged while renaming Reviewer-specific CSS selectors and classes.
- Added a preview-only Comments column for the Reviewer and CFO contract registers using live contract data and the existing empty state. Comments are not persisted in this preview.

## 2026-12-13

### Reviewer dashboard naming

- Renamed the Reviewer dashboard page component and its direct workspace references to `ReviewerDashboardPage`.
- Restored the Reviewer’s existing non-budget workspace modules: requests, approvals, drafts, item categorization, contracts, and reports. Budget screens and Purchase Orders remain available only through their other authorized roles.
- Kept Reports available with Reviewer-scoped request and procurement reports. The page reads only the assigned review queue and report APIs; it does not request department budget data. Request prices and totals remain visible in request reports.
- Kept the Reviewer dashboard layout and styling unchanged.
- Validation: UI metrics, import boundaries and TypeScript passed. Lint reports only the existing Reviewer approvals warning; the Reviewer dashboard adds no lint warning.
## 2026-12-12

### Supplier-only password sign-in during SSO

- Clarified that the password form is for invited suppliers when GreenHill staff SSO is enabled; staff are directed to shared GreenHill Auth.


### GreenHill staff permissions

- Extended the current session user contract to carry PMS permission codes from the backend Auth session. Workspace selection continues to use the existing role list; supplier and external invitation flows are unchanged.

## 2026-12-11

### Requester catalogue screens

- Reused the same category-and-items suggestion form from the requester Item Categorization “Other” button and the “Other” paths in requisition entry. Kept the System Admin and other role-specific “Other” behavior unchanged.
- Applied the active light/dark requisition theme to the portaled suggestion dialog so its panel and fields keep their opaque surface colors outside the app shell.
- Removed catalogue categories, classification and reviewer-category metadata from request item entry cards. Kept the intended-use fields for use-dependent items and show catalogue routing groups with their reviewer category and approver role on the request review step.
- Aligned the shared five-step requisition progress indicator across equal-width columns for desktop and narrow screens. Sidebar and top navigation are unchanged.
- Verification: Vite production bundling passed (`npx vite build`). TypeScript checking and automated tests were not completed; the TypeScript process produced no output and was stopped.

### Requester catalogue suggestions

- Changed the requester “Other” catalogue path into a category-and-items suggestion form, with requester status tracking and correction/resubmission after Finance returns it.
- Added a requester-safe backend submission path. Finance can classify each suggested item and map it to an existing reviewer category before approval publishes the items; reviewer staff remain configured through System Admin shared departments.
- Added a catalogue submission type migration so prior System Admin catalogue changes retain their existing behavior.

### Catalogue workflow backend integration

- Connected new requester forms to permitted school/shop destinations without a requester department. Existing legacy drafts keep their workflow. Use-dependent purpose and classification now persist through saves and reopening; submission previews server readiness before reserving funds.
- Added actual review/approval group tracking and a shared side drawer for returned-group corrections. Approved groups retain their decisions. The parent completion label describes review/approval completion rather than delivery.
- Implemented the supporting backend category claims, scoped approvals, whole-request higher limits, single organisation budgets, and linked approved fulfilment requests. Reviewer/approver decision screens and budget-holder/Finance budget entry screens remain with their owners; API contracts and rollout prerequisites are in `docs/requester-catalogue-routing-handoff.md`.
- Validation: all 302 Node tests and 37 focused mapper/form/API checks passed. The final focused UI run passed 29 tests, including school-only form controls and the existing non-catalogue flow. Production build, UI metrics and import boundaries passed. Four requester browser tests passed with installed Chrome; lint retains the existing DepartmentDashboardPage effect warning. Backend validation and its initial full-suite findings are recorded in the backend workflow document.

### Requester catalogue flow

- Enabled one cart for goods and services across catalogue categories. Category filters preserve selected items, units, quantities and specifications; mixed checkout keeps each line's own type.
- Added per-line catalogue classification and reviewer category details in the cart, item cards and request review. Use-dependent items require an intended-use explanation in the existing specification field. New writable routing fields, department-free submissions and independent review/approval groups remain backend integration work, documented in `docs/requester-catalogue-routing-handoff.md`.
- Validation: 46 focused cart/form/API checks, 22 requester UI tests, TypeScript and production build passed. UI metrics and import boundaries passed; lint passed with the existing DepartmentDashboardPage effect warning. End-to-end tests were not run for this change.

- Allowed catalogue imports before reviewer categories are configured, preserving unmatched reviewer labels for later mapping and showing non-blocking setup warnings. Finance publication review and classification validation still apply.
- Changed reviewer categories to inherit eligible reviewers from their shared department. Removed repeated person selection from the category drawer and kept categories selectable before reviewer staff are added.
- Verified the catalogue backend suite (100 tests), department backend suite (59 tests), focused catalogue UI tests (7 tests), and frontend production build. A local catalogue update was saved for Finance review; database setup and uploaded records are not distributed through Git.
- Consolidated System Admin budget navigation into one Budget setup destination with Financial years & school budgets and Budget policy tabs. Removed the separate Cost centres and Budget lines entries from that menu; their old links open the consolidated workspace. Existing budget APIs and request enforcement are unchanged.
- Right-aligned the Add shop action to match the organisation add actions.

### GreenHill staff sign-in

- Send signed-out staff directly to GreenHill Auth when SSO is enabled. Suppliers can sign in at `/supplier/sign-in`.
- Keep active sessions on refresh. Recheck open sessions and return staff with expired sessions to GreenHill Auth.

### Playwright browser cache

- Use Playwright's standard browser cache for E2E runs and browser installation, so tests reuse browsers already installed for the current Windows user instead of expecting a second copy under `node_modules`.
- Updated requester list E2E expectations for the shared 20-row pagination and newest-first ordering.
- Updated draft and school directory pagination tests to exercise second pages with more than 20 rows.
- Validation: full E2E suite before the latest `dev` merge passed (302 passed, 60 skipped). After the merge, focused Budget Holder checks passed (89 passed, 5 skipped), and updated requester list checks passed (2 passed) for the 20-row pagination and newest-first order.
## 2026-12-10

### Purchase order preparation and delivery

- Grouped eligible approved requests into completed quotation and manual pricing queues. Completed quotations supply the vendor, line prices, delivery date and terms automatically; unquoted requests allow procurement to choose a supplier and enter prices.
- Added branded Holdings PDF generation and direct supplier email delivery. Saved POs can be edited before delivery; edits to sent orders require sending the updated PDF, and the server locks edits after a delivery confirmation or store receipt.
- Verification: TypeScript typecheck, frontend lint, backend `py_compile`, PDF extraction and embedded logo smoke check, and diff checks passed. Automated tests were not run.

### Procurement, catalogue and organisation updates

- Added System Admin catalogue routing fields for Academic, Non-academic, Shop services, use-dependent classification, and assigned reviewer category. Catalogue edits and import rows require routing choices before they can be sent for Finance approval.
- Showed bidding suppliers before committee conflict declarations and added the requested delivery date alongside quoted timing in scoring and bid details.

- Added campus-first Organisation setup, an Add campus dialog, overlay drawers for sections and shared department staff, and approval assignments in the school and shop tables.
- Matched Reviewer categories to the approved table and overlay drawer. Staff roles and permissions are managed through Auth.

- Added an Approvers drawer to Schools and Shops in Organisations. The picker lists staff with a verified GreenHill Auth PMS Approver grant.

- Added a Reviewer categories tab to System Admin Catalogue with an overlay editor. The personnel picker uses verified PMS Reviewer grants and department membership. Category assignments cover all schools and shops.

### Reviewer role and scoped request reviews

- Replaced the Department Head application role label with Reviewer and migrated existing Department Head role-group memberships and department assignments to Reviewer scopes.
- Added reviewer assignment management for school, section, department and request type. Requisition submissions now carry school and section scope so reviewers only receive requests assigned to their scope.
- Added a Reviewer queue landing page and scoped Reviewer navigation and direct routes to the existing non-budget workspace modules, support and account settings.
- Kept request estimated prices and totals visible to Reviewers while hiding budget figures and blocking department budget and budget-alert access. Reviewer reports are limited to assigned request details and item prices; department budget reports remain unavailable.
- Validation: frontend TypeScript check, backend Django system check, migration drift check and Python compilation passed. The local PostgreSQL database was unavailable, so migration history was not checked and migrations were not applied. Tests were not run.

### Reviewer to Approver handoff

- Kept the existing Department Head assignment as the school-scoped Reviewer role and clarified its review queue as technical review, correction return and forwarding to the school Approver.
- Renamed the Budget Holder workspace label to Approver while retaining its existing role identifier and school budget access for compatibility.
- The backend now routes goods, services and emergency requests sequentially through Reviewer, Approver and Finance. Finance and all later workflow stages retain their existing behavior.
- Reviewers can forward requests without department budget checks; budget validation remains with the Approver and Finance stages.
- Set the drafts and school directory tables to 20 rows per page, matching their page navigation behavior and keeping other organisation tables at their existing size.
- Updated Reviewer approval tests to verify the Forward to Approver action and confirmation.
- Validation: 607 UI tests passed; lint reported 0 errors and 1 warning; UI metrics and import boundaries passed; E2E passed (302 passed, 60 skipped). TypeScript completed and Vite transformed 1,401 modules; the final Vite completion line was not captured.

## 2026-12-09

### Budget filter labels

- Moved Financial Year, Budget Period and Department into their default options on Allocated Budget and Committed Budget; retained accessible names and responsive control widths.
- Validation: not run.

### Budget Holder submodule screens

- Removed the duplicate content tab strip from Budget Holder submodule screens and kept the existing sidebar destinations and Export action. Removed the empty-budget notice from Available Budget.
- Validation: not run.

### Neutral tables and black body text

- Removed the green table-hover wash and switched selected shared table rows to the existing neutral table surface. Empty table rows stay white when hovered; table headings retain their previous fill.
- Set light-theme primary, secondary and hint prose to black, including requester and role-specific text aliases. Replaced legacy neutral gray/slate text utilities and CSS text colors with theme-aware body text. Status colors, green controls and white action labels retain their own colors.
- Kept dark themes readable through their existing semantic text palette. White document-preview sheets explicitly use black text even inside dark workspaces.
- Updated the existing token test to reflect the requested black secondary/hint text instead of requiring a lighter gray. Validation: production build/TypeScript, lint (one existing warning), UI metrics, import boundaries, 9 token/contrast checks, 41 table/button/badge component checks, and 24 focused Chromium checks passed. Browser inspection confirmed the Budget lines empty row is white under hover with black text, and Add user retains its green fill, white label and working dialog.

### Match dashboard backgrounds to the Greenhill previews

- Follow-up to committed palette change `1f7e8089` (merged into `dev` as `b7a0ff80`); prepared as a separate commit on `temp/greenhill-brand-colors`.
- Changed shared light page backgrounds from lavender/blue to the preview's soft green-gray `#F4F7F5`. Updated role-specific surface overrides so operational and non-approver workspaces use the same token.
- Kept white cards and restored white sidebar/navigation surfaces to match the references. Original logo, dark palette, layout, controls and workflow logic are unchanged.
- Validation: production build/TypeScript, all 9 design-token/contrast checks, UI metrics and `git diff --check` passed. All 24 focused Chromium checks passed, covering ten role dashboards in light/dark mode, appearance controls and requester/Department Head draft review/submission. Verified the rendered dashboard and requisition backgrounds are `rgb(244, 247, 245)` and reviewed updated screenshots.

### Greenhill brand colors across the frontend

- Developed on `temp/greenhill-brand-colors` from `dev`; the original logo files and logo component remain unchanged.
- Replaced the shared purple action ramp with Greenhill green, including darker hover/pressed states, focus rings, selected navigation and theme-aware interaction tints.
- Added the GH indigo ramp for secondary accents, chart series and overview tiles. Kept status labels, warning/danger colors and neutral light/dark surfaces.
- Replaced legacy hard-coded purple, violet and indigo utilities, hexadecimal colors and translucent RGB values across admin, requester, department head, budget holder, finance, procurement, supplier, contract and store workspaces. Converted remaining blue primary controls to green.
- Kept routes, authentication, API calls, event handlers, permissions, forms, layout and workflow logic unchanged. The standalone central-auth image remains a preview; PMS sign-in retains its existing authentication flow.
- Added decision 0005, updated design guidance and tightened the existing UI metrics baseline after reducing raw color values.
- Validation: production build/TypeScript, lint, UI metrics, import boundaries and `git diff --check` passed. Lint retains the pre-existing `DepartmentHeadApprovalsPage.tsx:103` set-state-in-effect warning.
- All 297 logic tests passed. The component run passed 598/600 cases initially; the two missing-element failures in OrganisationUpload and BudgetReviewStatus both passed on isolated reruns (three tests across those files), without changing production logic or test timeouts.
- The full Chromium run passed 300 cases and skipped 60; two appearance-control assertions still expected the former purple color. Updated those palette expectations; all 26 final navigation, login and draft review/submission checks passed against the final build, covering both formerly failing cases (302 distinct active browser cases passed across the runs).
- Visually reviewed the original-logo dashboard in light/dark mode, Users, Organisations, Create requisition and Reports with browser-local sample responses. Verified Add user normal/hover colors and dialog open/close. Green button contrast with white text: 4.74:1 normal, 6.16:1 hover, 7.88:1 pressed; GH blue: 9.63:1.


### Budget Holder Playwright fixes

- Initialized Budget Holder tab state after route navigation is available, preventing a startup reference error.
- Updated Exceptional Budget browser tests to find decision controls in the current “Available Actions” section.
- Validation: all 93 Budget Holder Playwright tests passed; `git diff --check` passed.

### Budget submodule routes and test fixes

- Added distinct web addresses for Allocated, Committed, Available and Exceptional Budget tabs, and made direct links open the matching tab.
- Updated Budget Holder navigation expectations and scoped the notifications header assertion to System Admin, which is the only role that renders that control.
- Resolved all five frontend merge conflicts in the changelog, Header test, Archive Management test, Department approvals page and shared navigation test.
- Notifications visibility now follows profile permissions. The Department approvals screen keeps its table and drawer layout without the removed cards or Refresh action.
- Validation: TypeScript passed; all 297 unit tests and 590 component tests passed.

## 2026-12-08

- Replaced unreadable placeholder values on Budget Holder department proposal cards with an accessible loading indicator. Proposal totals and bulk approval counts now appear after a successful load; the bulk action stays disabled while data is loading or unavailable.

- Added the authenticated requisition list to the Department Head's completed-decision tabs so Approved, Rejected and Returned requests remain available after leaving the live review queue. Pending actions continue to use the review queue.
### Restore the Tailwind UI metric

- Moved the GreenHill sign-in and alert colors into named design tokens while preserving the existing palette. The strict UI check passed at 731 arbitrary utilities against a baseline of 732.
- Verified import boundaries, both sign-in component tests, and all three Chromium login tests.

### Fix the Board approvals browser test

- Checked the current empty queue after an incomplete invitation response, with the Board queue and history explicitly mocked. All 31 Chromium address tests passed without the backend.

### GreenHill staff sign-in

- Added GreenHill sign-in when enabled by the PMS backend and kept the existing supplier credentials form.
- Recheck staff sessions after refresh and when returning to the app. Staff sign-out clears the PMS session and then opens central Auth sign-out.
- Verified the supplier and staff sign-in screen, browser sign-in and sign-out with a simulated Auth service, and session persistence on reload.

### Fix role screen errors

- Applied the shared public light theme to External Approval and enabled scrolling on small screens.
- Kept the Board approval queue usable when invitation data is incomplete. Limited system activity analytics on Reports to the System Administrator workspace.
- Hid the unfinished Invoices & Payments page from supplier navigation and direct access until supplier-scoped data is available.
- Updated browser test fixtures to return the expected dashboard and invitation response formats.
- Verified the affected browser paths, 66 Node tests, 588 component tests, lint, strict UI metrics, and import boundaries.

### Budget Holder proposals and Department Head decisions

- Replaced unreadable placeholder values on Budget Holder department proposal cards with an accessible loading indicator. Proposal totals and bulk approval counts now appear after a successful load; the bulk action stays disabled while data is loading or unavailable.

- Added the authenticated requisition list to the Department Head's completed-decision tabs so Approved, Rejected and Returned requests remain available after leaving the live review queue. Pending actions continue to use the review queue.

- Loaded Department Head completed-decision tabs from the department-scoped requisition list so approved and rejected requests stay visible within the department. Pending actions still use the assigned review queue.

### Budget Holder approval queue layout

- Matched the Request approvals view to the approved table preview: compact All, In Review, Approved and Returned tabs, equal-width department/status filters, a trailing advanced-filter icon and request-context columns.
- Removed summary cards from the Budget Holder queue and placed the current-list Export action at the far right of the Request/Department approvals tabs.
- Preserved request decision actions and added an em-dash count label during initial loading.
- Tests not run.

### Consistent searchable dropdowns

- Enabled the shared searchable dropdown panel for all single-select dropdowns in System Admin, CFO and Budget Holder workspaces, including short lists. Existing labels, options, values and change handlers stay intact.
- Tests not run.

### Budget Holder approvals layout

- Matched Request approvals and Department approvals to the shared approval tabs and table panel structure.
- Replaced the department side preview with a full-width proposals table; the eye action opens proposal details and review controls in a drawer.
- Replaced loading counts with em-dash placeholders while request data loads and removed the loading message under the department proposals heading.
- Tests not run.

### Budget Holder Request Review module

- Removed the Request Review sidebar entry and route from the Budget Holder workspace; Finance Request Review remains available to Finance.
- Routed Budget Holder dashboard review shortcuts to the Approval queue and removed its obsolete status-query handling.
- Updated the Budget Holder route inventory and existing dashboard/status utility expectations. Tests not run.

### Budget Holder Reports header

- Removed the Reports title, description, timestamp and refresh banner from the Budget Holder Reports page while keeping report generation and history available.
- Tests not run.

### Shared search styling

- Capped shared search fields at 420px while preserving smaller local widths and responsive container sizing.
- Applied the theme-aware grey table surface to native and custom search inputs, including Budget Holder, Department Head, Supplier and Store Manager searches.
- Tests not run.

### Shared workspace typography

- Aligned Budget Holder, System Admin, CFO and other workspace roles to the design-system type scale: 28px page titles, 17px panel headings, 14px body, 13px labels and 12px captions.
- Removed role-specific System Admin/CFO type sizing and compact-height font reductions; updated the Budget Holder allocated-budget title override to use the shared token.
- Tests not run, per instruction.

### Additional frontend updates

### Board review workspace

- Board-only approval queue, voting and personal history; CFO voting coordination, deadlines, reminders and clarification responses.
- Use shared table, form controls and date/money formatters for Board screens to satisfy the strict UI metrics and import boundaries checks.
- Restrict invitation-only navigation. Shared requisition screens and other role workspaces retained.
- Verification: targeted role, sidebar and Board API tests passed; full integration verification pending.

### Incoming frontend improvements

- Derived catalogue and budget loading states from the active request and prevented cancelled requests from updating the catalogue. Lint reports 142 warnings and zero errors. TypeScript, strict UI metrics and six targeted component tests passed.

- Resolved React lint warnings in budget period selection, supplier dashboard dates, requisition workflow loading and notification navigation. The dashboard regression suite and strict UI metrics passed.

- Replaced hard-coded RFQ and approval-history colours with design tokens and migrated archive and history fields to shared controls. Updated the archive test for retention settings navigation. Strict UI metrics and import boundaries passed, along with three archive tests and five approval browser tests.

- Switched Playwright to a production build to prevent development-server reloads during navigation tests. Updated dark search assertions to check the shared palette token. All 90 tests in the three affected browser specs passed.

- Updated the dashboard regression test to verify that the two removed panels stay off the System Admin dashboard. All nine tests in the file passed.

- Merged the incoming frontend changes, preserving shop and section labels in the shared organisation selector. TypeScript, strict UI metrics and all 25 targeted tests passed.

- Displayed the assigned section on catalogue and non-catalogue requisitions, from form entry and submission review through request details, approvals, procurement and delivery. All 21 requisition form tests passed.

- Removed Configuration workspace and Decisions to resolve from the System Admin dashboard. The TypeScript build and all four dashboard component tests passed.

- Added shop reviewers and an all-shop Head of Shops role for the Budget Holder approval step.

### System Admin school removal

- Pointed the school Delete action at the backend campus endpoint, which deactivates the campus and records the change.
- Excluded deactivated campuses from System Admin organization records and active campus choices, while retaining historical data.
- Updated the confirmation text to describe the actual deactivation behavior. Tests not run, per user request.

### Archive retention summary layout

- Restored the compact eligible-records, retention-period and policy-status cards, with values read from the rule configured in System Settings.
- Kept the System Settings navigation and archive/register actions; did not restore Set period or Pause policy controls.
- Tests not run, per user request.

### Shared table alignment

- Centered headings and cell content in shared data tables across user roles, removing the automatic right alignment on each list table's last column.
- Kept explicit left and right column alignment available for descriptive and numeric fields.
- Tests not run, per user request.

### Approval routes table alignment

- Centered route table headings and cell content within equally sized columns; long route and trigger text now wraps instead of truncating.
- Tests not run, per user request.

### Retention periods in years

- Changed System Settings and Archive & retention to read and display retention periods in years, while preserving a converted day count for the existing archive eligibility API.
- Made Archive & retention read-only for retention rule changes and prioritized the explicitly named requisition retention rule when applying eligibility.
- Tests not run, per user request.

### Page search field color consistency

- Matched the inner “Find a page” input background to the shared grey surface used by its outer search control in both themes.
- Tests not run, per user request.

### System Administrator proposal visibility

- Removed proposer names and raw proposed configuration inspection from the shared System Administrator change review across all configuration modules.
- Kept proposal reasons, effective dates, scopes, statuses, review notes and approval actions available.
- Tests not run, per user request.

### Guidance card removal

- Removed the static configuration guidance and release checklist rail across System Administrator configuration views.
- Removed the requester dashboard quick guide while preserving request actions, status and live data panels.
- Removed static Finance and service-delivery guidance cards; RFQ guidance cards remain unchanged.
- Tests not run, per user request.

### Department Head approval history

- **Decision table:** replaced the Department Head's request-ID history lookup with a searchable, filterable table of completed decisions, with pagination and per-request access to the existing full workflow history. The Board retains its separate collective decision history.

### Fix archive retention CI checks

- Used the shared input for retention days and the shared Kampala date formatter for archive eligibility. Updated the archive test to use the current retention-period button label.
- Verified strict UI metrics, import boundaries, 66 Node tests, 588 component tests, and the production build.

### CFO table toolbar spacing

- Matched the CFO approval queue and verification review search/filter rows to the shared table toolbar layout, keeping search left and filters grouped on the right across CFO list screens.
- Capped CFO table search fields at 420px so they remain readable without stretching across wide panels.
- Applied the shared grey table surface to all CFO list search bars while leaving dropdown filters unchanged.
- Verification not run.

### Supplier performance search width

- Capped the supplier performance search field at 420px while allowing it to fit narrower screens.
- Centered the Supplier performance table headings, values and totals within their columns.

### Approval routes table cleanup

- Capped the approval route search field at 420px, centered its headings across equally sized columns, and changed row actions to accessible icon-only buttons.
- Changed shared search bars throughout the app to use the grey table surface, including searches inside data tables.

### Archive retention settings connection

- Connected the Archive & retention screen to the existing System Admin configuration workspace rules, with record type and retention-day fields in the rule editor.
- Applied active requisition retention periods to retention dates and eligibility shown in the archive review screen, and added a shortcut back to the System Settings rule editor.
- Tests not run, per user request.

### Document template generation popup

- Replaced the full-height document generator section with a button that opens a focused dialog containing the purchase-order and document-type fields.
- Kept the Prepare a template section unchanged and aligned the template table columns with the approved Configuration, Scope / owner, Document / file, Added by, Status and Actions layout.
- Tests not run, per user request.

### Restore the UI form-control metric

- Replaced ten raw controls across requisitions, workspace switching, shops, and user administration with shared design-system controls. Both dropdowns retain native selection, and the assignment radio shares its implementation with RadioGroup.
- Verified the strict UI metrics check at the existing 328-control baseline, import boundaries, lint, 66 Node tests, 588 component tests, and the production and Storybook builds.

### Refresh spacing and RFQ browser expectations

- Updated Budget Holder spacing checks to the responsive desktop gutter (`clamp(16px, 1.67vw, 24px)`), retaining comparisons against General User pages and allowing numeric serialization rounding.
- Updated RFQ browser checks to the separate Prepare RFQ and Generate RFQ actions and the saved delivery/payment/price-validity terms.
- Verification: RFQ light/dark and spacing at 360px/768px passed together; the final 1280px spacing check passed on its targeted rerun. Whitespace checks passed. Application behavior was unchanged.

### Resolve dev merge conflicts

- Preserved the paginated school directory, campus assignment, section management and delete confirmation while retaining incoming shared form controls. Kept both workspace-switching and Budget Holder configuration approval tests, and both branches' changelog entries.
- Verification: TypeScript and all 3 school-directory UI tests passed. Node tests: 294/295 passed on the full run; all 9 dashboard tests passed when the failing dashboard file was rerun alone. UI metrics still reports 338 raw controls against a 328 baseline in the combined branches. Conflict marker and whitespace checks passed.

### New request form

- **Goods & services choice:** removed the note that appeared under the request type when Goods & services was chosen. The step where you add items still explains where goods and services go.

### CI browser tests

- **E2E job installs Chromium where the tests look for it:** `playwright.config.ts` now keeps browsers in `node_modules/.playwright-browsers`, but CI installed them in Playwright's default cache, so every browser test failed with "Executable doesn't exist". The e2e job now sets `PLAYWRIGHT_BROWSERS_PATH` to the same folder for both the install and the test run.

### Merged origin/dev

- **CFO pages:** the CFO now has both Supplier awards (from origin/dev) and Supplier invoices. Both use their own page header.
- **CFO sidebar:** Supplier awards now sits in Orders & delivery ahead of Purchase orders, as origin/dev intended (the "supplier" match had put it under Suppliers). Supplier invoices sits under Finance. Removed a duplicate Purchase orders entry from the CFO menu.
- **UI metrics:** the CFO budget table's column widths use Tailwind fractions instead of inline styles, and the Award recommendations heading uses `text-lg` (same 17px). check:ui is back within the baseline.
- **Checked:** type-check, check:ui and all 584 tests pass. Checked the CFO sidebar, budget table and Supplier awards page in the app.
- **Changelog:** origin/dev's 7 Dec entries (route screenshot setup, CFO supplier awards, budget availability by section or school) sit with the other 7 Dec entries.

### Service invoices and evidence

- **Evidence names its milestone:** Add evidence on a contract now asks which milestone the evidence covers. The field is required on contracts prepared from a request, as the backend requires. The evidence list shows each record's milestone.
- **Invoices for service contracts:** Record invoice asks whether the invoice is for a purchase order (goods) or a service contract, and lists approved and closed service contracts. The list's "Order or contract" column and the invoice details show the contract reference, and the match message refers to confirmed milestones.
- **CFO supplier invoices:** the CFO has a new **Supplier invoices** page (`/supplier-invoices`) to verify invoices recorded by Finance. This covers set-ups with only one Finance officer, since Finance can't verify its own invoices.
- **Backend dependency:** without open access, Finance can't list contracts yet (added to B25 in the backend handover).
- **Checked:** type-check, check:ui and all 584 tests pass (2 new). Checked in the app as samantha, tasha and Bennah.

### Full system walkthrough

- **Ran end to end with each role:** a goods request (REQ-0006: RFQ, award, PO, CFO signature, delivery, goods receipt, invoice, payment) and a services request (REQ-0007: RFP, award, contract, milestones, invoice, payment, contract closed).
- **Backend handover:** added B19–B25 to `docs/rfp-and-procurement-backend-needs.md`. They cover roles and access set-up, department heads over two schools, paid status against the estimate, RFQ line specifications, the missing supplier and requester service steps, contract separation of duties, and smaller items. The new test records are listed there too.
- **Frontend findings** were reported for a decision first. Blockers 1, 3 and 4 are fixed above.

## 2026-12-08

- Replaced the System Admin dashboard’s Budget allocation card with Configured roles.

## 2026-12-07

- Rebuilt Users & Permissions around a user table with multi-role and organisation assignment controls. Staff can select an assigned school, section and department on requisitions.

- Removed the standalone Services page and sidebar link from System Admin.

- Consolidated the paginated Schools and Departments tables under Organisations and added a shop register.

- Replaced the Edit department text action with a pencil icon in the System Admin department table.

- Restored the Schools table, moved campus assignment into the school form, and opened sections from the selected school row.

- Grouped the school edit and delete icons under Actions on each school card.

- Added a confirmation dialog for deleting unused schools from the campus directory.

### Merged origin/dev

- **Award to next document:** from a finalized award, Create purchase order opens with that request chosen, and Prepare contract still opens the contract form.
- **Service purchase orders:** service requests can now get a purchase order. A Goods & services order still uses only the goods lines, and its prices may be below the awarded quotation because the quotation also covers the services.
- **One line type:** request lines declare `item_type` once (goods, services or none).
- **Design-system fields:** the campus, section and reviewer forms and the item budget fields use the shared Input, Select and Checkbox. check:ui raw form controls went from 329 to 328 and the baseline was lowered to match.
- **Changelog:** removed conflict markers left from an earlier merge.
- **Checked:** type-check, check:ui and all 582 tests pass.

### Awards lead to a contract for services

- **The right next step:** a finalized award now offers the document the request needs:
  - **Prepare contract** for services.
  - **Create purchase order** for goods.
  - Both for goods & services.
- **Same wording everywhere:** the award subtitle, the last step of the award progress ("Contract", "Purchase order" or "Contract & order") and the finalize dialog's "What happens next" use the same document.
- **How it decides:** from the request type until the backend returns `next_document` on the award (B7). The backend's answer wins once it is there. The logic is in `src/utils/nextDocument.ts`.
- **Straight to the form:** Prepare contract opens Create Contract straight into that request's contract form (`?request=<id>` in the address). Requests that already have a contract fall back to the list.
- **Subtitle:** while a contract form is open, the Create Contract subtitle names the request ("Prepare the service contract for REQ-0005.") instead of asking you to choose one.
- **Checked in the running app:** on REQ-0005, a services request with award AWD-0001, the award offers only Prepare contract. The button opens Create Contract with REQ-0005 ready. No contract was created.

### One-page RFP preview

- **New layout:** a saved RFP now previews as the one-page RFP from the design canvas:
  - Tiles: Where, Finish by, Work window, Closes.
  - Sections: What we need, What to send (Part A and Part B), How we choose, Price form, Key dates.
  - `src/pages/procurement/RfpDocumentPreview.tsx`, with tests.
- **When it shows:** only when the backend returns the RFP details (B15). Until then RFPs keep the general layout, so existing documents don't change.
- **Part A by criterion:** Part A items sit under the criterion that scores them, so each criterion's points show once ("Method · 35 pts"). Unscored items come last, under "Not scored".
- **No repeats:** the copy of the RFP details that Prepare RFP writes into the instructions is not shown twice. Only the officer's own instructions appear, under "Other instructions".
- **Styles:** reuse the document's existing colours and spacing; check:ui counts stay under the baseline.
- **Checked:** in the running app, by adding the RFP details to the existing RFP in the browser tab only. Nothing was saved.

### Separate Prepare RFQ and Prepare RFP

- **Two buttons:** RFQ preparation has **Prepare RFQ** and **Prepare RFP** instead of one button with a document type drop-down.
- **Prepare RFQ:** adds where to deliver, how long prices must stay valid (30 days to start), and payment terms.
- **Prepare RFP:** a short form in the five sections of the one-page RFP:
  1. The work.
  2. What we need.
  3. What to send in Part A, scored under a criterion.
  4. How we choose: quality and price weights, pass mark and quality criteria.
  5. Key dates.

  It checks the criteria add up to the quality weight, the pass mark is 1–100, and the site visit comes before the last day for questions.
- **Saving the new fields for now:** the new fields are sent under the names agreed in B15 and B17. Until the backend stores them, they are also written into the document's instructions, so suppliers see them on the preview, PDF and email (`src/pages/procurement/sourcingDocumentText.ts`).
- **Supplier screens:** an RFP says "Request for proposal" and **Submit proposal**. Tender types show in words ("Restricted Tender") instead of codes.
- **Checked:** both forms in the running app, using a stand-in item in the browser only (no approved items were waiting). Nothing was saved.

### Small fixes from the walkthrough

- **Sourcing drafts keep their suppliers.** Saving an RFQ draft no longer closes it, and reopening a saved draft keeps the ticked suppliers until it is published.
- **Choice cards are named.** Each option in the bid evaluation choice cards is labelled by its title and described by its help text.
- **Criteria are entered once.** The committee panel shows the criteria from the Criteria step, with a button to change them there, instead of a second form.
- **Awards:**
  - With only one bid, it is chosen without ticking.
  - An evaluation recorded by the committee shows "Evaluation committee" as the evaluator.
- **Single-source services:** the success message says a contract (or a contract and a purchase order) can be prepared. A failed overview load shows its error on the RFQ preparation tab again.
- **Contracts:** the lists reload when a contract is saved, the saved confirmation stays on screen, and "Back to contracts" returns to the list.
- **Dashboards:** on the Budget Holder and Department Head dashboards, a request waiting for your decision opens the review screen. Other requests still open the details.
- **Catalogue units:** a catalogue line's unit is filled from the catalogue and locked again. Ids came as text from the catalogue and as numbers from saved lines, so the lookup never matched.
- **Page search:** the admin's "Find a page" lists Catalogue and opens Procurement configuration.
- **No change needed:** the catalogue form text boxes already have labels.

### Backend handover for RFQs and RFPs

- `docs/rfp-and-procurement-backend-needs.md` is now a single handover for the backend team. It opens with a table showing which backend items each new screen needs, and the order to build them in.
- New items:
  - **B15:** the RFP details shown on the one-page RFP.
  - **B16:** supplier proposal drafts and the "My responses" list.
  - **B17:** RFQ closing date, price validity and payment terms.
  - **B18 (parked):** purchase orders across requests or for part of a request.
- B2 now follows the RFP's "What to send" list.

### RFQ / RFP document preview restyled

- The prepared document preview now looks like the printed design on the canvas:
  - Greenhill Schools crest, a navy top bar with a gold edge, and the reference with a PREPARED or SENT badge.
  - Numbered sections: request details, key dates, items, instructions, supplier confirmation.
- The preview keeps the system's existing wording.
- It adds a Key dates section with the closing date and opening date, taken from the sourcing record once sent. Before that it reads "Set when the RFQ is sent".
- Supplier fields no longer show blank lines to fill in by hand. They show a soft "Supplier to provide" box instead, and Signature / stamp reads "Signed electronically when submitted". The dividing lines under each field are gone too.
- Field labels and values now line up across each row, even when a label wraps onto two lines.
- The header no longer repeats the school name when the school's saved address is the same word ("Buwaate buwaate"). The real fix is to enter proper addresses for Buwaate and Kibuli in the school settings.
- The preview moved into `src/pages/procurement/QuotationDocumentPreview.tsx`, with tests.
- The stylesheet now defines each colour once (check:ui hex occurrences went down).
- Backend follow-ups are B13 (the supplier email attaches a different, plain PDF when the RFQ was not sent from a prepared document) and B14 (match the PDF, Word and Excel files to the preview), in `docs/rfp-and-procurement-backend-needs.md`.

### Backend needs for RFPs

- Added `docs/rfp-and-procurement-backend-needs.md`. It lists the backend changes a real request for proposal needs (keeping the RFP type, two-part proposals, sealed prices, automatic price scoring, rule checks), plus smaller fixes found while testing.

### Fixes from a full request-to-contract walkthrough

A services request was taken through the whole workflow in the local app, from request to draft contract. Four steps were blocked in the frontend; they now work.

- **Cost centres:** when a department serves several schools, a new cost centre now sends the chosen school. Before, it sent "All schools" and the backend refused it.
- **Budget holders:** budget holders now have a Configuration approvals page. Cost centre and budget line changes wait for their approval, but they had no page to give it.
- **Finance:** the Finance approval queue now lists submitted budgets. Budgets go to Finance before the CFO, but only the CFO could see them.
- **Single source:** Sourcing & RFQs now has a "Record single-source purchase" button. Since the route chooser was retired, the single-source form had no way in. The form's back button returns to the sourcing overview.

### Create Contract uses the backend contract endpoint

- Create Contract now calls `POST /api/contracts/generate/{requisition_id}/` with the title, contract period, service location, terms and signed document. The backend sets the supplier and value from the award and saves the contract as a draft for the contract officer.
- Service line prices are shown read-only with the estimated total; the milestone total is compared with it but no longer blocks saving.
- Milestones are added after the contract is saved; any the backend refuses are listed as warnings.
- The queue shows requisitions the backend marks ready (`contract_award`), and the second summary card is now "In review".
- `docs/contract-from-requisition-api-contract.md` describes the real endpoints and the permission gap for procurement officers.

### Requester fulfilment progress and service confirmation

- Approved requisitions now show Fulfilment progress on the requester's request details: the purchase order for goods lines and the contract for service lines (both on a Goods & services request), with milestones confirmed so far.
- When the supplier marks a milestone done, the requester gets “Review & confirm” and a Confirm service delivery screen: milestone details, supplier evidence, a decision (delivered in full, partly delivered, not delivered) and a comment, required unless confirming.
- The items table shows a service icon and, on Goods & services requests, each line's type and the purchase order or contract fulfilling it.
- Frontend only. The fields and endpoint it needs are in `docs/service-confirmation-api-contract.md`.

### Department Head route screenshot setup

- Increased the shared sidebar mount wait to tolerate slow parallel route startup in the Playwright screenshot setup.

### CFO supplier awards

- Added a CFO Supplier awards page under Delivery & orders, ahead of Purchase orders, with a status filter, recommendation table and icon-only review action.
- Connected recommendation review and CFO sign-off to the existing evaluator, quotation and award API contracts, with a handoff to the CFO Purchase orders screen after award finalization.
- The backend repository currently has no award endpoint implementation; award loading and sign-off require backend support for the existing frontend API routes and CFO permissions.
- Verification: `npx vite build` and `git diff --check` passed. The full `npm run build` TypeScript phase (`tsc -b`) did not complete during this run.

### Campuses and sections, Sage supplier sync, CFO purchase orders, compact layouts

- Budget availability now checks each request against its applicable section, school or shared department funds.

- Grouped schools under campuses and sections under schools on the Organizations page. Departments now show every assigned school in one directory entry.
- Verification: the campus hierarchy and school-scoped section creation UI test passed.

- Added campus and section setup to Organizations and scoped reviewer assignments to Users & Permissions. Reviewers reuse the existing approval workspace.
- Added request origin to review screens and section and shared department information to budget uploads and item budgets.
- Verification: TypeScript type-check and all 12 role-profile tests passed.

- Extended the Sage sync button with read-only previews of items, GL data, purchase orders, receipts, and invoices.
- Let Procurement Officers choose an existing GreenHill supplier when the Sage vendor uses a different name.
- Added a Sage supplier pilot to Procurement Supplier Management. Procurement Officers can preview Sage vendors and confirm an existing supplier match.
- Removed the “Prepare a template” guide from System Admin’s Document templates page and updated the browser check to expect its absence.
- Added Purchase orders to CFO navigation and page search so the CFO can open orders awaiting signature.
- Updated the role profile test to require the CFO signing destination. All 20 role and workspace address tests passed.
- Verification: 19 header and navigation search tests passed, and the CFO purchase-orders route resolved directly.
- Adjusted shared workspace sizing and dashboard grids for narrow content areas. The admin budget card keeps the full amount readable as the cards reflow. Chrome verified the budget amount at seven widths from 320px to 1920px.
- Stacked the Supplier Company Profile actions below its heading on narrow screens. Chrome verified the route sweep across all 12 role profiles at 360px, 768px, and 1280px using mocked API responses.
- Made shared desktop navigation and page spacing adapt to short windows. The System Administrator dashboard keeps four summary cards and two aligned charts on desktop, with the currency and budget amount on one line at the tested desktop sizes. Tablet navigation fits on one row.
- Used the actual workspace gutter for Finance Budget Availability actions and reflowed Supplier RFQ filters based on the space beside navigation.

## 2026-12-06

### Contracts from approved requisitions (procurement officer)

- Replaced the procurement officer's read-only Contracts view with a Contracts page in the Purchase Orders style: summary cards, a contract queue of approved services (including the service lines of Goods & services requisitions) with an approved sourcing decision, and a list of contracts prepared from requisitions.
- Added Create Contract: choose an approved requisition, price its service lines, set the contract period, service location, terms and payment milestones (which must add up to the services total), attach the signed contract and generate it for approval.
- On Goods & services requisitions, Prepare purchase order now only checks that goods prices do not exceed the awarded quotation, since the quotation also covers the services.
- Documented the backend contract in `docs/contract-from-requisition-api-contract.md`. The queue and Generate contract need those endpoints before they work against the API.

### Goods & services requests

- Added a third request type, **Goods & services**, to Create requisition. Step 2 then offers both Add item and Add service; each line keeps its own type, icon, fields (quantity or duration) and catalogue, and the review lists each line's type.
- Switching to Goods & services keeps the existing lines; switching back keeps the lines of the chosen type. A cart holding both goods and services now opens as a Goods & services request.
- Saving sends `request_type: "mixed"` and a per-line `item_type`. Purchase-order screens accept mixed requests and use only their goods lines. Lists fall back to the label “Goods & services”.
- Documented the backend contract in `docs/goods-and-services-request-api-contract.md`. Saving a mixed request fails until the backend supports it.

### Finance audit table filters

- Grouped audit search, date range and filters into a consistent bordered toolbar card, with even filter sizing and responsive wrapping. Preserved all filtering and CSV export behavior.
- Extended the grey Audit Trail search fill across the full control, including the search icon area.
- Centered the Reference ID column heading and values within the column.
- Verification: `npx oxlint src/pages/FinanceAuditTrailPage.tsx`, `npx vite build` and `git diff --check` passed. Lint reported the page's existing set-state-in-effect warning; the build reported the existing large-chunk warning.
- `git diff --check` passed for the search fill and column alignment adjustments; build not rerun.

### System Admin approval routes

- Replaced the approval matrix's three-panel designer with a searchable, filterable routes table that uses configured route records.
- Added the referenced Create New Approval Route dialog and passed its details into the existing route proposal editor; route edits continue to use the same proposal and stage configuration workflow.
- Added a route stages view and retained the route simulator and emergency deadline controls.
- Verification: `npm run lint`, `npx vite build` and `git diff --check` passed. Lint reported existing project warnings; production build reported the existing large-chunk warning. `npm run typecheck` (`tsc -b`) did not finish during this run.

### CFO search and approval actions; shared Contracts spacing

- Kept CFO search fields on the grey table surface and made the School approvals Action cell icon-only, matching Configuration approvals.
- Changed the Configuration approvals Back to Approval button to the shared purple primary style.
- Removed the extra inner page padding from the shared Contracts register so the AppShell page gutter stays consistent across roles, including Department Head.
- Verification not run.

## 2026-12-05

### CFO typography scale

- Matched CFO workspace typography to the System Administrator scale from the design system: 13px body and labels, 12px captions, 29px page titles, 17px panel headings and 14px subheadings.
- Verification not run.

### CFO Configuration approvals row action

- Replaced the combined eye icon and “View details” label with the shared accessible icon-only button in the Action column.
- Verification not run.

### Frontend bundle splitting

- Load workspaces, workspace pages, and public-link screens on demand. The production build now emits a 279.26 kB entry script and a 399.95 kB largest JavaScript chunk, below the existing 500 kB warning threshold. Verified with the production build and 72 Playwright checks against its preview.

### Supplier quotation trend line

- Simplified the supplier quotation trend to a clean line with its axes and date labels: removed the area fill, point markers, and decorative chart-heading icon while retaining the range control and hover details.

### Supplier Opportunities card layout

- Reworked both Opportunities and RFQs into compact, responsive cards with category and submission-status badges, close dates, and clear quote, detail, and message actions, following the supplied reference.
- Replaced the large summary tiles and pill tabs with a compact underlined tab row, and kept the live search, filters, sorting, account permissions, loading/error states, and quote workflows.
- Kept campus filtering visibly unavailable because the current RFQ response does not provide campus values; the control uses the reference label without implying it is active.

### Finance notifications E2E navigation timeout

- Changed the Finance notifications E2E navigation wait to `commit`, then retained the existing rendered-page, feed, and API request assertions. This prevents the test from timing out while waiting for delayed page load events.

### Supplier dashboard reference layout

- Matched the supplier dashboard summary cards, quotation and order charts, opportunities table, recent updates, and quick actions to the supplied reference while retaining the shared Montserrat font and existing live data and navigation.
- Matched the quotation and order status panels to the close-up reference with compact panel heights, a thin purple trend line, and the blue order ring. Kept the quotation trend’s date range control and interactive points.
- Increased supplier KPI card height, icon size, label size, and metric size so the values remain easy to read on desktop and mobile.
- Increased quotation chart axis and date-label legibility, removed date-range truncation, and kept timeline labels visible when supplier data is unavailable.
- Expanded the quotation trend and adjacent order-status cards to 300px on desktop and 260px on narrow screens, enlarged and centered the donut chart, and kept the expandable analytics section as a clear control at the bottom of the scrollable page.
- Kept the supplier Refresh action in the upper-right of the dashboard heading and reduced the quotation chart’s axis and month-label sizes.
- Restored a subtle quotation area fill and applied lowercase compact styling to status labels without changing their source values.
- Reduced the supplier quotation trend’s visible marker radius while preserving hover and keyboard access to each chart point.
- Contained the chart inside its panel and hid interactive markers until supplier data is available, while retaining the shared empty-series zero baseline.
- Verification: `npm run test` passed (279/279), `npm run test:ui` passed (544/544), `npm run build` passed, and `npx playwright test` passed (296; 24 skipped, 0 failed).

## 2026-12-03

### Playwright address fallback synchronization

- Kept address routing and role access unchanged while allowing slow development-server navigations to settle before the address fallback checks assert the explanatory message. Raised Playwright's default wait budgets for local bundle and page rendering time, and made the no-referrer check accept Chromium's empty value for an omitted header.
- Verification: `check:ui`, `check:boundaries -- --strict`, TypeScript, lint, `npm test` (279 passed), `npx vitest run` (541 passed); all 31 address/referrer checks and all 13 targeted reruns passed. Full suite had 294 passed and 24 skipped, with two slow heading checks that passed in isolation; final full run pending.

### Purchase order preparation

- Purchase order preparation prefills the winning supplier, matched quotation prices, and saved delivery date and terms. Unmatched prices require manual entry from the winning quotation.

## 2026-12-04

### Award step: one clear next action, and a Finalize dialog like Approve Requisition

- After a draft award is saved, the Award step no longer shows the “Draft another award” form and a second “Save draft award” button under the draft. It shows a progress line (Draft saved → Finalize → Purchase order) and the draft as one card: supplier, a “Draft · suppliers not told yet” badge, award amount, evaluation score, price rank, evaluator, justification and a single “Finalize award” button. Choosing another supplier is behind an “Award a different supplier instead” link, shown only when another bid is free; with one bid the page says there is nothing else to award. The green “draft saved” banner is now a screen-reader status, since the card says it.
- After finalizing, the card turns green (“Final award”, suppliers notified, locked) and its one button is “Create purchase order”.
- The Finalize dialog follows the Approve Requisition dialog: “Finalize Award” title and description, a summary box (supplier, award and RFQ references, Draft pill, amount, evaluation score, other bids), “What happens next”, “This can’t be undone”, Cancel and a green “Finalize award” button. A failed finalize now keeps the dialog open with the reason, like the approval dialogs.
- Split into `components/procurement/award/` (`AwardProgress`, `AwardSummaryCard`, `AwardDraftForm`, `FinalizeAwardDialog`, `awardFacts`) so `AwardPanel.tsx` stays under 400 lines. No API changes.
- Verification: `tsc -b` clean, no new lint warnings, `check:ui` and boundaries pass, Prettier clean on the changed files, unit 279 of 279, component 541 of 541 (new tests: draft card, one-bid message, “Award a different supplier” link, dialog content, failed finalize), build passes, 83 procurement officer browser tests pass. Checked in the app at 1440px and 390px: draft with one and two bids, the dialog, and finalized.

### Contracts sidebar placement

- Grouped Contracts under Work for Procurement, Department Head, Budget Holder and CFO.
- Verification not run.

### Contract register column spacing

- Distributed the six Contracts table columns evenly across the table while retaining the existing value alignment and milestone truncation.
- Verification not run.

### CFO Budget oversight controls

- Moved the financial-year selector and selected-period display from the Budget oversight heading into the Financial year & periods table toolbar. Removed the Refresh button and its page-specific reload state.
- Gave the Remaining and Utilization columns equal widths, keeping their headers, values and utilization bars evenly distributed.
- Aligned the budget utilization table headers and amount cells and brought its supporting text and status label up to the design-system type scale.
- `git diff --check` passed; build not rerun for the spacing adjustment.

### CFO Configuration approvals layout

- Made the submitted-changes and review-details panels stretch to the same height in the two-column layout, while keeping their heights content-driven and allowing them to stack on smaller screens.
- Verification not run; this was a layout-only adjustment.

### CFO Configuration approvals table

- Replaced the split changes list and always-visible details panel with the shared searchable, status-filtered list table. Added a row-level View details action that opens a shared drawer with the existing review information and pending approval/rejection actions.
- Removed the Configuration approvals Refresh button; refresh remains on Overview only.
- `npm run build` passed; Vite reported the existing large JavaScript chunk warning.

### CFO School approvals table

- Replaced the split school list and details panel with the shared searchable, status-filtered table and a row-level View details drawer. Preserved school registration details, review notes, approve/reject behavior, status filtering and success/error feedback.
- Removed the School approvals Refresh button and its page-specific styling; refresh remains on Overview only.
- `npm run build` passed; Vite reported the existing large JavaScript chunk warning.

### CFO Approval queue table spacing

- Set the Approval queue table to fixed equal-width columns so headers and values distribute evenly. Allowed longer budget states and row actions to wrap within their cells.
- Verification not run.

### Shared editable control surfaces

- Set enabled dropdowns and user-editable text/date fields to the white panel surface in light theme; disabled and read-only controls retain their muted state styling.
- Verification not run.

### Shared control surface correction

- Corrected the agreed contrast: dropdowns stay white, while text-entry fields, search bars, date inputs and textareas use the grey table surface in light theme.
- Verification not run.

### End-to-end time limits for two slow Budget Holder tests

- `budget-holder-flow.spec.ts` “returns, rejects with a reason and approves” now uses `test.slow()`: it loads the approval queue three times (about 4 s each on the dev server) and ran into the 30 s default. It failed the same way on `origin/dev` before today's commits.
- `budget-holder-spacing.spec.ts` time limit raised from 120 s to 240 s: each test loads about ten pages and waits for the network to settle, which passed two minutes when the whole suite shares one dev server. Both tests pass on their own; only the limits changed.
- Verification: both spec files 24 of 24. Full local runs before the change: unit 279 of 279, component 539 of 539, e2e 293 passed with these two failing (other one-off failures passed on re-run).

### Bid Evaluation opens the requisition that was clicked

- The officer dashboard's “Award and order” / “Evaluate bids” links opened Bid Evaluation on the first approved requisition in its list, not the one in the clicked row (REQ-0015 opened REQ-0019). Stage links now carry the requisition id through `navigateProcurementStage` to `BidEvaluationPage`, which opens that requisition. A stage link with no requisition, or one that is no longer approved, now shows the “Ready for evaluation” list instead of guessing.
- Verification: 3 new tests (dashboard passes the row's id; the page opens the named requisition; falls back to the list) fail on the old code and pass now. Full UI suite 539 of 539, `tsc -b` clean, `check:ui` passes, no new lint warnings.
- Still open, backend: saving a draft award returns a 500 on PostgreSQL because the award-number counter is locked with `select_for_update()` outside a transaction (`requisitions/views.py`, `SolicitationAwardListCreateView.post`).

### Committee member pages: layout polish

- The member page's top bar and content now share one centred column (`max-w-5xl`), so the logo and the member's name line up with the page. The page body had been running full width because a shared rule (`#root main { max-width: 100% }` in `responsiveShell.css`) overrode the cap on `<main>`; the cap now sits on an inner wrapper and the shared rule is untouched.
- Scoring grid: each bid's header is now a small card with the supplier, the amount, delivery and payment as chips, and an outlined “View full bid” button (it was a small text link). “Score 0–100 · Technical/Commercial %” moved out of the table header into a heading above the table. Reason boxes read “Reason (optional)”, and the total reads “2 scores to go”. The phone layout uses the same bid card.
- The thank-you page is a narrower centred card (`max-w-xl`) in the style of “Requisition submitted”: a ringed tick, “Evaluation submitted”, a Locked badge, the recommendation and totals in one box.
- Verification: `tsc -b` and oxlint clean; 33 committee and procurement tests pass; `check:ui` passes with no metric above its baseline. Checked in a browser at 1600px and 390px with one and two bids, scoring and submitted.

### Supplier dashboard charts

- Removed fixed heights from Quotations Trend and Orders by Status so the plot, axis labels, order ring, and legend fit inside their cards.
- Let the full quotation date range wrap and kept the large chart hit areas transparent.
- The order ring uses a neutral color when the supplier's live order list is empty.
## 2026-12-02

### CFO refresh placement

- Removed the current-financial-year chip and general Refresh button from Verification Reviews.
- Added a CFO Overview Refresh action that reloads all Overview data sources together; kept Verification Reviews Retry for load errors.

### CFO Verification Reviews

- Removed the purchase-request document verification list and its Verify/Reject actions from CFO Verification Reviews. The shared component remains available on Invoice Verification.

### CFO Overview spacing

- Aligned CFO Overview panel padding and section gaps with the shared design-system tokens while keeping the shell's existing 24px desktop / 16px small-screen page gutter.
- Verified with the production build; Vite reports a large JavaScript chunk warning.
### Committee loading message

- Fixed saving committee criteria (and inviting, resending, removing members and recording the recommendation) failing on the live server. The server sends the committee's `solicitation` as an object, but the panel used it as a number, so every action went to `/solicitations/[object Object]/committee/…` and got a plain 404. Actions now use the RFQ's id, the type matches the server, and the panel tests use the real reply shape (3 of them fail without the fix).
- The committee panel and the committee member page no longer say the server “does not support” committees when a reply has no reason code. A bare 404, a 502–504 from a server that is waking up, or a reply in the wrong shape now shows “The committee could not be loaded… Try again in a moment.” with a Try again button. The live backend was confirmed to serve the committee endpoints. Committee tests: 33 pass.

### Bid Evaluation redesign (frontend only)

- Bid Evaluation now opens on a “Ready for evaluation” list with Needs me / Waiting / Done / All filters and a next-step label per requisition. Opening one shows a four-step workspace (Bids, Criteria, Score, Award) in place of the nine tabs; documents and history moved into a “Record” drawer.
- Step 1 shows each bid as a card (amount, difference from lowest, delivery, payment, response) with a full-bid drawer. Step 2 edits Technical / Financial weights and criteria; price is scored automatically. Step 3 lets the officer score alone in one side-by-side grid with live totals and ranking, or hand scoring to the committee (criteria carried over). Step 4 pre-selects the top bid and carries the reason into the award.
- The conflict-of-interest check now opens before scoring or awarding.
- Committee member link pages redesigned: light header with the member's name and due date, a Declare / Score / Review & submit bar, side-by-side scoring with reasons and autosave, a one-bid-at-a-time phone layout, a ranking review with a recommendation, and a locked thank-you page.
- Frontend-only limits: criteria and draft officer scores stay in browser storage until the evaluation is saved; bidder names on the declare step and item names in a bid show only once the API sends `bidders` and line `description`.
- Verification: `tsc -b` clean; 49 procurement/committee tests pass; `check:ui` arbitrary values 759→750, tables 50→48, raw controls 329→327, colours and inline styles unchanged. The existing files-over-400-lines failure (40 vs 39) predates this work; no new file is over 400 lines.

### Tests

- Updated two stale tests to the current page wording: the contracts page heading is now “Contracts”, and the department budget commitments footer reads “Showing x–y of n commitments”. Full suite: 535 of 535 pass.

### UI metrics check

- Moved the auditor request page's Files and Links lists into `src/pages/auditor/RequestRecordLists.tsx`, bringing `AuditRequestPage.tsx` from 403 to 324 lines. TS/TSX files over 400 lines is back to the baseline (39), so `check:ui` passes without raising the baseline. Auditor component (9) and browser (6) tests pass.
- Updated the department budgets test to match single-page pagination: with one page of commitments the page buttons now stay visible and Next page is disabled.

### Contract Officer register

- Replaced the contract register's workflow tabs and card/table switch with one live, searchable contracts table.
- Kept the status filter at the far end of the search row without a visible redundant label, and retained the Status table column.
- Added the live next-milestone value when supplied by the contracts API; missing or completed milestone data is described without inventing records.
- Removed the register Refresh button while preserving loading/error feedback, retry actions, contract detail access, and existing workflows.
- Verified with the focused Contract Officer UI tests (3 passed) and production build; Vite reports a large JavaScript chunk warning.

## 2026-12-01


### Bid Evaluation requisition list

- The approved requisitions view now opens as a full-width searchable table with request, title, category, bid count, declaration, evaluation status and Evaluate action. Selecting Evaluate opens the existing evaluation workspace; existing committee and award deep links still open their workspace directly.
- Renamed the list heading to “Ready for evaluation” and set table rows and actions to a compact, medium-weight type size.
- Financial Evaluation now includes a live relative-price comparison bar for loaded supplier quotes, with the lowest valid bid scaled to 100. The existing financial criteria editor and scoring calculations remain in place.

### Department Head budget workspace

- Added Cost centres and Commitments tabs to Department Head budgets, backed by the existing live budget snapshot. Cost centre rows show allocation, reservations derived from the existing commitment list, remaining allocation and utilization; per-centre spend remains unavailable because the current API does not expose it.
- Added commitment search and All, Approved and Submitted filters, with the status filters directly beneath the search field. Preserved the existing refresh, request data, summary metrics and paginated commitments.

### Contract Officer typography and department screen

- Aligned Contracts repository title, description, panel heading, tabs and buttons with the design-system type scale.
- Removed the bulk departments and cost-centres upload panel from the Departments screen.

### Table text truncation

- Added consistent ellipsis truncation for long static cell values across application tables, retaining full values in shared table cell titles and leaving editable/action and document-preview cells intact.

### Dashboard activity chart typography

- Balanced the chart's y-axis values and date labels at the shared 12px caption size.

### Sign in again after a refresh

- Refreshing the page (F5, Ctrl+R or the reload button) ends the session and shows the sign-in page with "For your security, please sign in again after refreshing the page." The address and saved drafts are kept, so the user returns to the same page after signing in. Opening the app from a link or a new tab is unchanged. Public links (supplier, committee, external approval) are not affected.
- Browser tests that reloaded only to load data again now open the same address instead; the address test now checks the sign-in step after a refresh.

### Schools register

- Replaced the selected-school profile view with a schools table showing each school’s code, head, delivery address, status and row-level Edit school action; kept Add school above the list.
- Removed the redundant school selector from the Schools screen and removed Services from its navigation. School selectors remain on the modules where they scope department, cost-centre and budget-line records; Services keeps its own screen.

### Separate organisation submodule content

- Moved the department table and upload panel to Departments, and show school, cost-centre and budget-line records only in their respective modules.
- Added department and cost centre selectors to the Cost centres and Budget lines screens so records remain scoped and actionable after separating the modules.

### System Admin sidebar organisation submodules

- Reorganised System Admin navigation to show Schools, Departments, and Services in the Organisation & users group, with Budget lines, Financial years, Cost centres, and Budget controls in Finance.
- Kept the existing Organisations route for the Schools entry and added destinations for the new modules; Departments, Cost centres, and Budget lines bring their corresponding records into view.

### System Admin organisation navigation

- Replaced the Schools/Holdings/Services navigation and school tree with Schools and Services navigation plus a live school selector. The selected school now drives its profile, department table, cost centres and budget lines.
- Removed Holdings from the organisation screen and replaced the Services list with a client-requirements placeholder until service structure is provided.
- Removed the Document guide and all related copy from the department and cost-centre upload panel; kept the existing template download, upload, preview, and approval submission workflow.

### Purchase rules navigation and simulator

- Replaced the purchase-rule category tab row with a stage-specific Rule type select in the table toolbar. Changing the workflow stage refreshes its available rule types and the selected category still drives the existing data, search, status and edit actions.
- Moved Test a purchase into the shared design-system dialog. The existing Run simulation flow and its separate simulation-result dialog remain in place.
- Kept Document templates visible only for Contracts and Orders & receipts.

### Evaluation committee

- Committee member page: show the conflict-of-interest step until the declaration has a `declared_at` (the server always sends a declaration object, so the old check skipped the step, hid the bids and made saving scores fail with `declaration_required`).
- Committee panel: after an invite or a new link, say the email was sent only when `delivery_status` is `SENT`; when it is `FAILED`, say the invitation was saved but the email could not be sent.
- Tests for each declaration state and both delivery results, plus `e2e/committee-evaluation.spec.ts`.

### Public open tenders

- Show a shareable public link after publishing an open tender, and let suppliers register or sign in to access its RFQ after approval.
- Keep registered supplier invitations and the existing restricted and direct sourcing flows. Frontend production build passed; backend supplier registration and approval regression checks passed.


## 2026-11-30

### Purchase orders

- Provide an editable, prefilled order template with a specification column, and accept the completed template against the saved approved order.
- Add reusable staff signatures, procurement or CFO signing, and signed-order distribution to the supplier, CFO and selected store and finance users.

### Internal Auditor: Activity, Requests and Issues

- The auditor's seven pages (Overview, Procurement records, Financial records, Audit trail, Exceptions, Findings, Audit reports) are replaced by three: **Activity** (who did what, and when, filtered by role — All, Requesters, Dept heads, Budget holders, Finance, Procurement, More — and by area, with an event drawer that puts Raise issue first), **Requests** (search any number; a read-only request page with Details, Items, Approvals and a History panel with Changes, Files and Links tabs, open-issue banners and a Locked badge) and **Issues** (To review / Awaiting reply / Closed; an issue page with Finding, Recommendation, Evidence, Reply, Timeline, Follow up and Close). One Raise issue form (Title, Severity, Finding, Recommendation, Owner, Due, Evidence) is used everywhere.
- New page keys `Audit activity`, `Audit requests`, `Audit issues` (`/audit-activity`, `/audit-requests`, `/audit-issues`); the auditor lands on Activity. An open request or issue is kept in the address (`?request=1042`, `?issue=5`). The read-only badge now says "Read-only".
- New `src/api/audit/workspace.ts` follows docs/auditor-api-contract.md. Until the backend update ships: Activity hides the role tabs and keeps the module filter when `/api/audit-logs/role-counts/` is missing; a request shows only its own history and files when `/api/audit/requests/{id}/` is missing; Issues explains that issues are not available yet.
- Only auditor files changed, plus the auditor's own entries in `navigation.ts`, `roleProfiles.ts`, `navGroups.ts` and `pagePaths.ts`. Removed the 16 retired auditor page files. Rewrote `e2e/auditor.spec.ts` and its fixture for the new screens.
- CFO and board: a read-only **Audit issues** page (Reports & activity) listing the issues the auditor escalated as Critical (Awaiting reply / Replied / Closed), with the read-only issue page; the "Critical audit issue" notification opens it (`?issue=<id>`). It reuses the auditor's list and issue page. Shared files touched only for this: one menu item each in `executiveNavigation` and `boardNavigation`, one route and one header exclusion in `AdminApp.tsx`, one notification branch in `Header.tsx`. Until the backend update (doc 3.4) ships, the page says issues are not available yet.
- Auditor issue page: Follow up and Close show only once the owner has replied (`to_review`), as the backend requires, or as the server's `permissions` say.

### Supplier performance delivery table

- Replaced the supplier performance cards and charts with a supplier-by-supplier delivery table for dispatched orders, including timing outcomes, disputes, totals and the on-time rate. The report uses purchase order and delivery update data and supports CSV export.
- Applied the same supplier-by-supplier delivery table to the System Administrator performance overview, preserving its supplier/date filters and refresh action. Uses the shared design-system `DataTable` and theme tokens.
- Removed the generic Records table and Configuration guidance rail from the System Administrator Performance screen; the supplier performance overview remains.
- Tightened the empty state spacing for this wide performance table while retaining the shared table header, cell alignment, overflow, and theme tokens used by other modules.
- Renamed the panel heading to Supplier performance and placed supplier search, delivery-status, supplier and date filters in the shared table toolbar directly above the table.
- Removed the explanatory timing note from the Supplier performance table footer.

### Purchase rules stepper labels

- Removed the numbered circles from the Purchase rules navigation. Step names and the selected-step indicator remain available.

### System services tabs

- Removed Notifications and Notification delivery from the System Administrator System services tab bar. Existing notification data and delivery behavior are untouched.

### Approval matrix stages

- Added a theme-aware divider after each stage in the approval route form so stage fields read as separate sections.

### "Requisition submitted" page

- The confirmation after submitting a requisition is now a centred receipt card: a large green tick, "Requisition submitted", a line naming the request, the REQ number as a copy button beside a "Pending approval" badge, four details with icons (category, items, needed-by date, urgency) and View requisition / Create another / Back to requests. One column on phones. The estimated total was left out because requesters do not enter unit prices.
- `RequisitionSubmissionConfirmation` takes optional `items`, `requiredDate` and `emergency`; `CreateRequisitionModal` passes them from the form. Removed the unused `.requisition-review-summary` style. Added `RequisitionSubmissionConfirmation.test.tsx`.

### Catalogue & categories row actions

- Admin Catalogue & categories: Edit is now a pen icon button (no "Edit" text) beside a red-outlined Delete bin, kept side by side in the items and categories tables. The header Import menu now reads "Import catalogue". Buttons keep their "Edit …" / "Delete …" accessible names.
- Deleting a catalogue item or category now asks in an in-app dialog (`catalogue-admin/CatalogueDeleteDialog.tsx`) instead of the browser's confirm box: a summary card, a red note on what deleting does (for a category, how many items go with it), and white Cancel / red Delete buttons. The delete requests themselves are unchanged. Added `CatalogueDeleteDialog.test.tsx`.
- Test: the goods/services five-step test in `CreateRequisitionForm.test.tsx` now has a 15-second timeout; it types every field key by key and ran just over 5 seconds on a busy machine.

### Procurement Officer supplier directory and review dialogs

- Supplier Directory tab: new heading and description, status pills (All suppliers, Pending review, Active, Rejected, each with a count) and search, and a table with Supplier (with its SUP code), Contact, Phone, Status and a Review or Manage button. Phones get cards instead of the table. The directory now loads every supplier once and filters on screen. Removed the tab's duplicate Register Supplier button and the "Pending suppliers only" checkbox; the header Register Supplier button has a softer purple style on every Supplier Management tab.
- Review/Manage window: a larger window with a supplier summary, "Required documents · x of 4 verified", one row per document (type, file name, expiry date, status, Download), Verify and Reject only on documents still pending review, the "Link a supplier user account" form folded away, and Approve supplier / Reject supplier only for pending suppliers.
- Added `components/procurement/SupplierDecisionDialog.tsx` with Approve Supplier, two-step Reject Supplier (reason, then confirm), Verify Document (optional comment) and two-step Reject Document, in the same style as the purchase-request dialogs. Approval is not blocked by unverified documents; the Approve dialog shows an amber "x of 4 required documents verified" warning instead. Approve has no comment box because the backend does not store one.
- Added `supplierAccountStatus` and `supplierDocumentReviewStatus` to `lib/status`, and `expiry_date`/`uploaded_at` (already sent by the backend) to `StaffSupplierDocument`.
- Verification: `tsc -p tsconfig.app.json --noEmit` passed and the new `ProcurementSuppliersSection.test.tsx` type-checks. Screens were checked in Chrome at desktop and phone widths from the current source. Vitest and the build could not run in the review environment, so run `npm run test:ui` and `npm run build` locally.

### One set of purchase-request decision dialogs

- Every purchase-request approve, reject and send-back now uses the same three dialogs: Approve Requisition (request summary and optional comment), the two-step Decline Requisition (reason, then confirm), and a new Send Back for Changes dialog with the same layout as approval but a required comment of at least 10 characters. All have a white Cancel button; Approve and Send back are green, Decline is red.
- Added `components/Requests/SendBackRequisitionDialog.tsx` and `components/Requests/PurchaseRequestDecisionDialog.tsx`, which picks the right dialog and keeps the existing save, error and close behaviour. `DeclineRequisitionDialog` gained the optional `portal`/`dark` props `ApprovalConfirmation` already had.
- Switched over: Department Head and Board approvals lists (Reject, Return), the request page (Request Changes, and the older layout's Return for Revision), Finance and Budget Holder request review (Approve, Reject, Send back), Budget Holder approvals (reject reason and the review window's Reject), Budget Holder exceptional budget, the Budget Holder send-back page and Finance budget availability (Approve).
- Finance approval now sends its optional comment to the same approve endpoint the other roles use. Unchanged: the Request exception dialog and the supplier, supplier document and purchase order dialogs.
- Verification: `tsc -p tsconfig.app.json --noEmit` passed and the changed test files type-check. Updated the Board approvals and Budget Holder send-back tests and added `PurchaseRequestDecisionDialog.test.tsx`. Vitest and the build could not run in the review environment, so run `npm run test:ui` and `npm run build` locally.

## 2026-11-29

### System Administrator form order

- Audited the System Administrator forms and documented the shared ordering: administrator-entered details first, generated and system-populated read-only information last. Existing forms already follow this order; forms without generated metadata remain unchanged.

### Catalogue toolbar order

- Reordered the Catalogue & categories actions to Add item, Add category, Import, then Refresh. Button behavior is unchanged.

### Purchase rules navigation

- Removed the horizontal connector lines between Purchase rules steps. The named sections remain directly selectable and are spaced across the stepper without implying a chronological sequence.

### Catalogue search controls

- Removed the sort dropdown from Item Categorization. Items remain in alphabetical order and can be found with the catalogue search field; category, usage, and type filters remain available.
- The System Administrator Approved categories and Approved catalogue lists already use alphabetical ordering with search and no separate sort dropdown.
- Updated the design guide to preserve this catalogue-search behavior in future UI work.

### Supplier onboarding layout and required documents

- Supplier registration: every step now has its card padding back (the step 2 card used `--space-5`, which is not a design-system step, so the browser dropped its padding) and the card is centred on the page. The "Registration submitted" screen no longer says the account is ready to use while it is pending review, and names the four documents to upload.
- Added `components/supplier/supplierDocumentTypes.ts`, one list of supplier document types and the four required documents, used by the dashboard, Company Profile and Supporting Documents pages.
- Company Profile: "Upload document" opens a form that asks for the document type (and an optional expiry date) instead of saving every file as "Other", which never counted towards the required documents.
- Supporting Documents: the document type list uses the required documents' names and has no default, so a type must be chosen. Removed the name, issue date, description and signature inputs, which were never saved.
- Supplier dashboard: suppliers who are not yet approved no longer get a failed dashboard. The backend refuses RFQs, quotations, awards and purchase orders to them, so those requests are skipped. Pending suppliers see a "Finish your registration" checklist of the four required documents with an "Upload documents" button; rejected or suspended suppliers see who to contact.
- Verification: `tsc -p tsconfig.app.json --noEmit` passed, and the two changed test files type-check. Vitest and the production build could not run in the review environment (Windows-only native binaries), so run `npm run test:ui` and `npm run build` locally. Onboarding screens were checked in Chrome at desktop and phone widths.

### Supplier portal visual consistency

- Aligned Supplier page heading and description typography with the Supplier Dashboard reference and standardized the existing opportunities, deliveries, contracts, and supporting-document KPI card sizing.
- Put delivery and contract KPI labels before their values and added a visible page heading to My Quotations. Preserved Supplier data, API calls, navigation, filters, and actions.
- Matched Opportunities and Contracts & Awards KPI cards to a shared 72px white panel style, removed colored top borders across Supplier KPI cards, and hid the duplicate generic heading on the Opportunities route.
- Hid the duplicate generic administration heading on Supplier My Quotations, leaving its page-specific heading and description.
- Verification: Supplier Opportunities (2 tests), Supplier My Quotations (1 test), Supplier RFQ selection (1 test), `npm run lint` and `git diff --check` passed. Lint reports existing warnings elsewhere in the repository. `npm run check:ui` fails against the tracked baseline on metrics not changed by this work. Full tests, typecheck and production build were attempted but the local Node processes exited with out-of-memory errors. GitHub Actions supplier #428 `build` and `e2e` jobs did not start because GitHub reports an account billing/spending-limit issue.

## 2026-11-28

### System Administrator catalogue sort controls

- Removed the sort dropdown from both Categories and Items in the catalogue workspace. Both lists retain a consistent alphabetical order; search and category, school, type, and status filters remain available.
- Validation: `git diff --check` passed. Build and tests were not run for this presentation-only change.

### Procurement catalogue category and catalogue views

- Removed the upload-format hint and Upload help instructions from the Catalogue & categories page.
- Added top-level Approved categories and Approved catalogue tabs so each approved dataset is displayed in its own view. Preserved category management, item search, type and sort filters, item editing, upload preview and refresh actions.
- Verification: `git diff --check` passed. Production build started but did not return before interruption; local browser preview was unavailable because the desktop browser could not connect to the development server.

### System Administrator form field order

- Put user-entered details first and automatically populated information last in the shared configuration editor, including creator, approval/save status, generated code and linked read-only context.
- Moved the financial period code and catalogue item code after their editable fields; kept the document-template upload with the user-entered details.
- Verification: `npm run build` and `git diff --check` passed. Tests were not run.

### System Administrator page headers

- Removed the Administration breadcrumb, System administration eyebrow, area title and area description from shared System Admin configuration pages.
- Hid the generic page title and description on all System Admin routes while preserving their existing page actions.
- Verification: `git diff --check` passed. The production build caught and prompted removal of an unreachable type check; a follow-up build did not return before interruption.

### System Administrator catalogue & categories

- Rebuilt the admin catalogue page as three list tabs on the shared `ListTable`: Items (search, category, school and sort filters; Goods / Services / Change pending pills; Edit and Delete per row), Categories (item counts that open the filtered items, school types, availability, Edit and Delete) and Submissions (status, waiting time, Finance reviewer and note, Download, View and Correct and resend).
- Header actions: Refresh, an Import menu (upload a file, download the template, Update matching items), Add category and Add item. No summary cards.
- Adding or editing an item opens a side panel with the existing item form; changes are still sent to Finance as a catalogue submission. Uploads and returned submissions open a review step that lists problem rows first, blocks sending while a category is missing and treats a missing unit as a warning. Toggling Update matching items re-reads the uploaded file.
- Messages are dismissible toasts. Finance's catalogue approval view is unchanged. No backend changes.
- Split into `components/system-admin/catalogue-admin/`; moved `GroupedRows` to `CatalogueGroupedRows`. `CatalogueManagement` drops from 1,206 to about 670 lines.
- Also removed an unused import left in `CatalogueBrowser.tsx` by the Board removal, which failed `tsc -b`.
- Validation: `tsc -b --force`, Prettier, import boundaries and `git diff --check` passed; UI metrics did not rise (raw form controls and arbitrary Tailwind values down). Vitest could not run here; a new `CatalogueAdminWorkspace.test.tsx` is unrun. The real components were bundled with esbuild against mocked API responses and 32 browser checks passed (tabs, filters, edit and add drawers, category and item deletes, correction resend with `revision_of`, upload review and re-read, Finance view, 760px width).

### System Administrator organisation navigation

- Moved Financial years and Budget controls from the Organisation & budgets page tabs into sidebar destinations alongside Organisations.
- Replaced the Organisations page's combined Schools, Holdings and Services tree sections with three in-page tabs; each opens its own existing record list and Add/Edit actions.
- Kept school profiles, departments, cost centres and budget lines in the Schools view, and retained the existing configuration record API for all three organisation types.
- Added distinct page routes and short descriptions for Financial years and Budget controls.
- Verification: `npm run build` passed and `git diff --check` passed. UI tests not run.

### Item Categorization list

- Removed the Board view and the Board / List switch at the user's request; Item Categorization is list-only. Deleted `CatalogueBoard` and its styles.

- Replaced the category sidebar and card grid with one panel: search, category, usage and sort controls, plus All / Goods / Services / In requisition filter pills with counts.
- The shared `ListTable` shows code, item and description, categories, type, unit, demand (usage badge, bar and 90-day request count), requisition quantity and actions; 10 rows per page.
- Preserved Request, Add another, Remove, the separate goods/services requisition rule, Other, the requisition cart, and administrator item and category deletion.
- Split the browser into `CatalogueBrowser` and `CatalogueItemParts`; removed the old sidebar, card styles and `CatalogueBoard`. No backend changes.
- Catalogue messages now appear as toasts in the bottom-right corner, visible at any scroll position, with a close button. Errors (such as mixing goods and services in one requisition) are red and stay until closed; confirmations close after four seconds. A failed delete or background refresh no longer replaces the list with the load error; only a catalogue that never loaded shows the in-panel error with Try again.
- Validation: `tsc -b`, Prettier and `git diff --check` passed; UI metrics improved (raw colours and raw form controls down). Vite and Vitest could not run in the assistant's environment (no Linux native bindings), so the updated Node and Vitest tests are unrun; the components were instead bundled with esbuild and 27 browser checks passed (filters, pagination, cart rules, admin deletes, error and empty states, 760px width, light and dark themes).

## Supplier invitations

- Closed manual and open supplier registration in the frontend. Invited suppliers now verify their email with a private invitation link.
- Added invitation management, auditor read access and registration invitees beside the saved RFQ supplier selector.
- Validation: 63 Node tests, 491 Vitest tests and eight focused browser tests passed. Full browser and responsive validation remains blocked. See the supplier invitation progress record.

## 2026-11-27

### Purchase order readiness

- Show eligible goods requests after their sourcing award is finalized, and load the winning quotation for the matching sourcing document.

### Sourcing

- Let procurement choose a sourcing method without an administrator-configured sourcing rule; remove the sourcing-rule controls from administration.
- Choose open, restricted or direct sourcing from each prepared RFQ; tailor the supplier selection and skip repeated request selection.
- Remove remaining entry points to the old create-sourcing screens; prepared documents remain the starting point.
- Keep file downloads in the RFQ preview and leave the sourcing action on each prepared document.
- Remove the old create-sourcing menu; start from the action on each prepared RFQ or RFP.
- Open or resume sourcing from a prepared RFQ and retain its selected request items.
- Offer one RFQ document at a time in the sourcing interface.

### Contract Officer workspace

- Expand the contracts repository and rename its sidebar group after removing redundant side panels.
- Simplify the contracts repository and remove contract registration actions from the officer workspace.
- Load contract records and registration options from the contract API instead of showing design-preview data.

### Finance request history

- Keep Finance's request review history separate from its pending approval queue and show approved, returned and rejected outcomes. Wait for each refresh to finish before scheduling the next one.

### Approved request actions

- Show a disabled Approved action and the correct status when an already-approved request is opened in the review dialog.

### System Administrator organisation tree

- Renamed the organisation panel heading to “Organisation”, matching the sidebar’s British spelling.
- Kept the existing GreenHill Schools building icon, added a disclosure control for its school tree, and moved Add school beneath the organisation row.
- Renamed the Schools & departments tab to “Organisations” and kept every school disclosure visible; schools without departments show an empty state when expanded.
- Added GreenHill Holdings and GreenHill Services groups with separate icons, expand/collapse controls and Add actions. Backend persistence remains pending OrganizationUnit API support.
- Connected the Document templates shortcut in purchase rules to the existing System services screen.
- Validation: production build passed. Organisation upload UI tests passed. The full UI suite passed 477 tests; two requisition form cases timed out. Backend integration testing could not complete because the local PostgreSQL test database was unavailable.

### Supplier document preview

- Widened the RFQ/RFP preview, improved document table contrast and made it clear that prepared documents remain saved when the preview is closed.

### System Administrator table headings

- Use “Records” as the table heading when the selected System Admin tab already names the table, and keep the live record count beside it.
- Removed the repeated “Define the scope and controls for this configuration.” subtitle from System Admin records tables; retained table-specific guidance where it is useful.
- Updated configuration lists, document templates, archive views, alert templates and system parameters without changing their tab labels or table data. Kept distinct headings such as Configuration rules.

### System Administrator Add rule toolbars

- Moved Add rule actions beside the filters for configuration rule tables and purchase rule tables, matching the Compliance controls toolbar layout.
- Kept rule-specific action labels such as Add approval level; replaced the purchase-rule toolbar refresh button with its Add rule action.

### Organisation tree disclosure

- Added an accessible expand/collapse control beside each school in the organisation tree. Its solid triangle points right when collapsed and down when expanded; selecting a school remains a separate action.

### Supplier document preparation

- Added RFQ/RFP selection and a styled supplier document preview using the approved request details.

## 2026-11-26

### Finance budget availability

- Use a smaller Finance review queue response to reduce the data loaded before a request can be selected.
- Load Finance's review queue and selected request budget details independently of reference data, and validate the selected request through the Finance budget check before approval.
- Show available financial years, budget periods and departments as reference data, and explain which request details determine validation.

### Organisation assignment button

- Replaced the custom Save assignment button styling with the shared design-system primary button so its disabled, focus and enabled states match other actions.

### System Administrator table column alignment

- Aligned table headings with the corresponding row values across System Administrator modules, defaulting to left alignment while preserving explicit right and center alignment.
- Added the column alignment rule to the design-system table guidance.

### System Administrator table filter spacing

- Added separation between table panel headings and their filter controls, with a smaller gap from the filters to the table headers.
- Applied the spacing through the shared System Admin toolbar style and documented the pattern in the design system.

### Archive table filters

- Removed Apply filters from Eligibility review and Archive register; their existing filters reload records as values change, and Reset remains available.
- Reorganized the controls into a wide search field, compact filter controls and a trailing Reset action, following the Records table toolbar layout without changing table content.

### Supplier performance refresh label

- Shortened the refresh action label to “Refresh” while keeping its icon and behavior.

### Configuration rules heading

- Moved the rule count beside the Configuration rules title to match the Saved drafts heading pattern.

### System Administrator empty-table spacing

- Matched empty table spacing to the Saved drafts reference with a taller centered empty state, clearer gap above the table toolbar, and a separated record-range footer.
- Extended the same spacing to System Admin archive, financial settings and report history tables, while leaving other roles unchanged.

### Reports format dropdown

- Matched the Format selector to the Date range dropdown by removing its extra wrapper and using the same full-width design-system select styling.
- Kept the available format options and selection behavior unchanged.
- Validation: `npm run build` passed; tests not run.

### Balanced Admin tables, forms and activity panels

- Applied the design-system equal-height grid treatment to side-by-side System Admin tables, detail forms and guidance panels across configuration, organisation, catalogue and designer workspaces. Stacked layouts remain content-sized on narrow screens.
- Balanced the System Admin report activity panels and changed the activity row to a two-column layout that uses the available content width.
- Kept each panel's existing data, controls, actions and responsive overflow behavior.
- Validation: `npm run build` passed; tests not run.

### System Administrator table headings and filters

- Applied the titled table-panel pattern across System Administrator lists, keeping existing headings in configuration, catalogue, organisation, support, reports, settings and request tables.
- Added a titled, counted Archive register / Eligibility review table and placed its existing search and filter controls below the heading.
- Added counts beside the Configuration rules, financial periods, alert templates, system parameters, staff access and report history headings.
- Moved Users & Permissions search and filters into the Staff Access panel so its title, count, controls, table and pagination read as one list.
- Reused the shared data-table heading styles and kept the existing rows, filtering, pagination, permissions and actions intact.
- Validation: `npm run build` passed; tests not run.

### Compliance controls table layout

- Matched the Compliance controls table to the Saved drafts list layout, with a count beside its heading, search on the left and status filter beside Add rule on the right.
- Added a clear empty state and zero-record footer while keeping the existing configuration rows, filtering and add-rule behavior.
- Renamed the table heading to “Records” and applied that heading and count placement to Notification delivery, Documents & numbering, Archive & retention and Supplier performance.
- Applied the same heading and count pattern to Cost centres, Financial years and Budget lines; added concise empty states to the financial tables.
- Validation: `git diff --check` passed. The production build did not complete in the available shell session; tests not run.

### Board queue shows paged results

- The Board approval, exceptional approval, request review and audit trail pages read the Board queue through `boardApi.listQueue`, which expected a plain list. The backend sends it in pages (`{ count, next, results }`), so these pages could show no requests. `listQueue` now reads `results` and follows `next` until every page is loaded; a plain list is still accepted.
- Verification: the changed file has no type errors on its own (the full type-check timed out in this session). In Chrome, with a paged reply as the backend sends it, the Board exceptional approvals page lists the request.

### CFO invites board members to escalated requests

- On an escalated request (exception route, emergency, budget exception or over budget), the CFO's approval screens show a Board review panel: Board members who already have access, people invited, and the Board decision once recorded. The CFO can invite people by name and email, then resend, copy a new link or revoke access from the same panel.
- Frontend only. The panel, invite dialog and banner call `/api/evaluations/board/requisitions/<id>/invitations/` (and `/invitations/<id>/resend|revoke|link/`), `/api/evaluations/board/my-invitations/` and `/api/evaluations/board-invitations/<token>/`. These backend endpoints do not exist yet; until they do, the panel and banner stay hidden and existing screens are unchanged. An invited person's role is expected as the `Board Member (Invited)` group.
- Invited people see a banner on the Board approval pages naming who invited them and the request.
- CFO workspace and Board approval status filters now use underline tabs, the same look as the auditor workspace (approval queue, verification reviews, School/Configuration approvals, Board approvals). Department Head and Budget Holder queues keep their pills.
- The account set-up page for invited people is waiting for design approval and is not built yet.
- Verification: frontend type-check passes. Screens were checked in Chrome against sample data standing in for the backend.

### Downloadable RFQ preparation

- Procurement's sourcing workspace groups approved individual items by catalogue category. Items can move between groups or be set aside before generating an RFQ.
- Saved RFQs download as Word or Excel, using school details, specifications, units and quantities. Supplier prices and commercial fields stay blank; Excel calculates totals. The backend reserves each requisition line once and audits file creation, download and removal. Supplier invitations and bidding remain separate later steps.
- Reused shared tables and dialogs; retained the existing overview cards and sourcing registers. Added the public DataTable export used by the preparation screen.
- Verified generated files, permissions, audit events and concurrent reservations with 14 isolated PostgreSQL tests; verified preparation, both downloads, light/dark themes and mobile layout with browser tests. Production build and targeted component checks pass.
- Corrected test cleanup in budget navigation and normalised Windows line endings when checking the existing CSP hash. The UI metrics gate fails identically on unchanged `origin/dev` (`f964dcc`); this change adds none of its reported metric increases. Its baseline has not been weakened.
- Final verification: all 462 component tests (101 files), 276 logic tests, both RFQ browser tests, the production build and strict import boundaries pass. Backend checks cover all 1,568 discovered tests across an interrupted run (1,367 confirmed successful test IDs) and a passing 201-test continuation; the final RFQ-focused 14 tests and migration consistency check also pass. No production database was used, and no push was made while the existing UI metrics gate remains red.

### Procurement submodule header and catalogue label

- Hide the Administration breadcrumb and Procurement configuration heading across all Procurement submodules while keeping each module's content and navigation available.
- Remove the repeated rule-group heading above the Purchase rules table so configured rows sit directly beneath the selected filter.
- Show the selected filter's configured rules, retain the empty-state table spacing, and provide a refresh action beside the status filter.
- Use “Catalogue & categories” in the sidebar label.
- Place a disabled “Document templates” action beside Add rule only for Contracts and Purchase orders & receipts, replacing the duplicate lower panel.
- Validation not run.

### Procurement sidebar modules

- The System Administrator's Procurement accordion now contains Purchase rules, Catalog and categories, Approval matrix, and Supplier performance directly beneath it. Selecting a child opens the existing Procurement configuration page on its matching tab; the sidebar expands to the current module.
- Increased active-tab contrast and underline weight using the shared accent tokens.

### Supplier dashboard visual refinement

- Reworked the supplier dashboard presentation to match the supplied compact workspace reference: live summary cards, quotation trend, purchase-order status, current opportunities, recent quote/award updates and quick actions.
- Kept the existing supplier dashboard API, live calculations, loading/error/retry behavior and filter state. Moved secondary supplier account, document and analytics panels into an expandable section. Quick actions use the existing supplier routes.
- Kept the payment amount out of the summary because the dashboard data source does not provide payment totals; used the existing awards metric in that card instead.
- Verification: frontend type-check and production build passed; no backend changes.

### Purchase rules workspace design

- Added a Purchase rules page heading and moved the existing Add rule action beside it. The generic administration breadcrumb and heading are hidden only while viewing Purchase rules and its rule groups.
- Kept the existing purchase stepper, rule-group filters, search/status filtering, API-backed rows and edit flows. The rules table and Test a purchase form now read as one shared panel, with the group name kept out of the table heading.
- The simulation result panel is shown only after a simulation completes; the existing API result, exception reason and approval chain remain unchanged.
- Removed the explanatory paragraph beneath Test a purchase while retaining all scenario fields and simulation behavior.

## 2026-11-25

### Finance Budget Utilisation percentage

- The Finance overview's Budget Utilisation gauge now rounds to one decimal place (15.5% instead of 15.485869144405731%) through the new `roundPercent` helper. Other roles' gauges are unchanged.
- Updated only the 1280 px Finance overview screenshot baseline, for this change alone. At 360 and 768 px the gauge figure is outside the captured area, so those baselines are unchanged.

### Budget alerts by event

- Budget Holder budget alerts are now recognised by event `budget_exhaustion`, which the backend sends. A `general` notification about `configuration.BudgetItem` is still accepted as a fallback for older alerts. Other events about a budget item are no longer treated as budget alerts. Marked DONE in `docs/backend-requests.md`.

### Why Approve is disabled

- The Budget Holder review detail, the Exceptional Budget decision panel and the Finance review detail now show the backend's `approval_blocked_reason` next to a disabled Approve button and as its tooltip. The reason is the button's accessible description. The Exceptional Budget panel now shows Approve as disabled with the reason instead of hiding it.
- Tests: `ApprovalBlockedReason.test.tsx` and Playwright cases for all three screens at 360, 768 and 1280 px. The request is marked DONE in `docs/backend-requests.md`.

### Budget Holder page spacing

- Budget Holder pages now use the General User page padding and spacing. Outer padding stays 24px, or 16px at 760px and below. The Overview uses 24px between the header, sections and content, like the requester dashboard. Every other Budget Holder page uses 20px (`--dashboard-section-gap`), like the General User `DashboardFrame` pages, and its card grids use 20px. The rules live in `src/styles/budget-holder/page-spacing.css` and apply only inside the Budget Holder workspace.
- `e2e/budget-holder-spacing.spec.ts` measures both roles at 360, 768 and 1280 px and expects them to match. Before and after: `docs/screenshots/budget-holder-spacing-1280-before.png` and `-after.png`.

### Shared light and dark colors

- Replaced pale fills on selected Audit reports, sidebar links and icon tiles with a theme-aware purple tint. Report headings and descriptions keep their text contrast when selected.
- Reused the palette in shared tabs and table selections, requester pages, finance and budget approvals, procurement and sourcing, and Store Manager and supplier controls. Finance alerts use the shared status palette for their existing meanings.
- Documented the accent tokens for future page work.
- Updated the sidebar loading test to use the project's ES2023 target. The production build, strict import boundaries and 50 focused component tests passed.
- Verified the Audit reports selection and active sidebar link in both themes in Edge. The audited text met a 4.5:1 contrast ratio. The sourcing and delayed-sidebar checks also passed against the production bundle.

### Sidebar highlight during navigation

- Apply the current-page highlight immediately to the whole sidebar row. Keep the icon and text on the same background while the destination loads.
- Verified the highlight in Edge with a delayed response. Ten sidebar and access tests passed.

### Audit overview cards

- Restored visible outlines, shared panel padding, and aligned card edges on the Audit overview. Used the existing grid spacing to separate the panels in light and dark mode.
- Verified the eight card outlines in Edge on desktop in light mode and on mobile in dark mode. All 14 focused auditor tests and the production build passed.

### Budget Holder overview cards

- Checked every card on the Budget Holder Overview against the backend (`docs/budget-holder-overview-cards.md`). Request Status now adds up, real budget alerts appear, and Pending approvals and Budget remaining open the right pages. Each data source loads, fails and retries on its own.
- Equal-height summary cards with helper lines; clickable request statuses that open Request Review filtered by status; committed and spent per department with readable axis labels and names; utilisation as committed plus spent in exact cents; recent requests with initials and a View or Review menu; My Tasks with pending reviews and unread budget alerts.
- Shared charts and cards changed only through optional props or a Budget Holder variant. Finance output is pinned by snapshots and screenshots taken before the work. Verified at 360, 768 and 1280 px.

### Shared sidebar dropdown typography

- Set links inside sidebar dropdowns to 13px across roles, with group titles at 12px. The change uses the shared navigation type scale and preserves the existing rows and icons.
- Applied the same 13px size to the standalone Dashboard or Overview link.
- Matched the Account & appearance menu actions to the shared 13px sidebar link size. The three role checks also cover the rendered account action sizes.
- Validation: verified the rendered Dashboard or Overview link, dropdown links and group titles in Edge as Store Manager, General User and Department Head. Ten sidebar tests and the production bundle build passed.

### Dark-mode navigation controls

- Unified the top-bar page finder and requester search backgrounds, with a softer purple keyboard-focus ring and readable clear icons.
- Replaced the solid purple theme toggle in Account & appearance with a muted tint and used the shared dark palette for menu hover states. Search, navigation and account actions keep their existing behavior.
- Validation: production build, import boundaries, 28 focused component tests and two Edge browser checks passed.

### Internal Auditor scope and live backend

- Trimmed the auditor workspace to the agreed scope, which still covers all ten user stories. Removed the separate Compliance review page and its sidebar item, the audit plan, ledger postings on a record, the response workflow on exceptions, and report preview, sections and school pickers.
- Connected the Overview to the backend's live `GET /api/audit/overview/` exactly as it is returned. It shows requisitions by status, approval counts, requisitions needing attention with their reasons, recent payments, payment status, and recent audit events. It shows "All dates" until the backend accepts a period. Monthly activity and money totals appear once the backend sends them.
- Audit reports now use the shared `/api/reports/` module, which already admits auditors. They list every report type except department reports, generate a report for a period, list every generated report and export any of them as PDF, Excel or CSV.
- A record's Compliance tab is now Checks: automatic checks against requirements (approvals, quotations, documents, amounts), grouped by area, with Record finding prefilled from the failed checks. Records show a plain document count instead of "attached of required".
- Exceptions are flagged without a responder or due date and are open or closed; follow-up happens on findings. A finding's Requirement is free text instead of a configured list.
- Rewrote `docs/auditor-api-contract.md` for the trimmed scope, marking Overview, Audit trail and Reports as live and listing what the backend still needs. Updated the auditor rows in `docs/backend-requests.md` and `docs/access-matrix.md`.
- Validation: type-check, lint on the changed files and strict import boundaries passed. All 275 unit tests passed, including a new test that reads the backend overview response. All 10 auditor browser tests passed in Edge with fixtures that match the live overview and reports responses. The overview, record checks and reports screens were inspected.

### Saved purchase order selector

- Disabled the purchase order selector when no saved orders exist and changed its placeholder to explain the empty state, preventing the browser-native empty option popup.
- Validation not run in this step.

### Report history column alignment

- Centered report row values and action icons beneath their matching column headings.
- Validation not run in this step.

### Shared search and refresh controls

- Matched module search fields to the bordered white frame and soft inner fill in the reference.
- Standardized System Admin refresh actions with the neutral bordered button from Archive & retention.
- Validation not run in this step.

### Report history action icons

- Replaced View, Download, Edit filters and Rerun text in report history rows with accessible eye, download, pencil and refresh icon buttons.
- Kept action labels available to assistive technology and on hover.
- Validation not run in this step.

### System Admin module typography

- Matched System Admin module text to the General User Montserrat scale: 13px body and labels, 12px captions, 17px panel headings, and 29px page headings.
- Kept metric values visually distinct.
- Validation not run in this step.

### System Admin dashboard cleanup

- Removed System configuration and Configuration review status while restoring Recent activity on the System Admin dashboard.
- Evenly spaced User directory, Recent activity and Account overview; procurement dashboard panels remain unchanged.
- Kept the three cards on one row in the shared 12-column dashboard frame, stacking them only on narrow screens.
- Validation not run in this step.

### System Admin control fills

- Set enabled selects to white and read-only or disabled form controls to grey throughout System Admin modules, with theme-appropriate grey in dark mode.
- Styled configuration read-only values to match the inactive field treatment.
- Validation not run in this step.

### Search menus across System Admin modules

- Enabled the reference search menu on every active System Admin dropdown, including short option lists, while retaining the existing threshold for other roles.
- Validation not run in this step.

### System Admin table header fill

- Applied the shared theme table grey to all table header cells across System Admin modules.
- Centered header titles within their columns and standardized horizontal padding for consistent spacing.
- Validation not run in this step.

### Consistent dropdown surfaces

- Standardized single-select dropdown backgrounds across all roles and pages using a shared light control token; dark mode retains its dark control surface.
- Left text inputs and multi-select list boxes unchanged.
- Validation not run in this step.

### System Admin white page backgrounds

- Changed the shared light-theme page surface to white for every System Admin route, leaving other roles and the separate navigation treatment unchanged.
- Validation not run in this step.

### Report panels and requester catalogue cards

- Added tokenized outlines and subtle card shadows to System activity, Recent activity, the report builder and report history panels.
- Separated the general requester's category navigation and catalogue browser into individual bordered panels, keeping the Department Head presentation unchanged.
- Preserved report and catalogue data, filters, item actions and navigation.
- Validation not run in this step.

### Report overview cleanup

- Removed the Report capabilities card and its timestamp from Reports; kept the refresh action in the page heading.
- Expanded the remaining System activity and Recent activity panels to a balanced two-column layout.
- Validation not run in this step.

### Uniform report filters and refresh action

- Matched report inputs and dropdowns to white panel surfaces so the tinted table header color is reserved for table headers.
- Changed the page action label to “Refresh” and styled it as an outlined button with dark text and a purple icon.
- Validation not run in this step.

### Report dropdown appearance

- Flattened Report type, Date range, Scope and Format into single white, bordered controls matching Activity action; removed the inset boxes and decorative icons.
- Kept searchable option menus and existing filter behavior.
- Validation not run in this step.

### Searchable report filters

- Enabled the reference searchable dropdown on every report-page select, including report type, date range, scope, format, status and activity action, across the standard and budget-holder screens.
- Preserved current filter values, options, permissions and report-generation behavior.
- Validation not run in this step.

## 2026-11-24

### Budget Holder screen groundwork

- Audited Budget Holder routes and backend contracts against the Finance screens. Repaired the edge policy hash, shared collapsed sidebar icons and stale Store Manager browser expectations. The baseline rerun passed all active tests.
- Moved the requisition decision dialog and workflow status badge into shared components while preserving Finance markup and styles.
- Rebuilt the Budget Holder overview on the Finance layout using server budget totals and recipient alerts. Verified the page at 360, 768 and 1280 px.
- Reused the Finance review layout for the Budget Holder queue and detail. The scoped review shows request justification, budget impact and secured attachments.

### Grouped sourcing workspace

- Combined Ready to convert and Sourcing pipeline into one workspace, keeping the existing cards, styling, document registers and RFQ/RFP templates. Approved requests start in category groups, with cost centre as a fallback. Requests covering several categories remain together rather than appearing twice.
- Added controls to move requests between groups or set them aside under Ungrouped. Create RFQ/RFP opens the existing builder with the whole edited group. Backend draft membership removes requests from availability; discarding a draft releases them. Existing transactional duplicate protection remains authoritative.
- Read the four summary counts from approved requests and saved sourcing documents, including every request in combined documents. Loading failures show unavailable values. Refresh request ownership after document changes. Use the shared backend estimate in the builder's combined-value policy checks.
- Verified all 387 component tests, production build, 33 backend sourcing tests (including concurrent duplicate protection and PDF/Word templates), and RFQ/RFP browser journeys with edited groups.

### Internal Auditor workspace

- Added the Internal Auditor role (groups `Internal Auditor`, `Auditor`, `Internal Audit`; read-only roles are matched last so an account with an operational role keeps that workspace). The role has no create, review or approve capability, so the shared top bar shows no request shortcut or cart.
- Built the approved screens with the shared sidebar, top bar, `DashboardFrame`, metric cards, tables, dialogs and form controls: Audit overview, Procurement records with record details (summary, approval history and checks, financial three-way match and payment, supporting documents with preview, compliance, record audit trail), Financial records, Audit trail with field-level changes, Compliance review, Exceptions with a Flag exception dialog, Findings with a Record finding form, and Audit reports. Every page shows "Records are read-only"; the only writes are the auditor's own compliance results, exceptions, findings and reports.
- An open record is kept in the address (`?record=requisition-1048&tab=approvals`) so Back, refresh and shared links return to it. Sidebar and page-finder clicks now announce `greenhill:shell-navigate` so the workspace returns to the list even when the destination is the current page; other roles are unaffected.
- Frontend only. The backend has no auditor role or `/api/audit/` routes yet, and `audit-logs/` admits only Procurement. Screens therefore say audit access is not available yet instead of showing sample data. The proposed contract is in `docs/auditor-api-contract.md`, with rows added to `docs/backend-requests.md` and `docs/access-matrix.md`.
- Validation: type-check, lint (no warnings in the new files), strict import boundaries and the production build passed; all unit and component tests passed, including the new `tests/internalAuditor.test.ts`. The new `e2e/auditor.spec.ts` (11 browser tests with illustrative fixtures that follow the contract) passed in Edge, and the rendered desktop, phone and dark-theme screens were inspected.

### Compact supplier onboarding forms

- Compacted the approved supplier onboarding flow so the full company-details card fits within a typical 1920×900 laptop viewport without page scrolling. Reduced only the public onboarding header, card, progress, section and action spacing; the email-code workflow and submitted data are unchanged.
- Reorganised the desktop details form into three concise Company information, Primary contact and Address columns with a full-width two-column Account security row. Narrow screens retain a readable single-column form with no horizontal overflow.
- Renamed the onboarding profile grid to prevent a global supplier-profile style from overriding its column layout. Frontend only; focused onboarding tests and the production Vite build passed, and rendered desktop/mobile screenshots were inspected.

### Store Manager requester tools and shared layout polish

- Added a collapsible My requests group to the Store Manager sidebar with Create request, My requests, Item Categorization and My drafts. These destinations reuse the existing requester pages and owner-scoped requisition services; no duplicate screens or backend changes were introduced.
- Preserved edit, review, submit and request-tracking behaviour for Store Manager-owned requisitions. The unsupported draft-delete action is hidden for this role so the interface does not offer an operation the unchanged backend rejects.
- Corrected the Store Manager content frame so it uses the requester dashboard's centred 1500px content limit with shared 24px desktop and 16px narrow-screen gutters. Reduced shared sidebar label sizing, tightened row spacing and allowed long labels to wrap without affecting the collapsed icon rail.
- Redesigned the approved public supplier onboarding screens with GreenHill branding, a compact two-step progress indicator, grouped border-only fields and a clearer pending-review confirmation. Existing email-code verification, resend timing, validation and submission endpoints remain unchanged.
- Frontend only. Focused supplier, draft, requisition-form, sidebar, navigation and import-boundary checks passed. The exact staged snapshot passed production type-check and build; the shared working tree's full type-check remains blocked by unrelated in-progress Internal Auditor files with missing type definitions.

### Supplier onboarding with an emailed one-time code

- Procurement Officer → Supplier Registration → Invite Supplier now generates a shareable registration link (`/?supplierOnboarding&email=…`, plus `&name=…` when given) with Copy link and Open in email app actions, instead of the "invitations are not available yet" message. Editing the email or name hides the old link until a new one is generated. Removed the unused Category field and the Recent Invitations panel, which had no backend data behind it.
- The public supplier onboarding page is now two steps. Step 1 requests a code from `POST /api/suppliers/register/request-code/` (email filled in from the link). Step 2 takes the 6-digit code and company details and submits them to `POST /api/suppliers/register/verify/`, showing the code's 10-minute expiry, a 45-second resend wait, field errors next to their fields and a Change email action. The submitted screen explains the pending review and links to sign-in. The page no longer posts to the unverified `/api/suppliers/register/` endpoint.
- Added a "Supplier? Register your company" link to the login page. Moved the link builder into `src/lib/supplierOnboardingLink.ts`.
- Frontend only: no backend routes, models or records changed. Emails are only delivered once the backend has real SMTP settings; the local `.env` uses Django's console email backend. The old `/api/suppliers/register/` endpoint still accepts sign-ups without a code and should be restricted by the backend team.
- Validation: type-check passed; all 381 component tests across 89 files passed (run on a Linux copy of the project); the strict import-boundary check passed; no new lint warnings in the changed files.

### Store Manager workspace alignment

- Matched every Store Manager content page to the requester dashboard's shared 24px desktop and 16px mobile page gutters, while keeping the sidebar, top navigation, reports and all other roles unchanged.
- Rebuilt the Store Manager overview around the approved reference hierarchy: four live KPI cards, delivery status, recent receipt activity, inventory health, recent purchase orders and an actions-needed panel. All figures reuse the existing purchase-order, receipt, stock and Sage endpoints; no placeholder totals were introduced.
- Aligned Inventory & Stock and Goods Received Notes with the shared design system using compact table toolbars, semantic status badges, consistent actions and clearer detail panels. Purchase Orders keeps its existing consolidated receiving workflow, while Goods Return Notes now has a polished, honest empty state until a return workflow exists.
- Kept Reports & Analytics, the sidebar, the top navigation and every non-Store Manager screen unchanged. Frontend only; no backend routes, models or records changed.

### Store Manager purchase orders and receiving

- Removed Notifications from the Store Manager sidebar only. Reports & Analytics and the existing report screen remain unchanged; the Store Manager dashboard redesign remains an approval-only image concept.
- Consolidated the duplicated Delivery Tracking, Receive Goods and Purchase Orders destinations into one Store Manager Purchase Orders page. The sidebar now groups Purchase Orders, Goods Received Notes and Goods Return Notes under Orders & receiving; dashboard receiving shortcuts open Purchase Orders.
- Rebuilt the purchase-order list with table-level search and status filtering, shared semantic status badges and outline row actions. Order details now separate supplier/order information from item-level delivery progress and related goods receipts. Receive goods opens the existing receipt-draft form from the order heading, with the same API validation and save behavior plus a clear Cancel action.
- Used the approved design tokens and shared components for purple actions, status colours, panels, controls and spacing. Goods Received Notes, Goods Return Notes, Reports, Notifications, Inventory and the Store Manager dashboard were not redesigned; approval-only concept images were generated for those screens.
- Frontend only: no backend routes, database models or records changed. Validation: focused navigation/profile/sidebar/address checks passed (34 checks), the new purchase-order interaction check passed, production type-check passed and three browser journeys passed for list, delivery details and the unsaved receiving dialog. Browser data was simulated and all Stores writes were blocked.

### CI import-boundary failure

- Reproduced the five strict import-boundary errors reported by GitHub for commit `969a5e4`. The public design-system exports and `DashboardFrame` referenced higher-layer component implementations, stopping CI before its tests and builds.
- Moved the shared page heading/action context, dashboard primitives, data/list tables, pagination and their styling into the design system. Kept compatibility re-exports at the former component paths, preserving one implementation and existing consumers without changing presentation or behavior. Updated public exports and internal imports; the strict boundary check now passes without exemptions or workflow changes.
- Documented shared-component ownership and the required boundary check. Frontend only; no backend changes and no dependency changes.
- Validation: strict import-boundary check passed, all 258 logic tests and all 376 component tests (88 files, two local workers) passed, and production/type-check and Storybook builds passed. Formatting and `git diff --check` passed. Existing lint/UI-metrics warnings remain; the UI-metrics enforcement date is still November 25 and no thresholds were relaxed. Backend repository remains clean.

### Reports heading icon

- Removed the chart icon beside “Reports & analytics” while leaving the report page behavior and layout intact.

### System configuration scope strip

- Removed the procurement scope, financial-year selector and procurement-rules status strip from the system configuration workspace.

### Reports heading and filter controls

- Removed the shared system-admin Reports heading so the page begins with its report content.
- Styled Report type and Scope as inset dropdowns inside the same tinted control as Date range.

### Change control and Reports headers

- Hid the procurement scope and financial-year strip while Change control is selected.
- Removed the generic workspace subtitle from the system-admin Reports heading.

### Admin typography and Purchase rules stepper

- Applied the requester-aligned Montserrat type scale across the system-admin workspace.
- Moved the five Purchase rules stages into a horizontal, keyboard-accessible stepper at the top of the rules content. Kept the current child rule tabs, counts, searches, status filter, rule table, route simulator and template actions.
- Validation not run in this step.

### Admin workspace greeting and panel order

- Matched the requester dashboard's MY WORKSPACE eyebrow, time-aware greeting, Montserrat type scale and title styling for the admin dashboard. Used the signed-in user's first name.
- Placed Account overview after User directory and System configuration after Account overview in the admin panel order. Other dashboard roles keep their existing order.
- Validation not run in this step.

### Admin dashboard filters

- Removed the activity filter panel and its date, workspace, module and status query controls from the admin dashboard. Kept its default 30-day activity view and visible live-data status/retry notice.
- Kept shared dashboard components imported through the public design-system entry point.
- Validation not run in this step.

## 2026-11-23

### Approved requester details and shared confirmation

- Applied the approved approver-style summary and item table to requester details in both app shells. Kept requested-by, requisition date, required-by date, estimated cost, priority, live configured approval progress, justification and documents. Removed requester notes/activity, message inputs, budget panels and approval controls. Preserved returned/rejected reasons, permitted edit/resubmit actions, missing-data states and read-only procurement-method details when present.
- Extracted shared requisition summary/item cards used by the approver and requester views. Added compact document rows using the existing authenticated preview modal and download handler. Dedicated approver screens retain their budget panels, notes and decision controls.
- Extracted the existing normal submission screen into `RequisitionSubmissionConfirmation` for both new/catalogue and draft flows. Kept one presentation, fixed View requisition to open the submitted record and made the success return open the request list. Preserved Cancel's draft return and role-appropriate destinations where a Requests page is unavailable.
- Audited shared create, catalogue, request-list and draft entry points across roles. Finance's instance of `RequestsPage` now also uses the integrated table panel while retaining its data scope and financial columns. Removed the department dropdown from every shared Requests table as requested; retained search, status filtering and the department column. Removed obsolete Finance list filter styling; dedicated sourcing/RFQ drafts and approval workflows remain separate.
- Moved the permitted Edit request button for draft details to the page heading at the top right, with no duplicate lower action. Fixed the Department Head details back link to return to My requests, including when opened directly.
- Saved the approved preview and updated the team guide. Frontend only: no backend or database changes.
- Validation: production type-check/build passed. All 39 focused component/interaction checks passed serially after parallel form tests exceeded the default timeout; 12 detail/filter checks also passed after the final changes. Seventeen distinct browser scenarios passed, including the eight permitted role entry points, requester/Department Head desktop/mobile/light/dark details, document preview/download, draft editing at the heading, shared table controls and submission confirmation. Initial Department Head back-link failures passed after the navigation fix; one startup check passed with a longer wait. Inspected screenshots. Focused lint reported no errors and existing effect/Fast Refresh warnings; `git diff --check` passed. Browser data and submissions were simulated, with no database writes. Backend repository remains clean.

### Approved My Requests and My Drafts table design

- Removed the whole analytics row from My Requests. Retained live Total requests, In progress, Delivered and Returned / rejected metrics using the shared purple, apple-green, gold and red cards. Moved search, department and status filters into the requests table panel and removed the old category/filter card and repeated explanatory copy.
- Simplified My Drafts to a single saved-drafts panel with table-level search and Normal / Emergency urgency filtering. Removed the KPI cards, calendar, date/status filter panel, duplicate parent headings and unused draft-only components/styles. Preserved refresh, edit, confirmed delete and existing APIs; failed deletion leaves drafts editable.
- Added reusable `ListTable` and `TableToolbar` through the public design-system entry point, composing existing table, pagination and controls. Both pages use five-row pagination, reset on filter changes, clamp after deletions and scroll tables within the panel on narrow screens. Finance review and emergency-list presentations retain their existing structure.
- Saved the approved image and documented the table pattern for the team. Shared navbar/sidebar, backend and database remain unchanged.
- Validation: production type-check/build passed; 22 focused component/interaction checks passed. Six browser scenarios passed across requester and Department Head desktop/mobile/dark layouts and draft review/edit/validation/submission/confirmation journeys (the Department Head return-to-drafts check passed after its fix). Inspected desktop, mobile, dark, review and confirmation screenshots. Browser submissions used simulated responses with no database writes. Focused lint reported no errors and one existing checkout-effect warning; `git diff --check` passed. Backend repository remains clean.

### Draft submission through Review & Submit

- Changed My Drafts Submit to open the saved requisition at its existing Review & Submit step, with no immediate API write. Users can review all saved details and attachments, edit any section, complete missing fields and then submit using the existing form workflow.
- Retained full validation, save-before-submit, uploads, API errors, retry protection and the Department Head owner-scoped service. Display confirmation only after a successful submission, notify record listeners and return Back to drafts to the correct list. Standard Edit and new-request flows still start at Basic information.
- Frontend-only: no backend files, API endpoints or database records were changed. Drafts without a persisted required date still need that date entered before final submission.

### Approved catalogue cleanup, shared page gutters and date-based urgency

- Simplified Item Categorization to its catalogue browser. Removed the three analytics cards, campus/department/date filters and inline requisition/draft panels, together with their unused state, API queries and styles. Preserved search, category/type/sort controls, progressive loading, permission-gated administration actions, Other, cart quantities and checkout. The page count now reflects the current basket.
- Added the shared `workspace-main` spacing contract across both app shells: 24px desktop gutters, 16px on small screens and a 1500px content limit. Removed duplicate outer padding from common dashboard frames. Widened requisition forms to match dashboard content instead of the earlier 960px limit; panel padding and navigation remain intact.
- Replaced manual priority and emergency controls with the shared required-date field in both form variants. Frontend validation rejects past dates and derives emergency urgency for today through three Kampala calendar days ahead; later dates are normal. Retained emergency explanation, draft/API error handling, attachments, delegation and existing routes.
- Frontend-only as requested: backend edits were removed and no application database migration was applied. The current backend does not persist the selected date or independently enforce the date rule; a reopened draft may need its date entered again. The existing emergency flag is submitted through the unchanged API.
- Saved the approved preview and updated the team guide.
- Validation: production type-check/build and final bundle passed, along with 13 component/interaction checks and 31 form/API/cart logic checks. Browser scenarios passed for all 11 role gutters plus requester/Department Head catalogue/form alignment and urgency boundaries (13 scenarios; two startup checks passed with a longer wait). Inspected desktop and mobile screenshots and rechecked the final compact catalogue styling. Backend repository is clean.

### Approved shared sidebar collapse and create shortcut

- Applied the approved navigation preview across the shared sidebar: an edge-chevron toggle, a 248px labelled menu and 72px icon rail, fixed icon slots, unobscured labels/tooltips and a compact help control. Retained category accordions, account/appearance controls, permissions and every existing destination. Removed conflicting older collapse rules.
- Kept the desktop preference across pages and reloads. Small-screen navigation opens as a labelled drawer and closes via the edge toggle, backdrop or Escape without changing that preference. The menu scrolls independently from the footer; reduced motion is supported.
- Moved standalone New request actions into one permission-aware navbar shortcut using the existing `LuFilePlus2` icon and shared hover/focus tooltip. Reused existing create callbacks, including the Department Head route. Preserved supplier quotation actions and contextual request workflows.
- Saved the approved preview and documented that it authorizes navigation changes only. Page content, metrics, filters, form composition and page padding were preserved; page edits only remove duplicate standalone New request controls.
- Validation: production build and final CSS bundle passed; 32 component/interaction checks and 26 navigation/dashboard checks passed. Browser checks passed across all 11 roles, plus requester/Department Head create routes and the dark mobile drawer (14 scenarios; two desktop reload checks passed on rerun with a longer timeout). Inspected requester, Department Head and mobile screenshots. Browser data was mocked without backend writes.

### Tailwind editor diagnostics

- Registered Tailwind CSS directives through project CSS custom data, addressing the 611 `@apply` warnings and one `@custom-variant` warning in the supplied diagnostics while keeping CSS validation enabled.
- Added the official Tailwind CSS IntelliSense recommendation, versioned the shared editor configuration, and documented opening either the frontend repo or the parent workspace. Configured the current parent workspace locally as well.
- Validation: both workspace paths resolve, all 612 supplied warnings and all Tailwind directives used in source CSS are covered, and the production build passed. An editor reload may be required; the live diagnostics panel was not inspected.

### Enforced transparent editable inputs

- Made editable requisition inputs, selects and textareas explicitly transparent, taking precedence over legacy role fills. Kept grey fill for read-only and disabled controls, as clarified, with focus/error borders and autofill treatment intact.
- Updated the team guide to keep the editable versus inactive distinction consistent across roles and steps.
- Validation: production build, formatting and whitespace checks passed. Form behaviour and the shared navigation are unchanged.

### Requisition width and neutral inputs

- Narrowed the shared requisition page and non-catalogue dialog to a 960px maximum. Reused dashboard spacing tokens: 24px outer padding, 20px card padding and 16px mobile padding, consistently across roles and steps.
- Removed coloured editable-field and selected request-type fills, retained visible focus/validation borders, and masked browser autofill tint. Only read-only or disabled fields receive neutral grey fill, with light/dark tokens.
- Updated the team guide and reused the mobile padding token in the migrated dashboard styles without changing their spacing.
- Marked shared form controls so legacy dark-field and document-upload fills no longer override their appearance. Production build, eighteen form/dropdown interaction checks and whitespace checks passed; live visual comparison remains pending.

### Create requisition form reference

- Applied the supplied inner-content reference across the shared create/edit form and the non-catalogue dialog. All five steps now use the same compact progress navigation, content-sized card, typography, two-column fields, request-type radios and action footer. The sidebar and top bar are unchanged.
- Basic information now groups School/Department and Category/Priority in pairs, with a restrained emergency control and conditional explanation. Removed full-height stretching, duplicate section numbers and redundant confirmation text; shortened labels and kept the current Montserrat font and purple actions.
- Added reusable step navigation and shared section/field styling, adopted the existing button primitives, and preserved draft saving, returned-request editing, owner-scoped APIs, catalogue/cart selection, emergency validation, technical delegation and Finance routing. Review includes optional dates and supports edits without discarding data.
- Fixed non-catalogue attachments being skipped outside the Department Head flow, retained uploaded filenames in review, and exposed mapped backend field errors in the standard form's action area.
- Saved the reference image and documented the form contract for the team.
- Validation: production build, 13 form interaction checks and 31 requisition/API/cart validation checks passed. Removed obsolete form-stretching rules. Live browser comparison against the supplied image remains pending.

### Shared top navigation across dashboards

- Rolled the requester top-bar presentation out to all roles and pages through `AppShell` and `DepartmentHeadFrame`: shared search sizing, spacing, utility controls, notification/profile placement, colours and mobile wrapping.
- Removed the operational-role reversed control order and hidden profile. The profile uses the current session identity and preserves settings permissions; cart, messages, notifications, emergency alerts and page actions keep their existing handlers.
- Kept live request search on the requester Dashboard and enabled the allowed-page finder elsewhere, including Department Head routes. Preserved the separate main-content migration scope and updated the team guide and project instructions.
- Validation: production build, 31 interaction checks and 22 integration/navigation checks passed, including shared-shell coverage for every permitted page of all eleven roles. Formatting and whitespace checks passed. Live visual comparison remains pending.

### Merge resolution

- Reconciled six frontend conflicts when merging the updated `origin/dev`. Preserved the shared reference sidebar, requester page search and single-source purchase workflow while adopting incoming role restrictions, emergency notifications, owner-scoped requisition APIs and nullable budget summaries.
- Applied personal-settings permissions to the shared account menu so Supplier and Store Manager accounts retain the incoming restrictions and internal accounts honour their actual page grants; added interaction checks for those cases.
- Validation: production build and eleven focused interaction checks passed. The full Node test run exposed an obsolete Department Head avatar assertion; updated it to verify signed-in identity in the shared account menu. All ten affected dashboard/sidebar integration checks passed on rerun. No conflict markers or unmerged paths remain.

### Requester dashboard and shared navigation

- Rolled the grouped reference sidebar out to every role and page. Consolidated workspace and operations rendering into one implementation and converted the older Department Head purchase-request sidebar into an adapter.
- Preserved access-filtered destinations, dashboard/overview links, approval badges, Department Head routes, role previews, account identity, appearance, help and sign-out. Kept the top-bar/main-content rollout separate from sidebar adoption.
- Kept the account panel usable beyond the collapsed icon rail and retained approval-count badges. Verified all-role destination coverage, sidebar routing/group behavior, account actions and requester search with 33 navigation/dashboard checks and eight interaction checks. Production build passed; live browser visual review remains pending.
- Grouped the admin reference sidebar into Organisation & users, Procurement, System, Reports & support, and My requests. One category opens at a time, active pages open their category automatically, and Dashboard stays directly accessible.
- Verified the grouped sidebar with three interaction checks and a successful production build.
- Admin navigation pilot: reused the requester sidebar and top-bar presentation through a shared reference-navigation stylesheet. Admin Dashboard sections stay visible, with working page search and an account/appearance menu.
- Aligned admin main content surfaces, headings, primary action and content edges with the shell; moved New request into the page header. Other admin pages retain their existing navigation presentation pending review.
- Navigation pilot verification: production build, nine dashboard checks and six requester/navigation interaction checks passed. The interaction checks were rerun serially after parallel execution exceeded the default timeout. Live visual review remains pending.
- Established the shared design-system entry point, tokenized dashboard contract, DashboardFrame and team usage guide. Admin is the first migration pilot; other role pages remain pending review.
- Admin pilot: one shared page heading, reference-colored metrics, responsive content-sized panels, shorter configuration wording and shared View all links. Removed the decorative calendar and redundant identity explanation.
- Corrected the duplicate pending metric: draft configurations now use the existing draft count, while pending review uses its own count.
- Added project instructions to commit critical work under the user's configured identity and never push.
- Validation for the design-system pilot: production build passed, nine dashboard checks passed, and fifteen requester/button interaction and accessibility checks passed. Live browser visual comparison remains pending.
- Softened the Action needed request hover to a pale, theme-aware tint with a neutral border, overriding the legacy gray hover background.
- Added database-backed DEMO requisitions through the backend seed command for the three existing department-assigned accounts, covering pending, approved, returned, rejected, and draft statuses. No hardcoded frontend data was introduced.
- Reduced desktop main padding to 24px and aligned the top-bar search with the content edge. Corrected small-screen rule priority so its 16px horizontal padding takes effect.
- Matched the requester reference proportions, Arial typography, pale page background, original bright status-card colors, and the purple line trend chart.
- Moved live dashboard search into the top bar; kept one main New request button and a compact four-row request preview.
- Replaced requester sidebar accordions with always-visible Dashboard, My requests, My drafts, and Help & guidance destinations; added a compact account menu for settings, appearance, and sign-out.
- Applied requester styles after legacy styles so old role typography and sidebar treatments no longer override the reference.
- Corrected category summaries to count distinct requests in each category, rather than item quantities. Verified top-bar search, request details, returned-request actions, and create navigation with interaction tests.
- Validation: production build and nine dashboard checks passed; two requester interaction tests passed. Live browser visual comparison remains unavailable in this session.

- Reworked the general requester dashboard around creating a requisition, tracking submitted requests, and following up on drafts or returned requests.
- Added live request search, status filtering, and date-range filtering while keeping the existing requisition API as the data source.
- Kept request activity, most requested items, and category summaries below the primary request workflow.
- Added reusable dashboard action buttons and semantic metric cards, and standardized requester panel styling.
- Applied a shared spacing, icon, active-state, and footer rhythm to the workspace and operations sidebars.
- Added the generated requester dashboard concept to `docs/references/requester-dashboard-concept.svg` as the design reference.
- Refined the requester page against the reference: removed the duplicate create control, date and status filters, and summary clutter; kept live search, request details, and the last-six-month insight period.
- Simplified the general-user sidebar links and tightened its utility area to match the reference layout.
- Updated the shared navigation shell test to require a notification control for roles whose access profile includes the Notifications page. This keeps the test aligned with the shared header while preserving role navigation and notification behavior.
- Validation: `npm run test` passed all 295 tests.
- Updated two Playwright checks to match existing shared UI behavior: compact Budget Holder review views measure their outer page-frame spacing when they omit a page title, and search palette is checked on the token-colored frame behind its transparent input. Application behavior and presentation are unchanged.
- Validation: all four affected Playwright scenarios passed at 360px, 768px and 1280px, plus General User dark mode; `git diff --check` passed.
- Increased the Opportunities worth exploring card text by one pixel for its title, View all link, table headings and rows, request references and status badges. No data or navigation behavior changed.
- Sorted suppliers in the Supplier Directory by registration time, newest first, with descending ID as a fallback for records without a valid timestamp. This ordering is local to the directory and leaves other supplier views unchanged.
- Standardized only approval-state badges system-wide: approved in green, pending in orange, under review in purple, and rejected or returned in red, with compact dot pills matching the supplied reference. Updated the legacy Department Head and Budget Holder approval table badges; other status categories and controls retain their existing presentation.
- Validation: four focused badge and approval test files passed (19 tests), `npm run check:ui` passed with improved metrics, and `npm run build` passed.
- Restyled the Procurement Officer Reports page to match the supplied reference, with compact summary cards, Reports/Audit history tabs, a search and export row, and expandable filters. Kept live report data, filtering, PDF/Excel export, audit history, and request-opening behavior intact.
