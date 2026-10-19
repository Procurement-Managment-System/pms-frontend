# Frontend structure

The application is organized by feature. A feature's page, feature-only components, API adapters, hooks, data, and styles live together. Components used across features remain in `src/components`.

## Application entry and routing

```text
index.html
└── src/main.tsx                 Mounts React and imports global styles
    └── src/App.tsx              Selects the workspace from the browser URL
        ├── src/app/AdminApp.tsx Admin workspace state and composition
        ├── src/app/ModulePage.tsx Admin module-page composition
        └── src/features/department-head/routing/DepartmentHeadWorkspace.tsx
                                Department Head sub-page navigation
```

The project currently uses browser pathname and query-string checks instead of React Router. `App.tsx` is the small top-level workspace selector: it sends `/department-head` to the Department Head workspace and other paths to `AdminApp.tsx`. That workspace reads `view` from the query string (`dashboard`, `requests`, `create`, or `delegated`) and renders the matching page. Admin navigation state is handled by `AdminApp.tsx`; shared admin links are listed in `src/config/navigation.ts` and rendered by `src/components/layout/Sidebar.tsx`.

When adding a Department Head view, add its view name to the `WorkspaceView` union, parse it in `readViewFromUrl`, add a render branch in `DepartmentHeadWorkspace.tsx`, and connect its navigation button to `navigateTo`. When adding an admin module, add or update its page composition and navigation item in `src/config/navigation.ts`, then connect the page state in `AdminApp.tsx`/`ModulePage.tsx`.

## Feature folders

| Folder | What belongs there |
| --- | --- |
| `src/features/admin-dashboard` | Admin dashboard page, chart/cards, dashboard API, data, hook, and styles |
| `src/features/department-head` | Department Head dashboard, request list/form, delegation view, non-catalogue form, and styles |
| `src/features/requisitions` | Requisition creation modal, item rows, form rules, hooks, types, and requisition API adapter |
| `src/features/requests` | Request list/detail and delivery pages, delivery API adapter, and request styles |
| `src/features/procurement` | Catalogue/configuration pages, their reusable sections, and catalogue styles |
| `src/features/organisations` | Organisation page, department/cost-centre components, APIs, and utilities |
| `src/features/users` | Users and permissions page, user dialogs/list, demo data, and utilities |
| `src/features/reports` | Reports page and report/PDF APIs |
| `src/features/workflow` | Workflow pages and workflow-specific records component |
| `src/features/settings` | Personal/system settings pages, API, and rendering utility |
| `src/features/activity` | Notifications and activity/support pages, components, and API |
| `src/features/suppliers` | Supplier onboarding page |

## Shared code

- `src/components/layout` contains the shared app shell, header, and sidebar.
- `src/components/ui` contains generic UI pieces such as cards and API feedback.
- `src/components/configuration/ApiRecords.tsx` is a reusable API-backed records component.
- `src/api/client.ts` is the shared authenticated HTTP client; `src/api/activity.ts` is shared activity API logic.
- `src/hooks` contains general hooks such as collection loading and toast messages.
- `src/types` contains types shared across multiple features; feature-only types stay within that feature.
- `src/config` contains app-wide configuration such as admin navigation.
- `src/assets` contains shared image/vector assets. `src/styles.css`, `src/styles/shell.css`, `src/styles/integration.css`, and `src/styles/uniformity.css` are global/shared styling.

## How a form is assembled

The Department Head purchase form is `src/features/department-head/pages/CreatePurchaseRequestPage.tsx`. It owns the page layout and draft state. Its non-catalogue dialog is the reusable-in-that-feature component `src/features/department-head/components/NonCatalogueRequestForm.tsx`; delegation persistence is in `delegationStore.ts`. The page imports its feature styles from `src/features/department-head/styles`.

The admin requisition form is a different flow: `src/features/requisitions/components/CreateRequisitionModal.tsx` composes `ItemRow.tsx`, `RequestKindSelector.tsx`, `ClarificationPanel.tsx`, and `formPrimitives.tsx`; form state and lookups are in `hooks`, rules/types in `requisitionFormUtils.ts` and `requisitionModel.ts`, and API mapping/services in `api`.

For a new form, keep the page/dialog responsible for composition and submission state. Move repeated controls or domain-specific sections into `components`. Keep field types and validation near that feature; put HTTP calls in its `api` folder and async behavior shared by multiple screens in a feature hook.

## How a dashboard is assembled

The Admin dashboard is `src/features/admin-dashboard/pages/DashboardPage.tsx`; its visual pieces live in `components`, while loading/data parsing are in `hooks`, `api`, and `data`. The Department Head dashboard is `src/features/department-head/pages/DepartmentDashboardPage.tsx`; it currently uses preview records and has its own `styles/departmentDashboard.css`. Shared Department Head shell styles are in `styles/createPurchaseRequest.css`. Keep dashboard-specific widgets in that dashboard feature's `components` folder rather than adding them to a page file when they are reused.

## Logo

The shared logo assets are under `src/assets`. Import the chosen file from the component that renders it, for example `import logo from '../../../assets/logo.png'`, then render `<img src={logo} alt="GreenHill PMS" />`. Vite bundles source-imported assets and updates the URL in the production build. The shared admin sidebar and the Department Head pages currently use `logo.png`.

## Styling

Feature styles stay under that feature's `styles` folder and are imported by the page/component that needs them. Only application-wide tokens, resets, shell styling, and cross-feature normalization should be imported globally from `src/styles.css` or `src/main.tsx`.
