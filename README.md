# GreenHill PMS frontend

React and TypeScript administration interface built with Vite and Tailwind CSS.

## Development

Run `npm ci`, then `npm run dev`. Use `npm run build` to produce `dist` and
`npm run preview` to serve that build locally.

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
- `src/hooks`: dashboard requests and toast lifecycle.
- `src/api`: HTTP client, adapters, demo source, and response validation.
- `src/data`: dashboard sample records.
- `src/types`: shared record types.
- `src/styles.css`: shared styles and module styles.
- `tests`: utility and response validation tests.

## Data configuration

Dashboard data uses the demo adapter by default. Set `VITE_DATA_SOURCE=api` and
`VITE_API_URL` (or `VITE_API_BASE_URL`) to select its API adapter. API failures show
an error; they do not silently switch to demo data. The dashboard adapter currently
uses a proposed API contract, so verify its endpoints against your backend.

Department records and head candidates use the organisations API whenever an API
base URL is configured. This is separate from dashboard adapter selection. Leave
the API URL unset for a fully local preview. Environment changes require restarting Vite.

Never put server secrets in `VITE_` variables: they are included in browser code.

## Current functional limits

Several screens remain local prototypes:

- The users page uses sample users; invitations and account changes stay in memory.
- Campuses and cost centres are stored in App state and reset on refresh.
- Catalogue, categories, suppliers, workflow rules, and support replies use component
  state; navigating away can reset changes.
- Supplier invitation/OTP and support reply actions do not send email or messages.
- Approval safeguard descriptions are design copy; a server does not enforce them here.
- Delegation, escalation, system settings, and logout are placeholders.
- No end-to-end browser tests currently verify these user journeys.

These need backend and authentication integration before production use. Demo records
support previews; replace them with API adapters as each module is connected.
