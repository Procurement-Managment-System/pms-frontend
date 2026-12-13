import assert from 'node:assert/strict';
import test from 'node:test';
import { roleProfiles } from '../src/access/roleProfiles.ts';
import {
  PAGE_PATHS,
  RESERVED_PATH_PREFIXES,
  pageForPath,
  pathForPage,
} from '../src/app/routes/pagePaths.ts';

const profiles = Object.values(roleProfiles);

test('every page of every role has a web address', () => {
  for (const profile of profiles) {
    // Reviewer has a dedicated /reviewer/... address set.
    if (profile.label === 'Reviewer') continue;
    for (const page of profile.pages) {
      assert.ok(pathForPage(page), `${profile.id}: "${page}" has no address in PAGE_PATHS`);
    }
  }
});

test('addresses are simple lowercase paths', () => {
  for (const [page, path] of Object.entries(PAGE_PATHS)) {
    assert.match(
      path,
      /^\/[a-z0-9]+(?:[-/][a-z0-9]+)*$/,
      `"${page}" has an unusual address: ${path}`,
    );
  }
});

test('no page uses an address owned by the server or another part of the app', () => {
  for (const [page, path] of Object.entries(PAGE_PATHS)) {
    for (const prefix of RESERVED_PATH_PREFIXES) {
      assert.ok(
        path !== prefix && !path.startsWith(`${prefix}/`),
        `"${page}" (${path}) clashes with ${prefix}`,
      );
    }
  }
});

test('within one role, every page has its own address', () => {
  for (const profile of profiles) {
    if (profile.label === 'Reviewer') continue;
    const seen = new Map<string, string>();
    // A role's page list may repeat a name (budget-holder lists "My Drafts" twice); that's harmless.
    for (const page of new Set(profile.pages)) {
      const path = pathForPage(page) as string;
      assert.ok(!seen.has(path), `${profile.id}: "${page}" and "${seen.get(path)}" share ${path}`);
      seen.set(path, page);
    }
  }
});

test('addresses that existed before Phase 3 keep their meaning', () => {
  assert.equal(pathForPage('My Drafts'), '/drafts');
  assert.equal(pathForPage('Create Requisition'), '/requisitions/new');
});

test('every page of every role round-trips: page -> address -> same page', () => {
  for (const profile of profiles) {
    // Reviewer routes are handled by the legacy workspace router, not PAGE_PATHS.
    if (profile.label === 'Reviewer') continue;
    for (const page of profile.pages) {
      const path = pathForPage(page) as string;
      assert.equal(
        pageForPath(path, profile.pages, profile.landingPage),
        page,
        `${profile.id}: ${page}`,
      );
    }
  }
});

test('the site root is the role’s landing page', () => {
  for (const profile of profiles) {
    assert.equal(pageForPath('/', profile.pages, profile.landingPage), profile.landingPage);
  }
});

test('matching ignores letter case and a trailing slash', () => {
  const finance = roleProfiles.finance;
  const page = finance.pages[0];
  const path = pathForPage(page) as string;
  assert.equal(pageForPath(path.toUpperCase(), finance.pages, finance.landingPage), page);
  assert.equal(pageForPath(`${path}/`, finance.pages, finance.landingPage), page);
});

test('a role cannot open another role’s page by address', () => {
  const general = roleProfiles['general-user'];
  const otherOnly = Object.keys(PAGE_PATHS).find(
    (page) => !general.pages.some((own) => pathForPage(own) === pathForPage(page)),
  ) as string;
  assert.equal(
    pageForPath(pathForPage(otherOnly) as string, general.pages, general.landingPage),
    null,
  );
});

test('names that differ only in capitalisation resolve to the role’s own spelling', () => {
  for (const profile of profiles) {
    const purchaseOrders = profile.pages.find((page) => page.toLowerCase() === 'purchase orders');
    if (!purchaseOrders) continue;
    assert.equal(
      pageForPath('/purchase-orders', profile.pages, profile.landingPage),
      purchaseOrders,
    );
  }
});

test('unknown addresses show no page', () => {
  const admin = roleProfiles['system-admin'];
  assert.equal(pageForPath('/no-such-page', admin.pages, admin.landingPage), null);
});
