import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// Checks src/design-system/tokens.css: required tokens exist for both themes and text stays
// readable (WCAG 2.1 contrast) on the surfaces it is used on.

const css = readFileSync(new URL('../src/design-system/tokens.css', import.meta.url), 'utf8');

function block(selectorStart: string) {
  const start = css.indexOf(selectorStart);
  assert.notEqual(start, -1, `tokens.css is missing the "${selectorStart}" block`);
  return css.slice(start, css.indexOf('\n}', start));
}

function variables(text: string) {
  return Object.fromEntries(
    [...text.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]),
  );
}

const staticTokens = variables(block('@theme static {'));
const rootTokens = variables(block(':root {'));
const darkTokens = variables(block(':where(.dark, .theme-dark) {'));

function hex(name: string, scope: Record<string, string>) {
  const value = scope[name];
  assert.ok(value, `${name} is not defined`);
  assert.match(value, /^#[0-9a-f]{3}([0-9a-f]{3})?$/i, `${name} should be a hex colour, got "${value}"`);
  return value;
}

function luminance(value: string) {
  const digits = value.slice(1);
  const full = digits.length === 3 ? [...digits].map((d) => d + d).join('') : digits;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const channel = parseInt(full.slice(i, i + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(foreground: string, background: string) {
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

const NORMAL_TEXT = 4.5;

const brandSteps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const statuses = ['success', 'warning', 'danger', 'info'];
const statusParts = ['text', 'bg', 'border'];
const semanticPalette = {
  surface: ['--gh-light-surface', '--gh-dark-topbar'],
  panel: ['--gh-light-panel', '--gh-dark-card'],
  shell: ['--gh-light-shell', '--gh-dark-sidebar'],
  table: ['--gh-light-table', '--gh-dark-sidebar'],
  content: ['--gh-light-content', '--gh-dark-primary'],
  muted: ['--gh-light-muted', '--gh-dark-secondary'],
  subtle: ['--gh-light-subtle', '--gh-dark-muted'],
  line: ['--gh-light-border', '--gh-dark-border'],
};

test('the brand scales are complete with green primary actions and GH blue accents', () => {
  for (const step of brandSteps) {
    hex(`--color-brand-${step}`, staticTokens);
    hex(`--color-brand-blue-${step}`, staticTokens);
  }
  assert.equal(staticTokens['--color-brand-500'].toLowerCase(), '#26834b');
});

test('every status colour has text, background and border values in light and dark', () => {
  for (const status of statuses) {
    for (const part of statusParts) {
      hex(`--color-${status}-${part}`, staticTokens);
      hex(`--color-${status}-${part}`, darkTokens);
    }
  }
});

test('every semantic colour has a light and a dark value', () => {
  for (const [light, dark] of Object.values(semanticPalette)) {
    hex(light, rootTokens);
    hex(dark, rootTokens);
  }
});

test('size tokens match the agreed scale', () => {
  assert.equal(rootTokens['--text-min'], '12px');
  assert.equal(rootTokens['--control-height-md'], '40px');
  assert.equal(rootTokens['--control-height-sm'], '32px');
  for (const step of [1, 2, 3, 4, 6, 8, 12]) {
    assert.equal(rootTokens[`--space-${step}`], `calc(var(--spacing) * ${step})`);
  }
  for (const name of ['--radius-control', '--radius-card', '--radius-pill']) assert.ok(staticTokens[name], name);
  for (const name of ['--shadow-card', '--shadow-popover', '--shadow-modal']) assert.ok(staticTokens[name], name);
});

test('main and secondary text are readable on page and card backgrounds in both themes', () => {
  for (const theme of [0, 1]) {
    for (const text of ['content', 'muted'] as const) {
      for (const background of ['surface', 'panel'] as const) {
        const fg = hex(semanticPalette[text][theme], rootTokens);
        const bg = hex(semanticPalette[background][theme], rootTokens);
        const ratio = contrast(fg, bg);
        assert.ok(
          ratio >= NORMAL_TEXT,
          `${theme ? 'dark' : 'light'} ${text} on ${background}: ${ratio.toFixed(2)}:1 (needs ${NORMAL_TEXT})`,
        );
      }
    }
  }
});

test('status text is readable on its own background in both themes', () => {
  for (const status of statuses) {
    for (const [theme, scope] of [['light', staticTokens], ['dark', darkTokens]] as const) {
      const ratio = contrast(hex(`--color-${status}-text`, scope), hex(`--color-${status}-bg`, scope));
      assert.ok(ratio >= NORMAL_TEXT, `${theme} ${status}: ${ratio.toFixed(2)}:1 (needs ${NORMAL_TEXT})`);
    }
  }
});

test('white text is readable on primary buttons', () => {
  for (const step of [500, 600, 700]) {
    const ratio = contrast('#ffffff', hex(`--color-brand-${step}`, staticTokens));
    assert.ok(ratio >= NORMAL_TEXT, `white on brand-${step}: ${ratio.toFixed(2)}:1`);
  }
});

test('hint and placeholder text (subtle) is readable on light backgrounds', () => {
  for (const background of ['surface', 'panel'] as const) {
    const ratio = contrast(
      hex(semanticPalette.subtle[0], rootTokens),
      hex(semanticPalette[background][0], rootTokens),
    );
    assert.ok(ratio >= NORMAL_TEXT, `light subtle on ${background}: ${ratio.toFixed(2)}:1 (needs ${NORMAL_TEXT})`);
  }
});

test('subtle text stays lighter than secondary text so hints still read as hints', () => {
  const subtle = luminance(hex('--gh-light-subtle', rootTokens));
  const muted = luminance(hex('--gh-light-muted', rootTokens));
  assert.ok(subtle > muted, 'subtle should be lighter than muted in the light theme');
});
