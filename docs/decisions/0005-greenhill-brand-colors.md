# Greenhill green actions and indigo accents

Date: 2026-12-09. Supersedes the purple color choice in 0001; existing layouts are historical references; the latest approved role-specific review guides visual improvements.

Use Greenhill green (`brand-500`, #26834b) for primary actions, with `brand-600` on hover and `brand-700` when pressed. White text on each of these fills meets WCAG AA for normal text. Selected navigation, focus indicators and quiet interaction surfaces use the green ramp, with theme-aware light and dark variants.

Use the blue from the GH logo (`brand-blue-500`, #333d8b) for secondary accents, overview tiles and primary chart series. Keep chart/category mappings consistent. Existing `chart-purple` and `chart-lilac` names remain compatible aliases to the blue ramp; they no longer render purple.

Keep neutral surfaces restrained rather than tinting entire screens green. Success, warning, danger and informational states retain their semantic labels and colors. Keep destructive controls red. Preserve existing logo files and their consuming components; a logo replacement is deferred.

Apply colors through `src/design-system/tokens.css`, shared utilities and existing component styles. Legacy CSS classes and data values named `purple` remain compatible names, not a requirement to display purple. Do not change role access, data, API calls, routes, event handlers or form validation as part of this palette change.

The separately generated central-auth login image is a design preview, not a new authentication implementation. PMS sign-in uses its existing flow and green primary controls.

Light-theme ordinary body text, supporting text and hints use black; status and action colors remain semantic. Dark-theme prose stays light for readability. Table row hover/selection uses neutral table surfaces, and empty rows remain white in light mode.
