import { expect, test, type Browser, type Page } from '@playwright/test';
import { freezeTime, mockApi } from './support/mockApi.ts';
import { overviewOverrides } from './support/budgetHolderOverviewFixture.ts';

// Budget Holder pages use the General User page padding and spacing:
// the landing page matches the requester dashboard, other pages match "My requests".
test.describe.configure({ timeout: 480_000 });
// Each test loads about ten pages and waits for the network to settle on each; with every
// worker sharing one dev server that can pass two minutes, so allow four.

interface Spacing {
  padding: string;
  frameGap: number;
  gaps: number[];
  cardGaps: number[];
}

async function measure(page: Page, path: string, tab?: string): Promise<Spacing> {
  // This suite visits many fully client-rendered routes; wait for the document response, then
  // synchronize on the page content instead of waiting on unrelated load-time resources.
  const sessionResponse = page.waitForResponse((response) => {
    const pathname = new URL(response.url()).pathname.replace(/^\/backend/, '');
    return pathname.startsWith('/api/auth/session');
  });
  await page.goto(path, { waitUntil: 'commit' });
  await sessionResponse;
  const heading = page.locator('main.workspace-main :is(h1, h2)').first();
  await expect(heading).toBeVisible({ timeout: 60_000 });
  if (tab) {
    const tabControl = page.getByRole('tab', { name: tab, exact: true });
    await expect(tabControl).toBeVisible();
    await tabControl.click();
    await expect(tabControl).toHaveAttribute('aria-selected', 'true');
  }
  if (tab) await expect(heading).not.toHaveText('Allocated Budget');
  await expect(page.locator('main.workspace-main [aria-busy="true"], main.workspace-main .animate-pulse')).toHaveCount(0, { timeout: 60_000 });
  return page.evaluate(() => {
    const main = document.querySelector('main.workspace-main') as HTMLElement;
    const shown = (element: Element) => {
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      return box.height > 0 && style.position !== 'absolute' && style.position !== 'fixed';
    };
    const nextShown = (element: Element) => {
      let next = element.nextElementSibling;
      while (next && !shown(next)) next = next.nextElementSibling;
      return next;
    };
    const stacked = (element: Element) => {
      const next = nextShown(element);
      return !next || next.getBoundingClientRect().top >= element.getBoundingClientRect().bottom - 1;
    };
    // Full pages measure from their title block; compact review pages measure the page frame.
    const pageTitle = [...main.querySelectorAll('h1')].find(shown);
    const textual = (element: Element | null) => !!element && ['P', 'SPAN', 'SMALL', 'H1'].includes(element.tagName);
    // A row of title and actions that wraps on small screens is still one header.
    const row = (element: Element) => {
      const style = getComputedStyle(element);
      return style.display.includes('flex') && style.flexDirection.startsWith('row');
    };
    let frame: Element;
    if (pageTitle) {
      let header: Element = pageTitle.closest('header') ?? pageTitle;
      while (header.parentElement && header.parentElement !== main && (!nextShown(header) || !stacked(header) || textual(nextShown(header)) || row(header.parentElement))) {
        header = header.parentElement;
      }
      frame = header.parentElement ?? main;
    } else {
      frame = main.querySelector(':scope > .workspace-dashboard') ?? main;
    }
    const children = [...frame.children].filter(shown);
    const gaps = children.slice(1).map((child, index) =>
      Math.round(child.getBoundingClientRect().top - children[index].getBoundingClientRect().bottom));
    const cardGaps = [...main.querySelectorAll(
      '.overview-metrics, .overview-charts, .overview-bottom, .frr-summary, .bha-summary, .bhav-summary, .event-notifications-summary',
    )].filter(shown).map((grid) => parseFloat(getComputedStyle(grid).rowGap));
    const style = getComputedStyle(main);
    return {
      padding: `${style.paddingTop} ${style.paddingRight} ${style.paddingBottom} ${style.paddingLeft}`,
      frameGap: parseFloat(getComputedStyle(frame).rowGap) || gaps[0] || 0,
      gaps,
      cardGaps,
    };
  });
}

const budgetHolderPages: { path: string; tab?: string }[] = [
  { path: '/approval-queue' },
  { path: '/incoming-requests' },
  { path: '/purchase-orders' },
  { path: '/budget-availability' },
  { path: '/budget-availability', tab: 'Committed Budget' },
  { path: '/budget-availability', tab: 'Available Budget' },
  { path: '/budget-availability', tab: 'Exceptional Budget' },
  { path: '/reports' },
  { path: '/notifications' },
  { path: '/requests' },
  { path: '/drafts' },
];

function expectedPagePadding(width: number) {
  // Match the shared desktop gutter token: clamp(16px, 1.67vw, 24px).
  const padding = width <= 760 ? 16 : width >= 1024 ? Math.min(24, Math.max(16, width * 0.0167)) : 24;
  const cssPixels = `${Number(padding.toFixed(3))}px`;
  return `${cssPixels} ${cssPixels} ${cssPixels} ${cssPixels}`;
}

async function rolePage(browser: Browser, width: number, roles: string[], overrides = {}) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await context.newPage();
  page.setDefaultNavigationTimeout(90_000);
  await freezeTime(page, '2026-11-23T09:00:00+03:00');
  await mockApi(page, { roles, overrides });
  return page;
}

for (const width of [360, 768, 1280]) {
  test(`Budget Holder pages use the General User padding and spacing at ${width}px`, async ({ browser }) => {
    const general = await rolePage(browser, width, ['General User']);
    const generalLanding = await measure(general, '/');
    await expect(general.getByRole('heading', { level: 1 }).first()).toContainText('Good morning');
    const generalPage = await measure(general, '/requests');
    expect(generalLanding.padding).toBe(expectedPagePadding(width));
    // Desktop gutters scale with the viewport; 1280px uses 21.376px.
    const gutter = width >= 1024 ? Math.min(24, Math.max(16, width * 1.67 / 100)) : width > 760 ? 24 : 16;
    for (const side of generalLanding.padding.split(' ')) {
      expect(parseFloat(side)).toBeCloseTo(gutter, 3);
    }
    expect(generalPage.padding).toBe(generalLanding.padding);
    expect(generalPage.gaps.every((gap) => gap === generalPage.frameGap)).toBe(true);
    await general.context().close();

    const page = await rolePage(browser, width, ['Budget Holder'], overviewOverrides);
    const landing = await measure(page, '/');
    await expect(page.getByRole('heading', { level: 1 }).first()).toHaveText('Overview');
    expect(landing.padding, 'Overview padding').toBe(generalLanding.padding);
    expect(landing.gaps, 'Overview header and section gaps').toEqual(landing.gaps.map(() => generalLanding.frameGap));
    expect(landing.cardGaps.length).toBeGreaterThan(0);
    expect(landing.cardGaps, 'Overview card gaps').toEqual(landing.cardGaps.map(() => generalPage.frameGap));

    for (const { path, tab } of budgetHolderPages) {
      const name = tab ? `${path} (${tab})` : path;
      const spacing = await measure(page, path, tab);
      expect(spacing.padding, `${name} padding`).toBe(generalPage.padding);
      expect(spacing.gaps.length, `${name} has a header and content`).toBeGreaterThan(0);
      expect(spacing.gaps, `${name} header and section gaps ${JSON.stringify(spacing)}`).toEqual(spacing.gaps.map(() => generalPage.frameGap));
      expect(spacing.cardGaps, `${name} card gaps`).toEqual(spacing.cardGaps.map(() => generalPage.frameGap));
    }
    await page.context().close();
  });
}
