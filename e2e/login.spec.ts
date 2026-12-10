import { expect, test } from '@playwright/test';

test('login page renders the sign-in form when there is no session', async ({ page }) => {
  await page.route('**/api/auth/session/', (route) =>
    route.fulfill({ json: { authenticated: false, user: null } }),
  );
  await page.goto('/');

  await expect(page.getByLabel('Email address or username')).toBeVisible();
  await expect(page.getByLabel('Password', { exact: true })).toBeVisible();
});

test('an expired session returns a Finance user to sign-in with a message', async ({ page }) => {
  await page.route('**/api/auth/session/', (route) =>
    route.fulfill({ json: {
      authenticated: true,
      user: { id: 1, name: 'Finance user', email: '', roles: ['Finance'] },
    } }),
  );
  await page.route('**/api/finance/review/**', (route) =>
    route.fulfill({ status: 401, json: { detail: 'Authentication credentials were not provided.' } }),
  );

  await page.goto('/request-review');

  await expect(page.getByRole('alert')).toHaveText('Your session ended. Sign in again.');
  await expect(page.getByLabel('Email address or username')).toBeVisible();
});

test('GreenHill browser sign-in survives a reload and signs out through central Auth', async ({ page, baseURL }) => {
  let authenticated = false;
  const navigations: string[] = [];
  const authHost = 'https://greenhill-auth.example.test';
  const logoutUrl = authHost + '/auth/logout-redirect/';
  const callbackUrl = new URL('/backend/api/auth/callback/', baseURL).href;
  const returnUrl = new URL('/', baseURL).href;

  await page.route('**/api/auth/session/', (route) => route.fulfill({
    json: {
      authenticated,
      ssoEnabled: true,
      authMethod: authenticated ? 'greenhill' : null,
      csrfToken: 'test-csrf',
      user: authenticated ? { id: '1', name: 'Linked staff user', email: 'staff@example.test', roles: [] } : null,
    },
  }));
  await page.route('**/api/auth/sso/login/', (route) => {
    expect(route.request().isNavigationRequest()).toBeTruthy();
    navigations.push('PMS login');
    return route.fulfill({
      contentType: 'text/html',
      body: `<script>location.replace(${JSON.stringify(authHost + '/authorize/')})</script>`,
    });
  });
  await page.route(authHost + '/authorize/', (route) => {
    navigations.push('GreenHill authorization');
    return route.fulfill({
      contentType: 'text/html',
      body: `<script>location.replace(${JSON.stringify(callbackUrl)})</script>`,
    });
  });
  await page.route('**/api/auth/callback/', (route) => {
    authenticated = true;
    return route.fulfill({ status: 302, headers: { location: '/' } });
  });
  await page.route('**/api/auth/logout/', (route) => {
    expect(route.request().method()).toBe('POST');
    expect(route.request().headers()['x-csrftoken']).toBe('test-csrf');
    navigations.push('PMS logout');
    authenticated = false;
    return route.fulfill({ json: { authenticated, redirectTo: logoutUrl } });
  });
  await page.route(logoutUrl, (route) => {
    expect(route.request().isNavigationRequest()).toBeTruthy();
    navigations.push('GreenHill logout');
    return route.fulfill({ status: 302, headers: { location: returnUrl } });
  });

  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Sign in as a supplier' })).toBeVisible();
  await page.getByRole('link', { name: 'Sign in with GreenHill' }).click();
  const accessHeading = page.getByRole('heading', { name: 'Account access not configured' });
  await expect(accessHeading).toBeVisible();
  await page.reload();
  await expect(accessHeading).toBeVisible();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByRole('link', { name: 'Sign in with GreenHill' })).toBeVisible();
  expect(navigations).toEqual(['PMS login', 'GreenHill authorization', 'PMS logout', 'GreenHill logout']);
});
