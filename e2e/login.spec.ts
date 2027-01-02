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
      user: { id: 1, name: 'Finance user', email: '', roles: ['Finance'], workspaces: ['finance'] },
    } }),
  );
  await page.route('**/api/finance/review/**', (route) =>
    route.fulfill({ status: 401, json: { detail: 'Authentication credentials were not provided.' } }),
  );

  await page.goto('/request-review');

  await expect(page.getByRole('alert')).toHaveText('Your session ended. Sign in again.');
  await expect(page.getByLabel('Email address or username')).toBeVisible();
});

test('an expired staff session stops at sign-in and only opens Auth on request', async ({ page }) => {
  await page.route('**/api/auth/session/', (route) => route.fulfill({
    json: {
      authenticated: true,
      ssoEnabled: true,
      user: { id: '1', name: 'Finance user', email: '', roles: ['Finance'], workspaces: ['finance'] },
    },
  }));
  await page.route('**/api/finance/review/**', (route) =>
    route.fulfill({ status: 401, json: { detail: 'Authentication credentials were not provided.' } }),
  );
  await page.route('**/api/auth/sso/login/', (route) => {
    expect(route.request().isNavigationRequest()).toBeTruthy();
    return route.fulfill({ contentType: 'text/html', body: '<h1>GreenHill Auth</h1>' });
  });

  await page.goto('/request-review');
  await expect(page.getByRole('heading', { name: 'Sign in to PMS' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveText('Your session ended. Sign in again.');
  await page.getByRole('link', { name: 'Continue to GreenHill Auth' }).click();
  await expect(page.getByRole('heading', { name: 'GreenHill Auth' })).toBeVisible();
  await expect(page.getByLabel('Email address or username')).toHaveCount(0);
});

test('an open PMS tab rechecks an expired session without a reload', async ({ page }) => {
  let active = true;
  await page.clock.install();
  await page.route('**/api/auth/session/', (route) => route.fulfill({
    json: {
      authenticated: active,
      ssoEnabled: true,
      user: active ? { id: '1', name: 'Linked staff user', email: '', roles: [] } : null,
    },
  }));
  await page.route('**/api/auth/sso/login/', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<h1>GreenHill Auth</h1>' }),
  );

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Account access not configured' })).toBeVisible();
  active = false;
  await page.clock.fastForward(61_000);
  await expect(page.getByRole('heading', { name: 'Sign in to PMS' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveText('Your session ended. Sign in again.');
});

test('GreenHill browser sign-in survives a reload and signs out through central Auth', async ({ page, baseURL }) => {
  let authenticated = false;
  const navigations: string[] = [];
  const authHost = 'https://greenhill-auth.example.test';
  const logoutUrl = authHost + '/auth/logout-redirect/';
  const callbackUrl = new URL('/backend/api/auth/callback/', baseURL).href;
  const returnUrl = new URL('/signed-out', baseURL).href;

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
  await page.getByRole('link', { name: 'Continue to GreenHill Auth' }).click();
  const accessHeading = page.getByRole('heading', { name: 'Account access not configured' });
  await expect(accessHeading).toBeVisible();
  await page.reload();
  await expect(accessHeading).toBeVisible();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByRole('link', { name: 'Continue to GreenHill Auth' })).toBeVisible();
  expect(navigations).toEqual(['PMS login', 'GreenHill authorization', 'PMS logout', 'GreenHill logout']);
});

test('supplier sign-in stays on PMS when staff SSO is enabled', async ({ page }) => {
  await page.route('**/api/auth/session/', (route) =>
    route.fulfill({ json: { authenticated: false, user: null, ssoEnabled: true } }),
  );
  await page.goto('/supplier/sign-in');
  await expect(page.getByRole('button', { name: 'Sign in to supplier portal' })).toBeVisible();
});

test('a private supplier RFQ link sends the supplier to sign-in, then the dashboard opens the RFQ', async ({ page }) => {
  const token = 'private-rfq-invitation-token';
  let authenticated = false;
  const supplier = {
    id: '1', name: 'Example Supplier', email: 'supplier@example.test',
    roles: ['Supplier'], workspaces: ['supplier'], permissions: [],
  };
  const rfq = {
    invitation_id: 42, reference: 'RFQ-000042', title: 'Classroom desks', kind: 'RFQ',
    closing_at: '2027-12-03T12:00:00+03:00', effective_status: 'PUBLISHED',
    quote_status: null, items: [{ name: 'Student desk', quantity: 20, unit: 'each' }], lots: [], attachments: [],
  };
  await page.route('**/api/auth/session/', (route) => route.fulfill({
    json: { authenticated, user: authenticated ? supplier : null, ssoEnabled: true },
  }));
  await page.route('**/api/auth/login/', async (route) => {
    expect(route.request().postDataJSON()).toEqual({ identifier: 'supplier@example.test', password: 'correct-password' });
    authenticated = true;
    return route.fulfill({ json: { authenticated: true, user: supplier } });
  });
  await page.route('**/api/suppliers/me/', (route) => route.fulfill({ json: {
    id: 5, name: 'Example Supplier', status: 'ACTIVE', registration_number: '', tax_id: '',
    business_type: '', contact_person: 'Example Contact', email: 'supplier@example.test', phone: '', address: '',
  } }));
  await page.route('**/api/suppliers/me/documents/', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/suppliers/me/rfqs/42/', (route) => route.fulfill({ json: rfq }));
  await page.route((url) => url.pathname.endsWith('/api/suppliers/me/rfqs/'), (route) => route.fulfill({ json: [rfq] }));
  await page.route('**/api/suppliers/me/quotations/', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/suppliers/me/awards/', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/suppliers/me/purchase-orders/**', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/notifications/**', (route) => route.fulfill({ json: [] }));

  await page.goto(`/supplier/sign-in?supplierInvitation=${token}`);
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.getByLabel('Supplier email address or username')).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`supplierInvitation=${token}`));
  await page.getByLabel('Supplier email address or username').fill('supplier@example.test');
  await page.getByLabel('Password', { exact: true }).fill('correct-password');
  await page.getByRole('button', { name: 'Sign in to supplier portal' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: 'Opportunities' })).toBeVisible();
  await expect(page.getByText('RFQ-000042')).toBeVisible();
  await page.getByRole('button', { name: 'View RFQ-000042' }).click();
  await expect(page.getByRole('heading', { name: /RFQ.*RFQ-000042/ })).toBeVisible();
});

test('legacy root supplier invitation links now open the supplier sign-in page', async ({ page }) => {
  await page.route('**/api/auth/session/', (route) =>
    route.fulfill({ json: { authenticated: false, user: null, ssoEnabled: true } }),
  );
  await page.goto('/?supplierInvitation=legacy-invitation-token');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.getByLabel('Supplier email address or username')).toBeVisible();
  await expect(page).toHaveURL(/supplierInvitation=legacy-invitation-token/);
});


test('a rejected SSO callback remains on the sign-in screen after refresh', async ({ page, baseURL }) => {
  let attempts = 0;
  await page.route('**/api/auth/session/', (route) =>
    route.fulfill({ json: { authenticated: false, user: null, ssoEnabled: true } }),
  );
  await page.route('**/api/auth/sso/login/', (route) => {
    attempts++;
    return route.fulfill({ status: 302, headers: { location: new URL('/?ssoError=verification_failed', baseURL).href } });
  });
  await page.goto('/?ssoError=verification_failed');
  await expect(page.getByRole('alert')).toContainText('could not be verified');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Sign in to PMS' })).toBeVisible();
  expect(attempts).toBe(0);
  await page.getByRole('link', { name: 'Continue to GreenHill Auth' }).click();
  await expect(page.getByRole('alert')).toContainText('could not be verified');
  expect(attempts).toBe(1);
});


test('a hung initial session request offers a bounded retry', async ({ page }) => {
  await page.clock.install();
  let requested = false;
  let releaseFirst!: () => void;
  const firstResponse = new Promise<void>(resolve => { releaseFirst = resolve; });
  await page.route('**/api/auth/session/', async (route) => {
    if (requested) return route.fulfill({ json: { authenticated: false, user: null, ssoEnabled: true } });
    requested = true;
    await firstResponse;
    await route.abort().catch(() => {});
  });
  await page.goto('/');
  await expect(page.getByRole('status')).toContainText('Opening PMS');
  await expect.poll(() => requested).toBe(true);
  await page.clock.fastForward(13_000);
  await expect(page.getByRole('alert')).toContainText('could not check your session');
  releaseFirst();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in to PMS' })).toBeVisible();
});

test('session outage pauses the workspace and retries without losing input', async ({ page }) => {
  await page.clock.install();
  let outage = false;
  await page.route('**/api/**', route => route.fulfill({ json: [] }));
  await page.route('**/api/auth/session/', route => outage
    ? route.fulfill({ status: 503, json: { detail: 'Unavailable' } })
    : route.fulfill({ json: {
      authenticated: true,
      user: { id: '1', name: 'Finance user', email: '', roles: ['Finance'], workspaces: ['finance'] },
    } }));
  await page.goto('/');
  const input = page.getByRole('searchbox', { name: 'Find a page' }).first();
  await input.fill('budget');
  outage = true;
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  const pause = page.getByRole('dialog', { name: /Reconnecting to PMS/ });
  await expect(pause).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(pause).toBeVisible();
  outage = false;
  await page.clock.fastForward(5100);
  await expect(pause).toHaveCount(0);
  await expect(input).toHaveValue('budget');
});
