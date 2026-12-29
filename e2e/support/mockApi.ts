import type { Page, Route } from '@playwright/test';
import type { MyBoardInvitations } from '../../src/api/board/boardInvitations.ts';
import type { FinanceBudgetDashboard } from '../../src/api/budgets/financeDashboard.ts';
import type { ReviewerDashboardResponse } from '../../src/api/reviewerDashboardApi.ts';
import type { AdminWorkspace } from '../../src/api/settings/systemSettings.ts';
import { emptyDashboard } from '../../src/data/admin-dashboard/emptyDashboard.ts';
import { THEME_STORAGE_KEY } from '../../src/app/preferences/useThemePreference.ts';

/**
 * Stands in for the backend inside Playwright, so browser tests run without a live API.
 *
 * - The session endpoint signs the browser in with the given role names (as the backend sends them).
 * - Known endpoints get a valid empty answer (for example the admin dashboard).
 * - Every other GET gets an empty list, or an empty page of results when it asks for a page (?page=).
 * - Writes (POST/PUT/PATCH/DELETE) are refused, so a test can never change anything.
 *
 * Unknown endpoints are recorded in `unhandled` so new ones can be given realistic fixtures.
 */
export interface MockApiOptions {
  /** Role names exactly as the backend sends them, e.g. ['Procurement Officer']. Empty = signed out. */
  roles: string[];
  permissions?: string[];
  name?: string;
  /** Answers to use instead of the defaults, by path prefix, e.g. to send a broken answer on purpose. */
  overrides?: Record<string, unknown>;
}

export interface MockApi {
  unhandled: Set<string>;
}

const EMPTY_PAGE = { count: 0, next: null, previous: null, results: [] };

/** Endpoints that return one object rather than a list. */
const UNAVAILABLE = [
  '/api/configuration/organisation-import',
  '/api/requisitions/supplier-invitations',
];

const EMPTY_BOARD_INVITATIONS = {
  invited_only: false, invitations: [],
} satisfies MyBoardInvitations;

const EMPTY_FINANCE_BUDGET = {
  calculation_basis: 'Spent against allocated budget.',
  financial_years: [], campuses: [], departments: [],
  summary: { allocated: '0', committed: '0', spent: '0', remaining: '0' },
  monthly_spend: [], department_budgets: [],
} satisfies FinanceBudgetDashboard;

const EMPTY_REVIEWER_DASHBOARD = {
  department: null,
  total_requests: 0, requests_by_status: {}, requests_by_type: {}, requests: [],
  pending_approvals_count: 0, pending_approvals: [],
  recent_activity: [],
} satisfies ReviewerDashboardResponse;

const EMPTY_ADMIN_WORKSPACE = {
  records: {}, schools: [], changes: [], financial_year: null,
  summary: { organisational_units: 0, allocation: '0', drafts: 0, pending_review: 0 },
  users: [], approval_levels: [], notification_events: [], audit: [],
  current_user_id: 1, open_access: false,
} satisfies AdminWorkspace;

const EMPTY_ADMIN_SUMMARY = {
  system_activity: { available: true, total: 0, change_percent: null, series: [] },
  recent_admin_activity: { available: true, items: [] },
};

export async function mockApi(
  page: Page,
  { roles, permissions = [], name = 'Demo User', overrides = {} }: MockApiOptions,
): Promise<MockApi> {
  const unhandled = new Set<string>();
  // Real sessions include server-assigned workspace IDs alongside display roles.
  const aliases: Record<string, string> = {
    'System Administrator': 'system-admin',
    'Finance Officer': 'finance',
    'Chief Financial Officer': 'cfo',
    'Procurement Manager': 'procurement-officer',
    Approver: 'budget-holder',
  };
  const workspaces = roles.map((role) => aliases[role] ?? role.toLowerCase().replaceAll(' ', '-'));
  const user = { id: '1', email: 'demo.user@greenhill.ac.ug', name, roles, workspaces, permissions };

  const handler = async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/backend/, '');

    if (path.startsWith('/api/auth/session')) {
      return route.fulfill({
        json: roles.length ? { authenticated: true, user } : { authenticated: false, user: null },
      });
    }
    const override = Object.keys(overrides).find((prefix) => path.startsWith(prefix));
    if (override && request.method() === 'GET') return route.fulfill({ json: overrides[override] });
    if (request.method() !== 'GET') {
      return route.fulfill({ status: 403, json: { detail: 'Browser tests cannot change data.' } });
    }
    if (path.startsWith('/api/frontend/dashboard')) return route.fulfill({ json: emptyDashboard });
    if (path === '/api/evaluations/board/my-invitations/') return route.fulfill({ json: EMPTY_BOARD_INVITATIONS });
    if (path === '/api/finance/budget-dashboard/') return route.fulfill({ json: EMPTY_FINANCE_BUDGET });
    if (path === '/api/reviewer/dashboard/') return route.fulfill({ json: EMPTY_REVIEWER_DASHBOARD });
    if (path === '/api/configuration/workspace/') return route.fulfill({ json: EMPTY_ADMIN_WORKSPACE });
    if (path === '/api/admin/dashboard/summary/') return route.fulfill({ json: EMPTY_ADMIN_SUMMARY });
    if (path.startsWith('/api/users/me')) return route.fulfill({ json: {
      username: user.name, full_name: user.name, first_name: user.name, last_name: '', email: user.email, phone: '', photo_url: '',
    } });
    if (path === '/api/suppliers/me/') return route.fulfill({ json: {
      id: 1, status: 'ACTIVE', name, email: user.email, contact_person: '', phone: '', address: '',
      registration_number: '', tax_id: '', city: '', country: '', postal_code: '', website: '', business_type: '',
    } });
    if (path === '/api/requisition-lookups/requester/') return route.fulfill({
      json: { campus: '', department: '', department_name: '', message: 'No requester assignment in this test.' },
    });
    if (path.startsWith('/api/budget-items/')) return route.fulfill({ json: EMPTY_PAGE });
    if (path.startsWith('/api/requisitions/budget-exceptions/')) {
      return route.fulfill({ json: { requests: [], routes: [] } });
    }
    if (path.startsWith('/api/budget-submissions/options/')) {
      return route.fulfill({ json: { schools: [], cost_centers: [], financial_years: [] } });
    }
    // Object (not list) endpoints whose empty shape isn't known here: answer as an unavailable
    // server, so the page uses its own built-in fallback instead of a guessed shape.
    if (UNAVAILABLE.some((prefix) => path.startsWith(prefix))) {
      return route.fulfill({ status: 503, json: { detail: 'Not available in browser tests.' } });
    }

    unhandled.add(path);
    // Paginated requests (?page=) get an empty page; everything else an empty list.
    return route.fulfill({ json: url.searchParams.has('page') ? EMPTY_PAGE : [] });
  };

  // Only real backend addresses: /backend/... (the default API base) or /api/... at the root.
  // A glob like **/api/** would also catch the app's own source files under src/api/.
  await page.route(
    (url) => url.pathname.startsWith('/backend/') || url.pathname.startsWith('/api/'),
    handler,
  );
  return { unhandled };
}

/**
 * Starts the browser's clock at a fixed date so dates on screen, and so the screenshots, are the
 * same on every run. The clock then keeps running: a fully frozen clock stops the app from starting.
 */
export async function freezeTime(page: Page, iso = '2026-11-18T09:00:00+03:00') {
  await page.clock.install({ time: new Date(iso) });
  await page.clock.resume();
}

/** Starts the app in light or dark theme (the app reads this key on load). */
export async function setTheme(page: Page, theme: 'light' | 'dark') {
  await page.addInitScript(
    ({ key, value }) => {
      // Init scripts also run in embedded frames (such as a PDF preview), which have no storage.
      if (window.top !== window || window.location.origin === 'null') return;
      window.localStorage?.setItem(key, value);
    },
    { key: THEME_STORAGE_KEY, value: theme },
  );
}
