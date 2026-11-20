import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

// Guards for the two legacy CSS fixes in PR 3d-1. See docs/refactor/PROGRESS.md, Phase 3d.

test('the default body-text weight sits in @layer base, so bold classes win', () => {
  const css = read('src/styles/typography.css');
  const layer = css.indexOf('@layer base {');
  assert.ok(layer >= 0, 'typography.css has an @layer base block');
  for (const selector of [
    '.app.app-shell :is(p, td, li, dd)',
    '.department-head-screen :is(p, td, li, dd)',
  ]) {
    const at = css.indexOf(selector);
    assert.ok(at > layer, `${selector} is inside @layer base`);
    assert.equal(css.indexOf(selector, at + 1), -1, `${selector} appears once`);
  }
});

test('the faded footer style applies only to the app footer, not every <footer>', () => {
  const css = read('src/styles.css');
  assert.match(css, /main > footer \{\s*@apply[^;]*opacity-65/);
  assert.doesNotMatch(css, /^\s*footer \{\s*@apply[^;]*opacity-65/m);
});

test('legacy uniform-page field styles leave design-system controls ([data-ds]) alone', () => {
  // Phase 6: the unlayered padding here pushed SearchInput text under its search icon.
  const css = read('src/styles/uniformity.css');
  const rules = css.match(/\.uniform-page\s*:is\(input[^{]*\{/g) ?? [];
  assert.ok(rules.length >= 3, 'found the uniform-page field rules');
  for (const rule of rules) assert.match(rule, /:not\(\[data-ds\]\)\s*\{$/, rule);
});
