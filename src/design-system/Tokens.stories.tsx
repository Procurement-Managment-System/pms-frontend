import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';

// Visual reference for src/design-system/tokens.css. Switch the Theme toolbar to see dark values.
// Swatches read the live CSS variables, so this page always shows what the app uses.

const brand = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900].map(
  (step) => `--color-brand-${step}`,
);
const semantic = ['surface', 'shell', 'panel', 'table', 'content', 'muted', 'subtle', 'line'].map(
  (name) => `--color-${name}`,
);
const statuses = ['success', 'warning', 'danger', 'info'];
const typeRoles = [
  ['--text-page-title', 'Page title'],
  ['--text-section-title', 'Section title'],
  ['--text-card-title', 'Card title'],
  ['--text-body', 'Body text'],
  ['--text-label', 'Form label'],
  ['--text-caption', 'Caption (also the 12px minimum)'],
];
const spacing = [1, 2, 3, 4, 6, 8, 12];
const radii = ['--radius-control', '--radius-card', '--radius-pill'];
const shadows = ['--shadow-card', '--shadow-popover', '--shadow-modal'];

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="mb-10">
      <h2 className="mb-1 text-lg font-bold text-content">{title}</h2>
      {note && <p className="mb-4 text-sm text-muted">{note}</p>}
      {children}
    </section>
  );
}

function Swatch({ variable, label }: { variable: string; label?: string }) {
  return (
    <figure className="m-0 w-36">
      <div
        className="h-16 rounded-card border border-line"
        style={{ background: `var(${variable})` }}
        aria-hidden="true"
      />
      <figcaption className="mt-2 text-xs text-content">
        <code>{label ?? variable}</code>
      </figcaption>
    </figure>
  );
}

function TokensPage() {
  return (
    <div className="max-w-5xl text-content">
      <h1 className="mb-2 text-2xl font-bold">Design tokens</h1>
      <p className="mb-8 text-sm text-muted">
        Source: <code>src/design-system/tokens.css</code>. Use the utilities (
        <code>bg-brand-500</code>, <code>text-muted</code>, <code>rounded-card</code>,{' '}
        <code>shadow-card</code>) or the variables in plain CSS. Never add a raw hex value outside
        the tokens file.
      </p>

      <Section
        title="Brand purple"
        note="500 is the primary colour, 600 hover, 700 pressed and strong text."
      >
        <div className="flex flex-wrap gap-4">
          {brand.map((v) => (
            <Swatch key={v} variable={v} />
          ))}
        </div>
      </Section>

      <Section title="Surfaces and text" note="These switch with the theme.">
        <div className="flex flex-wrap gap-4">
          {semantic.map((v) => (
            <Swatch key={v} variable={v} />
          ))}
        </div>
      </Section>

      <Section
        title="Status"
        note="Text on its background, with its border. Never used as brand colours."
      >
        <div className="flex flex-wrap gap-4">
          {statuses.map((status) => (
            <div
              key={status}
              className="rounded-pill border px-4 py-2 text-sm font-semibold"
              style={{
                color: `var(--color-${status}-text)`,
                background: `var(--color-${status}-bg)`,
                borderColor: `var(--color-${status}-border)`,
              }}
            >
              {status[0].toUpperCase() + status.slice(1)}
            </div>
          ))}
        </div>
      </Section>

      <Section title="Type roles">
        <div className="grid gap-3">
          {typeRoles.map(([v, label]) => (
            <div key={v} className="flex items-baseline gap-4">
              <code className="w-48 shrink-0 text-xs text-muted">{v}</code>
              <span style={{ fontSize: `var(${v})` }}>{label}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Spacing" note="Allowed steps only. Tailwind p-1 … p-12 match these.">
        <div className="grid gap-2">
          {spacing.map((step) => (
            <div key={step} className="flex items-center gap-4">
              <code className="w-24 text-xs text-muted">--space-{step}</code>
              <div
                className="h-4 rounded-sm bg-brand-400"
                style={{ width: `var(--space-${step})` }}
              />
              <span className="text-xs text-muted">{step * 4}px</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Radius and shadow">
        <div className="flex flex-wrap gap-6">
          {radii.map((v) => (
            <div key={v} className="grid gap-2">
              <div
                className="size-20 border border-brand-400 bg-brand-50"
                style={{ borderRadius: `var(${v})` }}
              />
              <code className="text-xs">{v}</code>
            </div>
          ))}
          {shadows.map((v) => (
            <div key={v} className="grid gap-2">
              <div className="size-20 rounded-card bg-panel" style={{ boxShadow: `var(${v})` }} />
              <code className="text-xs">{v}</code>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Control heights">
        <div className="flex items-end gap-4">
          <div className="grid h-(--control-height-md) place-items-center rounded-control bg-brand-500 px-4 text-sm font-semibold text-white">
            Standard 40px
          </div>
          <div className="grid h-(--control-height-sm) place-items-center rounded-control bg-brand-500 px-3 text-xs font-semibold text-white">
            Compact 32px
          </div>
        </div>
      </Section>
    </div>
  );
}

const meta = {
  title: 'Foundations/Tokens',
  component: TokensPage,
  parameters: { layout: 'padded' },
} satisfies Meta<typeof TokensPage>;

export default meta;
export const AllTokens: StoryObj<typeof meta> = {};
