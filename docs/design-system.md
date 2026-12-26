# GreenHill design system — team guide

## Direction and adoption

Use `docs/references/requester-dashboard-concept.svg` as a historical reference, not a fixed layout. Latest approved screenshots and user feedback take precedence for visual presentation. Share green actions, restrained surfaces, readable hierarchy, accessible controls, meaningful Lucide icons and concise wording. Each role should show the content and layout that support its actual work.

The earlier admin and requester pilots established shared components. The December 25–26 review extended the design across workspaces. Continue reviewing each role individually, keeping useful controls and data rather than forcing identical dashboards. Prefer improvements to the shared design system when they solve recurring problems.

The current palette is recorded in [Greenhill brand colors](decisions/0005-greenhill-brand-colors.md): green primary controls, GH indigo accents, and the original logo.

## Sources of truth

| Concern                                                | Source                                                 |
| ------------------------------------------------------ | ------------------------------------------------------ |
| Color, spacing, typography, radius, control height     | `src/design-system/tokens.css`                         |
| Public component imports                               | `src/design-system/index.ts`                           |
| Page frame and one visible page title                  | `DashboardFrame` and `PageHeader`                      |
| Common page copy                                       | `src/design-system/content.ts`                         |
| Dashboard typography and spacing                       | `src/design-system/dashboard.css` through `.gh-design` |
| Forms, buttons, selects, dialogs, status badges        | Existing primitives in `src/design-system/ui`          |
| Shared sidebar frame, navigation and collapse behavior | `src/components/layout/sidebar`                        |
| Financial/date formatting                              | `src/lib/format`                                       |

Do not create a second button, card, modal, input, sidebar, or typography stylesheet for a feature. Extend the existing public component with a documented prop when the requirement is shared. Domain wrappers may compose these primitives; `DashboardButton` is a compatibility adapter around `Button`.

Shared implementations live inside `src/design-system`: page headings and the page-action context in `layout/`, dashboard panels/metrics/tables in `dashboard/`, and list tables/pagination in `data/`. The public entry point must not re-export an implementation from `src/components`, and design-system code must not import a higher layer. Existing `src/components` paths remain compatibility re-exports so older consumers use the same implementation. Keep imports directed from pages/components toward the design system. Run `npm run check:boundaries` after moving or exporting shared UI, alongside the relevant tests and builds; do not relax the boundary check to accommodate an upward import.

## Typography and spacing

| Element                     | Standard                         |
| --------------------------- | -------------------------------- |
| Page title                  | 28px, bold; one per page         |
| Panel heading               | 17px, bold                       |
| Body                        | 14px                             |
| Label                       | 13px                             |
| Caption and supporting text | 12px minimum                     |
| Main padding                | 24px desktop; 16px small screens |
| Section and panel gap       | 20px                             |
| Panel padding               | 20px                             |
| Normal controls             | 40px high                        |
| Compact table controls      | 32px high                        |
| Card corners                | `--radius-card`                  |
| Control corners             | `--radius-control`               |

These are tokens, not numbers to repeat in page markup. `DashboardFrame` opts a page into the shared styles. Do not add a second outer padding wrapper. Dashboard cards should grow with content, not hide text in fixed heights. Wide tables scroll within their panel. Summary cards reflow to two columns and panels stack on small screens. Respect reduced motion and keep keyboard focus visible.

The shared font token uses Montserrat, with Arial and sans-serif fallbacks. Do not override fonts inside individual widgets.

## Colors, actions and status

- Primary actions, links, focus indicators and selected navigation use brand green.
- The shared requester dashboard retains its original indigo, green, gold and red summary-card palette. Reviewer, approver and Finance dashboards use distinct neutral theme-aware metric cards, with meaningful icons and role-specific data. Labels and icons make meaning clear without relying on color. For actual status metrics, use green for completed/approved, amber for pending or in progress, and red for returned/rejected or items requiring attention.
- Actual status badges use semantic tokens: approved/completed is success, pending is warning, returned/rejected is danger. Do not reuse the positional tile palette for status meanings.
- Use theme-aware `panel`, `surface`, `content`, `muted` and `line` tokens. Do not add raw hex colors outside `tokens.css`.
- Use `bg-accent-soft` and `text-accent-ink` for selected rows, filter chips and green icon tiles. Use `bg-accent-soft-hover` for hover and `border-accent-soft-border` for a quiet outline. In CSS, use the corresponding `--accent-soft-bg`, `--accent-ink`, `--accent-soft-hover` and `--accent-soft-border` variables. `--accent-indicator` gives a stronger selection outline or rail.
- Hover should be a subtle tint or border, with readable text. Do not use the `subtle` text-color token as a hover background.
- Use `Button` for the main action, outline/secondary for supporting actions, and `PanelLink` for “View all”. Use native links for real URLs and buttons for state changes or the existing app navigator.
- Give icon-only buttons an accessible name. Use `react-icons/lu`; do not use emoji or Unicode symbols as interface icons.

## Page titles and wording

`PageHeader` owns the title markup. `DashboardFrame` composes it so a page has one visible h1. Static reusable title/description pairs can live in `content.ts`; dynamic values are props. There is no need for a global state store for titles.

Use short labels such as “Recent activity”, “View all”, “New request”, and “Action needed”. Include a description only when it conveys essential context, a meaningful constraint, or a next action that is not evident from the visible controls. Do not add a subtitle merely to repeat a page title or explain familiar buttons. Remove repeated instructions, decorative numbering, repeated tab summaries, and implementation explanations. Keep validation messages, reasons for returned/rejected requests, units, date ranges, accessibility labels, and instructions needed to complete an action.

Do not turn a static checklist into a count of pending decisions. Do not change a metric's query just to make its label fit; label the real data or fix and verify the query.

## Starting a dashboard

```tsx
import {
  DashboardFrame,
  DashboardMetricCard,
  DashboardPanel,
  PanelLink,
} from '../design-system/index.ts';
import { LuFilePlus } from 'react-icons/lu';

export function ExampleDashboard({ total, onViewAll, children }) {
  return (
    <DashboardFrame title="Requests">
      <DashboardMetricCard label="Total requests" value={total} icon={LuFilePlus} tone="brand" />
      <DashboardPanel title="Recent requests" action={<PanelLink onClick={onViewAll} />}>
        {children}
      </DashboardPanel>
    </DashboardFrame>
  );
}
```

Use role-specific layout composition inside the frame. The admin pilot adapted its existing `DashboardLayout` slots; that historical scaffolding is not a requirement for new dashboards. Its `showTitle={false}` avoids a second h1, and `showCalendar={false}` removes the decorative calendar. New pages should use the frame directly.

For forms, use `FormField` with `Input`, `Select`, `SearchableSelect`, `NumberInput`, `DatePicker` or `Textarea`. Keep visible labels, errors connected to controls, and disabled/loading states. Use `Dialog`/`Drawer` for overlays. Reuse the existing domain `StatusBadge` for requisition statuses rather than hand-mapping them in a page.

In System Administrator forms, put fields the administrator enters or chooses first. Place generated identifiers and system-populated read-only metadata (such as creator/editor, save/approval status and linked record context) after those fields. Keep metadata at the end of the form, immediately before the actions. A status or scope the administrator must choose is an editable detail and stays with the other inputs. Forms without generated metadata need no placeholder section.

## Migration workflow

1. Pick one dashboard and list its actions, data sources and permission checks.
2. Adopt `DashboardFrame`; remove the old page title and duplicate outer padding.
3. Replace duplicated controls with existing primitives and use tokenized panel/metric components.
4. Remove redundant wording without removing required information or navigation.
5. Remove obsolete styling for that migrated surface. Avoid adding another layer of role-specific overrides; shared fixes belong in the shared contract.
6. Verify the changed actions and data, keyboard navigation, empty/error/loading states, light/dark themes, and narrow/wide layouts where tooling allows. Record any unverified visual checks honestly.
7. Run the appropriate focused tests, `npm run build`, and `git diff --check`. Update `CHANGELOG.md` with the migrated page and remaining work.
8. Commit completed critical work under the user's Git name/email. **Never push.**

All roles share the navigation design. Review each changed workspace on its own merits rather than imposing one dashboard geometry, and remove legacy CSS only after every consumer has migrated.

## Maintenance rules

### Shared requisition screens and requester details

Apply changes at these shared entry points, not in per-role copies:

| Screen | Shared implementation | Entry points |
| --- | --- | --- |
| Create, edit or review a requisition | `CreateRequisitionPage` / `CreateRequisitionForm` | Main app roles and Department Head; saved drafts and returned requests use the same form |
| Item Categorization | `CatalogueSelectionPage` | Main app and Department Head; preserve administrative `canDelete` permissions |
| My Requests / Requests | `RequestsPage` / `RequestListTable` | Main app and Department Head; Finance uses the same table panel with its all-request query and financial columns |
| Requisition drafts | `DraftsPage` / `DraftsTable` | Main app roles and Department Head; preserve owner scoping and confirmed deletion |

Procurement sourcing/RFQ drafts and approval queues are different workflows. Do not replace them with owner requisition lists or change access rights to achieve a visual match. The non-catalogue request form shares the five-step styling and controls while retaining delegation and Finance routing.

The approved requester detail reference is `docs/references/requester-requisition-details-reference.png`. `RequestDetailsPage` opts personal-request routes into `requesterView`; dedicated approver routes continue to use their existing review presentation and permissions. Reuse `RequisitionSummaryCard` and `RequisitionItemsCard` for both views. They contain presentation only and must not own approval decisions, budget queries or role checks.

`RequesterRequisitionDetails` composes the summary, live configured-route progress, items, justification and supporting documents. Exclude Notes & Activity, messages, budget information, item budgets and reviewer decision controls. Put the permitted Edit request action for an editable draft at the top right through the page-header `actions` slot; do not duplicate it below. Keep a returned/rejected reason and permitted requester correction actions as contextual notices; do not hide the route back to resubmission. Preserve missing-data states instead of inventing prices, dates or approval stages. Supporting documents use `AttachmentPreviewList layout="list"` with the existing authenticated preview/download handling. Wide item tables and progress tracks scroll within their panels.

Normal, catalogue-prefilled and saved-draft submissions use `RequisitionSubmissionConfirmation` inside the same form wrapper. Preserve the normal success layout and callbacks; do not branch its presentation on `startAtReview`. View requisition opens the submitted record and Back to requests opens the list. Roles without that destination use their permitted draft destination and do not get a nonfunctional View button. Show confirmation only after the existing API confirms successful submission; Cancel before submission continues to return to the draft/form origin.

### List-page tables

The approved My Requests / My Drafts reference is `docs/references/request-tables-reference.png`. These pages pilot the common table structure; migrate other lists individually while preserving role-specific data and actions.

- Import `ListTable`, `TableToolbar`, `SearchInput`, `Select` and buttons from `src/design-system/index.ts`. `ListTable` composes the existing `DataTable` and `Pagination`; do not build another table or pagination component for a new page.
- Use `DashboardFrame` for one page title. Keep KPI cards only where they provide useful overview information. My Requests retains its four metrics; My Drafts has no metrics, calendar or separate filter card.
- Give `ListTable` a short `title`, `countLabel`, domain-specific `columns`, all filtered `rows` and a stable `rowKey`. Place a `TableToolbar` inside its `toolbar` prop, with `search` on the left and `filters` on the right. Keep controls transparent with a border, labels accessible and actions clearly named.
- Align each table heading with the values in its column. Use left alignment by default; numeric and action columns should use the same explicit alignment for both heading and cell content.
- Keep long static table values to one line with an ellipsis so records stay compact. Preserve full cell text; shared `DataTable` cells also expose the full value on hover. Editable cells, actions and document-preview tables keep their usable layout.
- Keep table filters visually separate from the panel heading and close to the table they control, with more space above the filter row than between filters and table headers.
- Filter the full fetched collection before passing rows. Pass `pageResetKey={JSON.stringify([search, ...filterValues])}` so every filter change, including clearing a filter, returns to page one. The default page size is five, matching the reference; use `pageSize` when a reviewed page needs a different density. Background refresh preserves the current page; deleting its final row clamps to the last available page.
- Keep loading, empty and load-error states inside the table and pass `onRetry`. Action errors should leave rows available for correction and retry. Never hide draft editing because a submission failed.
- Give empty rows generous vertical breathing room, center their message, and separate any record-range footer from the table with a top border.
- Keep workflow status separate from urgency. My Requests uses search and status filtering inside its table; do not add a department dropdown. Department remains visible in its column and searchable as text. Every saved draft has status `DRAFT`, so My Drafts filters by Normal / Emergency using the existing `is_emergency` field. Preserve Edit, Submit and confirmed Delete actions.
- Draft-list Submit calls `onEditDraft(id, 'review')`, navigating to the saved form with `?step=review`. Forward `startAtReview` through `CreateRequisitionPage`; the form opens at Review & Submit only for a saved draft. Edit opens at Basic information as before. Opening review must not write or submit anything. The user can edit each section and the final button validates all steps, saves changes, submits through the existing service and shows confirmation only after the API succeeds. Department Head retains the owner-scoped service. Success uses the normal submission confirmation and its permitted return destination; Cancel before submission retains the draft origin.
- Retain the shared page gutter and tokenized panel padding. Toolbars wrap on narrow screens; wide tables scroll inside their panel rather than stretching the page. Use semantic status badges, real icons and the existing outline buttons.

### Requisition form content

The historical inner-content reference is `docs/references/requisition-form-reference.png`. Improve the arrangement of fields, spacing and controls based on actual task needs; preserve shared navigation and working form behavior.

All standard create, draft-edit and returned-request screens use `CreateRequisitionPage` and `CreateRequisitionForm`. The non-catalogue dialog uses the same five-step presentation while retaining its Finance and technical-delegation workflow. Reuse `RequisitionStepper` and `REQUISITION_STEPS`, `SectionCard`, `FormField` and `RequestKindSelector`; actions use the public `Button` or `buttonClasses` helpers. Do not create another role-specific form layout.

`src/styles/requisitionForm.css` scopes the presentation to `.requisition-workflow` and its dialog. Use `data-theme="light"` or `"dark"` with the corresponding theme class. Keep the form content-sized: a compact horizontal stepper above one bordered card, 20px panel padding, two-column field groups and a single-column layout on narrow screens. Avoid stretching the request-type choices or card to fill the viewport. The form owns one `PageHeader`.

Use `--dashboard-content-max-width` (1500px) for wide page content; `--requisition-content-max-width` aliases it so forms match the dashboard content area. `workspace-main` on the shared app shells owns the outer gutter through `workspaceSpacing.css`: 24px desktop and 16px at 760px and below. Common nested dashboard frames surrender their outer padding; retain internal panel padding (20px). Do not introduce another narrow form wrapper or per-role gutter. Editable requisition inputs, selects and textareas stay transparent with a border; other editable controls use the panel surface. Muted fill and legible secondary text distinguish read-only and disabled fields in both themes. Preserve autofill treatment, visible focus and validation borders. Native date/time controls open from the whole enabled field while retaining browser keyboard editing and validation. Keep role dashboards task-focused; retain existing controls and operational information, and do not add analytics or other features solely for visual decoration.

Shared form controls carry `data-ds` so legacy native-field fills do not override them, including file uploads and dropdown search inputs. Retain that marker when extending the form.

The earlier `docs/references/catalogue-spacing-reference.png` illustrates the basic-information fields, not a mandatory grid: title, School, Department, Category, required date, and Goods/Services selection. Keep labels and choices clear, and adjust field arrangement for readability and responsive use. School and Department remain account-assigned. Reuse `RequiredDateField` in catalogue and non-catalogue flows. A date is required to proceed and submit; past dates are rejected. `requisitionUrgency.ts` classifies today through three calendar days ahead as emergency, using Africa/Kampala dates; day four onward is normal. Show a read-only urgency indicator and the existing emergency explanation when needed. Do not restore a manual Priority dropdown or Emergency checkbox. Optional non-catalogue cost-centre details belong in Additional details.

The current backend persists `required_date` in `Requisition` and returns it through serializers; the frontend mapper writes and restores it. The backend's `apply_emergency_deadline_policy` validates the configured `emergency_deadline_days` policy before submission when configured. Treat the frontend's urgency display as guidance and the server decision as authoritative. Verify that the UI's date classification matches configured policy; preserve date, workflow and emergency-justification errors. Do not introduce hidden local date storage.

Keep Cancel at the left and Save draft, Back and Next/review/submit at the right. Preserve draft saving, step validation, editing from review, error/retry states, owner-scoped requests, selected catalogue/cart data, file limits and uploaded filenames. Technical delegation saves a draft until specifications return; it must not submit to Finance early. Review displays the selected date, derived urgency and attachments.

### Item categorization

The historical catalogue preview is `docs/references/catalogue-spacing-reference.png`. Treat it as a starting point; refine search, filters and grouping consistently across the catalogue and requisition forms. Keep the API-backed catalogue browser, category and item searches, item-type controls, progressive loading, permitted administration actions and the Other flow. Keep items in alphabetical order and omit a separate sort dropdown; users can locate items with the catalogue search. Remove the demand charts, campus/department/date scope filters and inline current/saved requisition panels. Cart review and checkout remain in the shared cart, while saved requests stay accessible through My drafts. The page's Requisition count must come from the active basket, not saved drafts. Use catalogue-supplied request counts for demand display; do not fetch request history solely for removed analytics.

### Shared sidebar and top navigation

Admin sidebar categories are defined by `adminGroups` in `src/components/layout/sidebar/navGroups.ts`: Organisation & users, Procurement, System, Reports & support, and My requests. Keep Dashboard outside the accordion. Only one category opens at a time; the current page's category opens on navigation. Empty categories are omitted, and the icon-only rail keeps destinations accessible. Reuse `NavGroupToggle` for keyboard operation and expanded-state announcements.

Every page and role uses the same grouped sidebar through `Sidebar` and `WorkspaceSidebar` and the same top bar through `Header`. `AppShell` and `DepartmentHeadFrame` enable `.reference-sidebar-shell` and `.reference-topbar-shell`; the older `.reference-navigation` marker only scopes migrated main-content presentation. Shared navigation rules live in `src/design-system/referenceNavigation.css`.

The approved navigation reference is `docs/references/sidebar-navigation-reference.png`. It approves the sidebar and navbar only; its illustrative dashboard content must not replace page content, data, filters, form layouts or workflows. Keep the expanded sidebar at 248px and the icon rail at 72px. Use the shared edge-chevron control, 20px icons in separate 44px rows, and hide visual count badges in the rail while keeping accessible names and titles. Only the menu scrolls; footer controls, the edge toggle and account popover remain reachable. Preserve category accordions and all permitted destinations.

`useSidebarCollapse` persists the desktop choice across pages and reloads. Below 1024px, navigation opens as a full labelled drawer; closing it with the edge control, backdrop or Escape must not overwrite the desktop preference. Respect reduced-motion preferences.

`referenceSidebarMenu` groups the caller's permitted destinations by role and keeps its dashboard/overview directly accessible. It must preserve each supplied destination exactly once. Department Head adapters retain their original route callbacks and approval badges. Empty groups are omitted; one group opens at a time, and the current page opens its group. Account controls retain signed-in identity, appearance, role preview, settings and sign-out. The older operations and purchase-request sidebars are compatibility adapters, not separate UI implementations.

The page finder searches each account's allowed navigation destinations locally. The requester Dashboard keeps its live request search in the same header position; its other pages use the page finder. Department Head page names use the existing workspace callbacks. Searches do not bypass access checks.

Use the same 72px desktop top bar, tokenized padding, utility-button sizes, notification and profile controls across roles. On narrow screens, search occupies its own row and the navigation opener and actions remain reachable. Keep the current session identity visible, restrict profile/settings actions to actual page grants, and preserve cart, messages, notifications and role-specific page actions. Do not hide the profile or reverse utility controls for operational roles. The older standalone Department Head header is not used by the active workspace; new pages must use the shared frame and `Header`.

The navbar owns the create-request quick action for every account with `createRequisition` access. Reuse `CreateRequestButton` with the existing Lucide `LuFilePlus2` icon, a 40px target, accessible name "Create new request", and the shared `Tooltip` below it on hover or keyboard focus. Pass the existing create callback through `Header.onCreateRequest` or `CreateRequestContext`; do not replace role-specific routing with a new flow. Do not add duplicate standalone New request buttons to page headings. Sidebar destinations and contextual request actions, such as returned-request editing and catalogue checkout, retain their existing behaviour. Supplier quotation actions are separate and stay unchanged.

All workspaces use the shared panel, background, border, type and spacing tokens. Role-specific composition may evolve for usability while preserving the shared navigation and actual permitted actions.

This guide and ADR 0005 supersede old guidance that requires every role to have identical panels or hardcodes one dashboard geometry. Token, primitive and interaction accessibility tests remain applicable. Avoid tests that force unrelated dashboards to have identical pixels or content.

Use Storybook (`npm run storybook`) to inspect existing primitives and token stories before introducing new ones. UI metrics checks report repository-wide legacy debt; do not regenerate baselines to hide new issues.
