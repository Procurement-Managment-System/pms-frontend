/**
 * Chart colours, from the --chart-* tokens in design-system/tokens.css. Use these for every
 * series instead of hex values, so all dashboards draw with one palette.
 */
export const CHART_COLOURS = {
  purple: 'var(--chart-purple)',
  amber: 'var(--chart-amber)',
  coral: 'var(--chart-coral)',
  green: 'var(--chart-green)',
  blue: 'var(--chart-blue)',
  lilac: 'var(--chart-lilac)',
  /** For "no data" rings and empty bars. */
  empty: 'var(--line)',
} as const;

/** The order to use when a chart has several unrelated series or categories. */
export const CHART_SERIES = [
  CHART_COLOURS.purple,
  CHART_COLOURS.blue,
  CHART_COLOURS.amber,
  CHART_COLOURS.green,
  CHART_COLOURS.coral,
  CHART_COLOURS.lilac,
] as const;

/** The colour for the nth series, repeating the palette when there are more. */
export const seriesColour = (index: number) => CHART_SERIES[index % CHART_SERIES.length];
