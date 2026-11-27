import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('the edge serves a report-only policy that covers the early referrer script', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const config = readFileSync(new URL('../Caddyfile', import.meta.url), 'utf8');
  const script = html.match(/<script>([\s\S]+?)<\/script>/)?.[1];
  assert.ok(script);
  // HTML parsing normalises Windows line endings before CSP hashes are checked.
  const hash = createHash('sha256').update(script.replace(/\r\n?/g, '\n')).digest('base64');
  assert.match(config, /Content-Security-Policy-Report-Only/);
  assert.ok(config.includes(`'sha256-${hash}'`));
  assert.doesNotMatch(config, /^\s*Content-Security-Policy\s/m);
  assert.match(config, /header @index Cache-Control no-cache/);
  assert.match(config, /max-age=31536000, immutable/);
  assert.ok(html.indexOf('no-referrer') < html.indexOf('id="app-favicon"'));
});
