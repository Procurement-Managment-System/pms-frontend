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

In local development (`DEBUG=True`), Role Preview sends the selected Department Head's database user ID in `X-PMS-Preview-User`. Frontend API calls in preview mode omit cookies and do not call `/auth/session/`; requisition and department-budget APIs resolve that identity only when `PMS_PREVIEW_IDENTITY=True` (the backend default is disabled). For an isolated deployed preview, set `VITE_ENABLE_ROLE_PREVIEW=true` and explicitly enable `PMS_PREVIEW_IDENTITY=true`. Keep preview identity disabled for normal deployments. The Department Head approvals API is `/api/requisitions/review/`; it returns actionable submissions for that head's departments, with per-request `can_review` / `can_return` flags.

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
department cards stay visible while departments expand inline. Cost centres
are scoped to the selected department and school; budget lines are scoped to
the selected cost centre's allocation and financial year.

Departments accept `campus_ids` for assignments to multiple existing schools.
Run the backend's standard `python manage.py migrate` during deployment to apply
`departments.0005_department_campuses`. It links existing school assignments
without creating school records, and retains the legacy primary campus name
for older API clients. A cost centre remains a separate departmental accounting
record even when another department uses the same name.

School, department, cost-centre and budget-line edits continue through the
existing draft/review workflow. Financial-year and budget-control configuration
remains separate.

`node scripts/check-organisation-hierarchy.mjs` checks selection, prefilled forms,
multi-school proposal payloads, inline expansion and responsive widths against a
local preview with role preview enabled. Set `DASHBOARD_DEBUG_URL` for a temporary
Chromium debug session (default port 9448) and `DASHBOARD_BASE_URL` for the site
(default port 5176). All API calls in this check are intercepted; its fixtures
are never written to an application database.


### Organisation forms and effective dates

School forms separate server-generated information (code, creator and derived status) from name, effective date, head of school, delivery address and optional phone number. Creation does not ask for a reason; edits require one. Legacy records without creator/effective-date metadata display ?Not recorded? rather than invented values. The school profile and department rows expose the saved metadata.

Internal configuration identifiers are reserved through `POST /api/configuration/codes/` with a `kind`: `school`, `department`, `costcenter`, `budgetline`, `procurement`, `category`, `item`, `route` or `period`. The shared PostgreSQL counter locks each prefix and respects existing identifiers and saved proposals. Codes are stable, read-only in forms and may have gaps when forms are cancelled. Existing custom codes and external general-ledger codes are preserved.

Deploy the backend migrations before the frontend: `departments.0006_school_metadata` and `configuration.0006_recordcodesequence`. The first renames the school table and school-related database columns while preserving records and assignments. Legacy `Campus` imports, API paths and proposal IDs remain compatible aliases for the single School model.

Approval remains required. Approved schools, departments and cost centres with a future effective date remain inactive until that business date in Africa/Kampala. API middleware checks due activations daily, and workspace reads also check them. To update the database even during idle periods, schedule `python manage.py activate_organisations` daily (or more frequently); no external scheduler is installed by this change. Activation is audited and runs once per pending record.

Validation: PostgreSQL organisation/configuration/catalogue tests, dashboard regression tests, frontend tests and production build. `node scripts/check-organisation-hierarchy.mjs` verifies form defaults, generated codes, editing, nested funding and responsive widths with all API calls intercepted; its fixtures never enter the application database.
