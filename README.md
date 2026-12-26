# GreenHill PMS frontend

Frontend application for the GreenHill Procurement Management System, built with React, TypeScript, and Vite.

## Project layout

- `src/pages` contains the application pages and workspaces.
- `src/components` contains reusable UI, form, layout, and domain components.
- `src/api` contains API clients and domain services.
- `src/hooks` contains reusable React hooks.
- `src/data` contains frontend data and dashboard models.
- `src/config` and `src/access` contain application configuration and role access logic.
- `src/utils` contains shared utility functions.
- `src/styles` contains global and feature stylesheets.
- `src/assets` contains images and other imported frontend assets.
- `public` contains files served as-is, including favicons and theme support.
- `docs` contains the integration and layout guidance.
- `tests` contains automated tests.

## Development

- `npm run dev` starts the Vite development server.
- `npm run build` type-checks and creates a production build in `dist`.
- `npm test` runs the test suite.
- `npm run lint` runs Oxlint.

## Editor support for Tailwind CSS

The versioned `.vscode/settings.json` loads CSS custom data for Tailwind's directives, including `@apply`, `@custom-variant`, `@theme` and `@reference`. CSS validation remains enabled, so unknown directives and genuine CSS problems still produce diagnostics. The recommended Tailwind CSS IntelliSense extension adds utility completion and hover previews.

Open `pms-frontend` as the editor workspace to use these settings. If you open the parent `GreenHill_PMS` folder instead, set `css.customData` in that folder's `.vscode/settings.json` to `["pms-frontend/.vscode/tailwindcss-custom-data.json"]`. Reload the editor window if existing warnings remain after the configuration loads.

## Design tokens

Start with the [team design-system guide](docs/design-system.md) for new UI and dashboard migrations. Import shared components from `src/design-system/index.ts`. The admin dashboard is the first pilot using the shared `DashboardFrame`.

All colours, type sizes, radius, shadows, spacing steps and control heights come from
`src/design-system/tokens.css`. Browse them in Storybook under **Foundations / Tokens**
(`npm run storybook`).

- **Colours:** use `bg-brand-500` (primary Green Hill green), `text-content`, `text-muted`, `bg-surface`,
  `bg-panel`, `border-line`, and status colours such as `text-success-text bg-success-bg`. In plain
  CSS, use `var(--color-brand-500)` and so on.
- **Never write a raw hex colour, an arbitrary Tailwind value (`p-[13px]`) or an inline style.**
  `npm run check:ui` counts them, and CI fails PRs that add more (from 25 Nov 2026).
- **Spacing:** Tailwind steps 1, 2, 3, 4, 6, 8, 12 (4–48px), or `var(--space-N)` in CSS.
- **Text:** nothing smaller than 12px (`--text-min`).
- **Controls:** inputs, selects and buttons are 40px (`h-(--control-height-md)`), or 32px compact.

If your branch conflicts with the token migration, take your version of the file and run
`node scripts/codemods/hex-to-tokens.mjs`.

## Refactor and team rules

- Progress and plans: `docs/refactor/PROGRESS.md`. Decisions: `docs/decisions/`.
- Checks: `npm run lint`, `npm test`, `npm run test:ui`, `npm run check:ui`,
  `npm run check:boundaries`, `npm run build`. CI runs all of them, plus `npm run test:e2e`.
