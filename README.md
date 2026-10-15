# GreenHill PMS frontend

React and TypeScript administration interface connected to the Django backend.

## Development

Start `docker compose up --build` in `pms-backend`; startup applies migrations and
serves the API on port 8000. In this directory, run `npm ci`, then `npm run dev`.
Administration APIs require an existing authenticated Django staff session.
Connecting the separate GreenHill authentication system is deferred; this frontend
does not provide a separate password login form. Opening the frontend alone does
not establish an authenticated backend session.

## Checks

- `npm run typecheck`: strict TypeScript and unused import/variable checks.
- `npm run lint`: React and TypeScript lint checks.
- `npm test`: Node's built-in runner; tests cover record utilities and dashboard response validation.
- `npm run format`: format source, tests, and project configuration.
- `npm run format:check`: verify formatting without writing files.
- `npm run build`: type-check and compile the production bundle.

Unit checks do not replace browser interaction or backend integration testing.

## Structure

- `src/pages`: administration screens and page-specific utilities.
- `src/components`: layout, dialogs, tables, and module components.
- `src/hooks`: dashboard/collection requests, confirmed persistence and toast lifecycle.
- `src/api`: authenticated HTTP client, backend adapters and response validation.
- `src/data`: dashboard sample records.
- `src/types`: shared record types.
- `src/styles.css`: shared styles and module styles.
- `tests`: utility and response validation tests.

## Data configuration

API mode is the default. Requests use `/backend`; Vite proxies them to
`http://127.0.0.1:8000`. Copy `.env.example` to `.env` only to change these defaults.
API failures show errors and never silently substitute sample data. The optional
`VITE_DATA_SOURCE=demo` switch applies only to the dashboard preview.

All administration record screens now use backend APIs. Environment changes
require restarting Vite. In production, reverse-proxy `/backend` to Django; Vite's
development proxy is not a production server.

Never put server secrets in `VITE_` variables: they are included in browser code.

## Connected features

- Dashboard statistics/diagrams use audit records, selected campus and date range.
- Staff accounts, roles, access instructions and access changes persist.
- Campuses, departments, heads, owners and cost centres persist.
- Catalogue items, categories and actual category item counts use database records.
- Supplier OTP invitations, onboarding, company details and qualification documents
  are saved. Document downloads return uploaded files. Administrators can review
  qualification and suspend/restore portal access.
- Approval rules share a populated Add/Edit form. Delegation and escalation use
  existing backend APIs.
- Support tickets, replies and statuses persist; activity export reads the complete
  paginated audit API rather than the dashboard preview.
- Setting values and notifications/read state use APIs.

Empty databases display empty states. Failed forms stay open with errors.

## Email and backend scope

Email currently uses the backend console. Staff portal instructions and supplier OTPs
appear in `docker compose logs backend`; SMTP inbox delivery will be configured
later. The interface reports console delivery accurately.

This is the administrator interface, protected by the backend's staff/superuser
permissions. Roles come from Django Groups; detailed group permissions can be
maintained in Django administration. Stored scope/approval presentation fields
do not introduce a new procurement execution engine or granular campus RBAC.
Supplier performance figures remain unavailable until real performance records
are supplied; no sample scores or generated qualification PDFs are displayed.

See [integration setup](docs/integration.md) for endpoint and deployment details.
Backend integration checks run with
`docker compose exec backend python manage.py test frontend_bridge --noinput`;
Django creates a separate test database for these checks.
