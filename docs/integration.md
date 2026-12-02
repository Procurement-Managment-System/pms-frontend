# Frontend and backend integration

Existing Django apps and endpoint paths are retained. A `frontend_api` URL
namespace provides compatibility aliases for the session, staff, dashboard,
campus, cost-centre, and catalogue endpoints. It reuses existing views and
serializers where possible; it does not add category, support-ticket, invitation,
or supplier-document storage.

## API mapping

| Feature                  | API                                                                                   |
| ------------------------ | ------------------------------------------------------------------------------------- |
| Session/CSRF bootstrap   | `/api/frontend/session/`                                                              |
| Staff                    | `/api/frontend/staff/`, `/api/frontend/staff/{id}/`, `/api/frontend/staff/{id}/role/` |
| Dashboard                | `/api/frontend/dashboard/`, `/api/frontend/dashboard/summary/`                        |
| Campuses/cost centres    | `/api/frontend/campuses/`, `/api/frontend/cost-centers/`                              |
| Departments/heads        | `/api/departments/`, `/api/department-head-candidates/`                               |
| Catalogue                | `/api/frontend/catalogue/`, `/api/catalogue/items/`                                   |
| Suppliers                | `/api/suppliers/`                                                                     |
| Approval matrix          | `/api/approval-rules/`                                                                |
| Department budget        | `/api/requisitions/budget/?financial_year={id}`                                       |
| Delegation/escalation    | `/api/delegations/`, `/api/escalation-rules/`                                         |
| Settings/notifications   | `/api/system-settings/`, `/api/notifications/`                                        |
| Read-only audit activity | `/api/audit-logs/`                                                                    |

These are URL aliases, not separate frontend serializers. In particular,
staff, cost-centre, and catalogue write payloads still need frontend-to-backend
field mapping before every existing form can use them end to end.

The frontend also calls `/api/frontend/categories/`, `/api/frontend/roles/`,
`/api/frontend/staff/{id}/invite/`, `/api/frontend/support-tickets/`,
`/api/frontend/supplier-invitations/`, `/api/frontend/supplier-documents/`,
`/api/frontend/supplier-onboarding/`, `/api/frontend/approval-rules/`, and
`/api/frontend/suppliers/`. The categories, roles, staff invite, support, supplier
invitation, document, and onboarding routes do not exist in this backend.
Approval rules and supplier CRUD do exist at `/api/approval-rules/` and
`/api/suppliers/`, respectively, but the `/api/frontend/` aliases do not.

Compatibility collection endpoints use the existing paginated response format.
Writes use JSON, session cookies and CSRF tokens.

### Item Categorization frontend contract

The Item Categorization page reads active catalogue records from
`GET /api/catalogue/items/`. Each item includes `id`, `name`, `description`,
`category`, `type` (`goods` or `services`) and `is_active`; `code` and `unit`
are displayed when supplied.

The demand charts and request-count sorting aggregate non-draft records returned
by `GET /api/requisitions/`. Each catalogue item counts at most once per
requisition, regardless of its quantity. Date, campus and department filters
are applied in the frontend. The frontend shows an explicit unavailable state
when demand data cannot be loaded. Adding items to
“Your request draft” is currently browser-only; request creation and persistence
are intentionally outside this frontend change.

The shared GreenHill portal owns sign-in, account management and role assignment.
Opening PMS (including from the portal workspace card) now renders the dashboard
without a second PMS session check. PMS no longer exposes role assignment or the
Users & Permissions menu. Sign out clears any PMS session and returns to
`VITE_AUTH_PORTAL_URL`; global portal logout remains the portal's responsibility.

During integration `PMS_OPEN_ACCESS=True` (backend default) permits workspace and
configuration access without a PMS account. This applies on localhost and Render.
Set it to `False` when shared authentication is connected. Role-assignment API
checks and supplier OTP verification are retained. An unavailable API leaves the
screen visible with an explicit connection message and empty records.

This backend checkout does not implement several `/api/frontend/` collection
adapters listed above. Those panels display API errors until the adapters are
restored; opening access does not create missing endpoints.

### Department Head role preview

In local development (`DEBUG=True`), Role Preview can send the selected Department Head's database user ID in `X-PMS-Preview-User`. Frontend API calls in that local identity-preview mode omit cookies and do not call `/auth/session/`; requisition and department-budget APIs resolve that identity only when `PMS_PREVIEW_IDENTITY=True` (the backend default is disabled). For a private Render demo, set the frontend build variable `VITE_ENABLE_ROLE_PREVIEW=true` to show the role selector. This production option changes only the displayed frontend role: API calls remain authenticated as the signed-in user and never send `X-PMS-Preview-User`. Keep `PMS_PREVIEW_IDENTITY` disabled in normal deployments. The Department Head approvals API is `/api/requisitions/review/`; it returns actionable submissions for that head's departments, with per-request `can_review` / `can_return` flags.

## SMTP later

When ready, configure these private backend environment settings:

```dotenv
EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
EMAIL_HOST=your-smtp-host
EMAIL_PORT=587
EMAIL_HOST_USER=your-account
EMAIL_HOST_PASSWORD=your-private-password
EMAIL_USE_TLS=True
DEFAULT_FROM_EMAIL=GreenHill <your-approved-sender>
FRONTEND_URL=https://your-frontend-domain
```

Until then retain console delivery. OTPs expire in 15 minutes, allow five attempts,
are stored as hashes and are consumed after successful onboarding. Tests
use an in-memory email backend and send no external email.

## Deployment

Serve the frontend and reverse-proxy `/backend/` to Django on the same public
origin, stripping `/backend`. Alternatively configure `VITE_API_BASE_URL` to the
backend origin, and configure credentialed CORS, trusted CSRF origins and suitable
cookie settings. Use HTTPS and Django `DEBUG=False` in deployment.

Keep Django's `MEDIA_ROOT` persistent. Supplier files are served through the
authenticated download endpoint; do not expose the private directory as public
static files.

The existing configuration seed command is optional for a **new** database. It
updates matching records, so it was not automatically run against existing
configuration. Existing groups, routes and levels populate the dropdowns.

## Validation

Frontend checks cover response shape, record utilities, navigation and date
alignment. Backend tests exercise CSRF, authorization, invitations, activation,
OTP attempts, CRUD persistence, protected deletion, documents, replies and date
ranges. Browser checks use an isolated existing Django test session to verify
shared navigation, form saves and persistence after reload.

### Organisation and funding hierarchy

The organisation workspace reads persisted schools, departments, cost centres,
allocations and budget lines from `/api/configuration/workspace/`. School and
department cards stay visible, followed by Cost centres and Budget lines tables. Cost centres
are scoped to the selected department and school; budget lines are scoped to
the selected cost centre's allocation and financial year.

Departments accept `campus_ids` for assignments to multiple existing schools.
Run the backend's standard `python manage.py migrate` during deployment to apply
`departments.0005_department_campuses`. It links existing school assignments
without creating school records, and retains the legacy primary campus name
for older API clients. A cost centre remains a separate departmental accounting
record even when another department uses the same name.

School, department, cost-centre and budget-line edits continue through the
existing direct approval workflow. Financial-year and budget-control configuration
remains separate.

`node scripts/check-organisation-hierarchy.mjs` checks selection, prefilled forms,
multi-school proposal payloads, three ordered tables, parent selection and responsive widths against a
local preview with role preview enabled. Set `DASHBOARD_DEBUG_URL` for a temporary
Chromium debug session (default port 9448) and `DASHBOARD_BASE_URL` for the site
(default port 5176). All API calls in this check are intercepted; its fixtures
are never written to an application database.

### Organisation forms and approvals

All configuration proposal forms show the actual signed-in account in a read-only Added by field for new records or Edited by for existing records, alongside approval status and generated information. This is separate from business responsibilities such as head of school. Anonymous views show Not signed in; submission requires a real active account and never attributes a change to the temporary first-active-user fallback. Opening the form reads the next code through `GET /api/configuration/codes/?kind=school` (or the appropriate kind), without reserving it. Reopening shows the same number until a submission consumes it. The button sends directly for approval; the backend validates, assigns the code and submits in one PostgreSQL transaction. Failed submissions roll back the code and proposal together. Codes use the first available number among saved records/proposals, filling released gaps without renumbering existing records. If another user submits the previewed code first, submission fails safely and the form refreshes its code while retaining the entered details. Rejected new proposals clear their code without deleting the audit history or an existing record's code.

Shared configuration tables include a separate **Added by** column from the workspace row's server-owned `added_by`. It identifies the original creator, independently of owner, head of school, last editor or approving administrator. Creation approvals retain their applied record ID and a creator-name snapshot in existing proposal metadata; no extra database table or migration is required. Older records use their stored creator or a linked approved creation proposal (unique code or immutable setting key). Missing history displays **Not recorded** instead of guessing a person or role. Editing never replaces the original creator.

Rule/configuration add forms have no Record state selector. The server derives Active/Inactive from the effective date after approval. Future-dated rules may be approved in advance and are stored inactive, with activation metadata on the existing proposal. The effective-date middleware activates due approved records before API use; `python manage.py activate_organisations` also processes due configurations. Workspace reads refresh their state as well. Activation revalidates domain rules, so overlapping sourcing bands stay inactive and show an activation-review message rather than becoming invalid active rules. Later approved edits supersede an earlier activation schedule. Existing records offer **Make this configuration inactive** in Edit; this still requires approval and prevents automatic reactivation. Unchecking it restores date-based activation after approval. Table status remains visible. School/department activation, financial-year dates and budget-line amounts retain their existing domain-specific behavior.

Creation does not ask for a reason; editing an existing record requires one. Saved school information includes head of school, delivery address, optional phone, creator and effective date. Legacy missing metadata displays ?Not recorded?. Text inputs and single-select dropdowns across all roles use a shared font-relative minimum height, line height and vertical padding so compact page styles cannot clip their text. Textareas share the readable line height.

Deploy migrations before the frontend: `departments.0006_school_metadata`, `configuration.0006_recordcodesequence`, and `configuration.0007_configuration_reviewers`. The school rename preserves identifiers and assignments. Legacy `Campus` imports, API paths and proposal IDs remain aliases for the single School model. Existing saved drafts remain historical records; new proposals go directly to Pending review.

School approvals go to active users in the existing `Chief Financial Officer` or `CFO` group. Departments go to the head assigned to each selected school. Shared departments require all distinct assigned heads to approve. Submission fails clearly if no approver is configured; no sample users or role assignments are created. Proposers cannot approve their own submissions. Reviewers receive in-app notifications and can inspect/approve/reject their assigned records from Notifications; CFO can also use Approval queue. Other administrators cannot approve these school/department submissions on their behalf.

Approved schools and departments become active on approval, with the supplied effective date retained for review and the saved profile. Pending and rejected new proposals never create a business record. Cost-centre scheduled activation retains its prior effective-date behavior. The existing `activate_organisations` command remains available for those scheduled records.

`GET /api/configuration/changes/?assigned=true&status=Pending%20review` lists only the current user's outstanding assigned reviews. `can_review` controls frontend actions; the backend independently enforces the assignment and one decision per reviewer. Existing pending proposals receive reviewer assignments in migration 0007. Configuration review history and prior business data are preserved.

Validation includes PostgreSQL approval routing, atomic rollback, code allocation, rejection and shared-school decisions; frontend tests/build; and browser checks at 1440, 960 and 375 pixels. Browser fixtures are intercepted and never enter the application database.

### Purchase rules and document templates

Procurement configuration has four tabs: **Purchase rules**, **Catalogue & categories**, **Approval matrix**, and **Supplier performance**. Under Purchase rules, the Purchase steps card groups records under Request & evidence, Approval workflow, Sourcing, Contracts, and Orders & receipts. Approval workflow contains Approval levels, Evaluation boards, Delegation, Escalation, and Emergency & exceptions. Approval matrix and Supplier performance each have one independent tab and are not repeated among the steps. The separate Workflow configuration sidebar page and redundant legacy forms have been removed; old history entries redirect to Procurement configuration. The existing route matrix, saved records and API keys are retained. The simulator stays beneath the rule tables, with no separate simulator page. Budget controls remain under Organisation and are not repeated as a procurement step. Each group uses the shared configuration table and proposal form for adding/editing rules. Requisition controls have one location under Request & evidence; catalogue/category records and catalogue items remain independently manageable. Navigation does not copy or seed rules. Existing general purchasing settings remain separate from the real sourcing amount bands.

All document-template files are managed under **System settings → Document templates**. Notification templates remain in System settings → Notifications. Word `.docx` and fillable PDF files (maximum 10 MB) are submitted with their metadata through the existing independent approval workflow. New uploads are immutable; replacing a file creates a new proposal and preserves the earlier file/history. Failed submissions remove the newly uploaded file. An actual signed-in account is required for attribution.

- `GET /api/configuration/document-templates/` lists supported merge fields.
- `POST /api/configuration/document-templates/` accepts multipart `file` and a JSON `proposal` containing `record`, `reason` and `effective`. A record's `details.document_type` is `purchase_order`, `receipt` or `contract`. Existing files can be retained using `details.file_id`.
- `GET /api/configuration/document-templates/{file_id}/download/` downloads the original file through the administrator API.
- `GET /api/configuration/document-templates/generate/` lists the latest 200 saved, unarchived purchase orders available for generation.
- `POST /api/configuration/document-templates/generate/` accepts `order` (saved order ID) and `document_type`, returning the filled Word/PDF file. Procurement/admin access is required. Commercial field values are read from the order snapshot, never supplied by the caller. Receipts require a recorded delivery and use its saved details. Contract generation fills a document from the saved order; it does not create an executed contract or replace signing/review.

Word templates use `{{reference}}`, `{{supplier_name}}`, `{{supplier_email}}`, `{{supplier_address}}`, `{{request_title}}`, `{{department}}`, `{{issued_date}}`, `{{total}}`, `{{currency}}`, `{{delivery_address}}`, `{{expected_delivery_date}}`, `{{terms}}` and `{{items}}`. The items field contains all saved item quantities, unit prices and totals as separate lines. Placeholders may span Word formatting runs; document formatting and namespace declarations are retained. PDF text form fields use the same names without braces; generated PDFs are flattened. Plain PDFs, encrypted PDFs, unsupported fields and Word macro/ActiveX files are rejected. Receipt-only fields are `delivered_date`, `received_by`, `receipt_notes` and `verification`.

Only approved, active templates whose effective date has arrived are used. An exact school scope (the request department's recorded primary school) takes precedence over All schools; the latest approved update wins within a scope. Purchase-order email dispatch uses the same renderer and approved template. If no template applies, the existing saved-value HTML order remains the fallback.

Deploy backend requirements (including `pypdf`) and run `python manage.py migrate` for `configuration.0008_documenttemplatefile`. Template metadata lives in PostgreSQL; uploaded files use `PRIVATE_MEDIA_ROOT` alongside existing private evidence storage. Production storage must persist that directory. No sample templates or business records are installed. The existing browser check also covers purchase-step navigation, the template form and responsive widths; backend tests remain in `configuration/tests.py`.

### Catalogue imports and Finance publication

Procurement configuration / Catalogue & categories manages the approved category/item hierarchy and submission history. Manual item entry previews its next code without reserving it. Opening/cancelling does not consume a number. Existing categories continue to use the shared configuration editor; their changes now route to Finance. Finance and CFO approval queues reuse the same catalogue review panel; category changes appear in the existing configuration approvals panel.

Upload UTF-8 CSV, Excel `.xlsx` (first sheet), Word `.docx` tables or PDF tables containing selectable text. Files must have **Category** and **Item** (or Item name) headings. Optional headings are **Type** (`goods`/`services`, default goods), **Description**, and **Code**. Use one item per row; an empty Item cell adds only a category. Categories cannot mix goods and services. Plain prose, scanned PDFs/images, legacy `.xls`/`.doc` and unsupported file types are rejected with a correction message. Maximums: 10 MB uploaded, 40 MB unpacked, 2,000 rows and 100 PDF pages. The downloadable CSV contains headings only, with no sample business data.

- `GET /api/catalogue/submissions/` returns paginated submission history for administrators/Finance, or the requesting user's own submissions.
- `POST /api/catalogue/submissions/` accepts JSON `rows` or multipart `file`, with optional JSON `rows` for corrected extracted data. Set `action=preview` to extract/validate without saving or reserving codes. Normal submission saves an immutable proposal and sends in-app notifications to active Finance reviewers. A real active administrator and an independent Finance reviewer are required.
- `POST /api/catalogue/submissions/{id}/review/` accepts `decision` (`approve`/`reject`) and `note` (required for rejection). Only an active Finance account, including the existing CFO Finance role, other than the submitter may review. Approval publishes all categories/items together in one PostgreSQL transaction. Rejection publishes nothing and releases proposed item numbers. Repeated reviews are rejected. Actual submitter/reviewer accounts and the original private source file are retained.
- `GET /api/catalogue/submissions/{id}/source/` downloads the original document for its submitter, administrators or Finance; files are never exposed through public media URLs.

Bulk uploads add new entries and reject duplicates rather than overwrite existing items. Edit item creates a separate Finance proposal (`item_id`); the approved version remains published until the edit is approved. Finance sees the saved values alongside proposed values. Stale edits are rejected if the saved item changed after submission. Retiring an item is also reviewed. Saved category names are kept for compatibility; new approved items additionally reference their parent category by foreign key.

All Item Categorization pages and request lookups read the same approved active catalogue, grouped by category. Backend item validation and request submission both reject inactive, unapproved or inactive-category items, including drafts saved before a catalogue change. Legacy direct item/category mutation endpoints reject attempts to bypass approval, and Django catalogue administration is read only. Historical approved entries remain intact, including unmatched legacy category strings. No sample catalogue, categories, users or Finance accounts are installed.

Install backend requirements (`openpyxl` and existing `pypdf`) and run `python manage.py migrate` for `catalogue.0003_catalogueitem_category_record_cataloguesubmission`. The migration links existing matching categories without inventing records. Source documents use persistent `PRIVATE_MEDIA_ROOT`. Backend tests are in the existing `catalogue/tests.py`; the existing browser check covers upload preview, Finance publication, shared catalogue access for all eight roles and responsive widths with intercepted API fixtures only.

### Supplier performance overview

The System Administrator supplier performance screen has the heading, then a shared table toolbar with supplier search, delivery-status, supplier and dispatch-date filters, followed by a supplier-by-supplier table of dispatched orders, on-time, late, overdue, awaiting delivery, no agreed date, disputed orders and on-time rate, with a total row. Refresh remains available. The generic Records table and Configuration guidance rail are omitted from this screen. The table uses the shared design-system `DataTable` and theme tokens. No ratings or sample results are invented.

`GET /api/suppliers/performance/?from=YYYY-MM-DD&to=YYYY-MM-DD&supplier={id}&school={name}` returns metrics for dispatched orders in the inclusive date range. Defaults are the past year through today; the maximum range is two years. Calendar boundaries use Africa/Kampala. School scope includes multi-school departments without duplicating orders. Generated/failed-dispatch orders are excluded. Timing is measured at the end date; later deliveries are not counted as already received. Missing agreed dates remain a separate bucket. On-time percentage uses only delivered orders with an agreed date and returns null without a denominator. Verification/dispute values reflect the current recorded verification, rather than an invented historical status or supplier score.

The overview requires an active procurement or administrator account. It does not create or update follow-up actions. No sample business data is installed. Performance calculations are covered in `suppliers/tests.py`. The existing intercepted browser check verifies the responsive overview layout.

### Shared workspace frames and Contract Officer

The original `non-approver-shell` name is retained for CSS compatibility, but the frame is now reserved for **System Administrator, General User and Supplier**. `usesNonApproverLayout` is the single role classification used by the app and header. Other roles use `operations-shell`; the existing Department Head shell uses the same operational stylesheet. `RoleDashboardLayout` supplies the shared dashboard header and metric cards. Existing Procurement, Finance, CFO, Budget Holder and Department Head page content, APIs, metrics and workflows are retained; presentation is changed through one `styles/operations.css` layer. Operational pages use GreenHill branding and colours within the supplied reference structure, with light/dark themes, collapsible navigation, global page search, responsive cards and contained table scrolling.

Choose **Contract Officer** in the preview selector. Its pages are Overview, Contract Register, Reviews & approvals, Lifecycle & obligations, Documents, Service delivery sign-off, and Alerts & history. The new workspace does not replace or mutate the existing Procurement Contracts preview. All new contract data comes from `/api/contracts/`; no sample contracts or suppliers are installed. Four overview metrics, three chart panels and the recent-register/work-queue row use real records. Expiry and renewal views use Uganda calendar dates and each contract's notice period. Pending change/evidence counts come from the database. Empty databases render empty states.

The `contracts` Django app stores contracts, attached documents, milestones, proposed changes, service evidence and append-only event history in PostgreSQL. Run `python manage.py migrate` for the `contracts` migrations (applied locally). Store `PRIVATE_MEDIA_ROOT` on persistent private storage; files are downloaded through protected contract-scoped endpoints rather than direct public media links. Existing configuration templates and supplier records remain separate and unchanged.

Register a contract, upload its agreement, then send it for approval. Return, rejection, approval, editing, milestone completion and change review require reasons; duplicate/invalid transitions are rejected. Approved terms cannot be edited directly: variations, renewals, extensions and termination are proposals applied only after approval, with before/after history. Service evidence is uploaded and reviewed independently. Service sign-off is recorded in this workspace; existing Finance payment workflows are preserved. Decision updates create in-app notifications for active contract managers, CFOs and administrators. Renewal/expiry alerts are calculated from saved dates when the workspace is viewed; scheduled email/SMS delivery is not introduced here.

While authentication is deferred, contract APIs respect `PMS_OPEN_ACCESS`. With that setting disabled, an active contract-management/CFO or administrator account is required and authors cannot approve their own submissions. Creators/reviewers are stored from the authenticated account; anonymous development records say ?Not recorded?, rather than inventing an actor. Contract files are limited to supported document/image formats and 10 MB.

`contracts/tests.py` covers server references/status, lifecycle transitions, actual actors, approval separation, proposals, scoped resources/downloads and evidence decisions. `scripts/check-contract-workspace.mjs` intercepts all backend requests and checks registration, document upload, submit/approve, milestones, renewal proposals, history, light/dark and seven viewport widths. It also checks the original three roles retain their frame and the other existing roles use the operational frame without horizontal page overflow. Browser fixtures never write to the application database.

Operational frame refinement: operational roles now share `OperationalSidebar` rather than inheriting the original sidebar presentation. Settings and the account/theme/preview menu live at the bottom; the header contains search and notification/settings utilities. `OperationalPageActionContext` places an existing request action beside dashboard headings. Department Head navigation adapts its existing destinations to the same sidebar. System Admin, General User and Supplier retain the original Sidebar/Header presentation. Contract overview retains live data and uses the reference's four-summary / three-chart / table-and-work-queue layout with segmented approval coverage.

Temporary contract design preview: the Contract Officer workspace opens with clearly labelled sample data from `src/data/contractPreviewData.ts`. The mode is recorded in the `contractPreview` URL parameter (`off` selects the existing live API). Preview mode suppresses contract/lookup requests and blocks saves and file downloads; it never seeds PostgreSQL. Use the on-screen switch to inspect the connected backend. Remove the sample module and preview branch after design approval.

Contract Officer consolidation: the sidebar now exposes Overview and Contracts. Existing contract destinations remain valid as compatibility shortcuts to views inside the same Contracts workspace. The workspace defaults to portfolio cards, with review/sign-off counters, a deadline rail, quick actions and an optional table view. Contract information, milestones, documents, changes, service sign-off and history open in a native modal side drawer; the current portfolio view and filters stay mounted underneath. Existing backend operations and the separate sample/live modes are retained.

Document-first contract registration: the existing contract editor now begins with an agreement upload, followed by reviewable field suggestions. `POST /api/contracts/extract/` reads text-based PDFs (up to 100 pages), Word `.docx` and UTF-8 `.txt` files up to 10 MB, without saving a contract or document. The parser recognises common labelled fields and matches only existing, unique supplier/department records; missing or ambiguous details are left for review. Image-only PDFs require OCR and can be attached with manual entry instead. Contract creation also accepts multipart data with an optional `file`, saving the reviewed register fields and original agreement together in private contract storage. Existing JSON/manual registration, approvals and protected downloads remain supported.
