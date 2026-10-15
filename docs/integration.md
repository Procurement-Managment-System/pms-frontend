# Frontend and backend integration

Existing Django apps and endpoints are retained. The additive `frontend_bridge`
app adapts field names and supplies catalogue, support, invitation and document
storage. Related metadata extends existing User, Supplier and ApprovalRule records.

## API mapping

| Feature | API |
| --- | --- |
| Session/CSRF bootstrap | `/api/frontend/session/` |
| Staff/invitations/roles | `/api/frontend/staff/`, `staff/{id}/invite/`, `staff/{id}/role/`, `/api/frontend/roles/` |
| Dashboard/date range | `/api/frontend/dashboard/?from=YYYY-MM-DD&to=YYYY-MM-DD&workspaceId=campus` |
| Campuses/cost centres | `/api/frontend/campuses/`, `/api/frontend/cost-centers/` |
| Departments/heads | `/api/departments/`, `/api/department-head-candidates/` |
| Catalogue/categories | `/api/frontend/catalogue/`, `/api/frontend/categories/` |
| Suppliers/invitations | `/api/frontend/suppliers/`, `/api/frontend/supplier-invitations/` |
| Supplier onboarding | `/api/frontend/supplier-onboarding/` |
| Supplier documents | `/api/frontend/supplier-documents/`, `{id}/download/` |
| Approval matrix | `/api/frontend/approval-rules/` |
| Delegation/escalation | `/api/delegations/`, `/api/escalation-rules/` |
| Settings/notifications | `/api/system-settings/`, `/api/notifications/` |
| Support/replies | `/api/frontend/support-tickets/`, `{id}/reply/` |
| Read-only audit activity | `/api/audit-logs/` |

Collection adapters support plain lists and paginated responses. Writes use JSON
or multipart uploads, session cookies and CSRF tokens. Deletion supports 204;
categories still in use cannot be deleted. Failed forms remain open with errors.

The separate GreenHill authentication connection is deferred. No frontend password
login is shown. Protected pages still require an authenticated backend session;
retained backend login/logout/activation endpoints are not exposed by this UI.
Staff invitations provide the existing GreenHill portal URL as access instructions.
Supplier onboarding is available at `/?supplierOnboarding` and uses invitation OTPs.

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
