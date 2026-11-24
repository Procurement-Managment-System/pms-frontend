import { expect, test } from '@playwright/test';
import { mockApi, freezeTime } from './support/mockApi.ts';

test.describe.configure({ timeout: 90_000 });

for (const department of [false, true]) {
  test(`${department ? 'Department Head' : 'Requester'} draft Submit opens review, permits edits and confirms actual submission`, async ({
    page,
  }) => {
    const record = {
      id: 101,
      status: 'DRAFT',
      title: 'Saved clinic supplies',
      campus: 'GreenHill Academy',
      department: 7,
      department_name: 'Health',
      category: 'Medical',
      request_type: 'goods',
      request_type_display: 'Goods',
      required_date: null,
      justification: 'Keep the school clinic stocked for the new term.',
      comments: 'Deliver to clinic.',
      is_emergency: false,
      created_at: '2026-11-20T08:00:00Z',
      updated_at: '2026-11-23T08:00:00Z',
      items: [
        {
          id: 1,
          catalogue_item: 7,
          item_name: 'Medical tape',
          notes: 'Clinic supplies',
          quantity: 3,
          unit: 'Each',
        },
      ],
      attachments: [],
    };
    const writes: { method: string; path: string; body: Record<string, unknown> | null }[] = [];
    await page.setViewportSize({ width: 1440, height: 1000 });
    await freezeTime(page, '2026-11-23T09:00:00+03:00');
    await mockApi(page, {
      roles: [department ? 'Department Head' : 'General User'],
      overrides: {
        '/api/requisitions/my/101/': record,
        '/api/requisitions/101/': record,
        '/api/requisitions/my/': [record],
        '/api/requisition-lookups/requester/': {
          campus: 'GreenHill Academy',
          department: 7,
          department_name: 'Health',
          message: '',
        },
      },
    });
    // Only these explicit writes are simulated; every other write is refused by mockApi.
    await page.route(
      (url) =>
        /^\/api\/requisitions\/(my\/)?101\/(submit\/)?$/.test(
          url.pathname.replace(/^\/backend/, ''),
        ),
      async (route) => {
        const request = route.request();
        const path = new URL(request.url()).pathname.replace(/^\/backend/, '');
        if (request.method() === 'GET') return route.fallback();
        writes.push({
          method: request.method(),
          path,
          body: request.postData() ? request.postDataJSON() : null,
        });
        if (request.method() === 'PATCH')
          return route.fulfill({ json: { id: 101, status: 'DRAFT' } });
        if (request.method() === 'POST' && path.endsWith('/submit/')) {
          record.status = 'SUBMITTED';
          return route.fulfill({ json: { id: 101, status: 'SUBMITTED' } });
        }
        return route.fulfill({ status: 403, json: { detail: 'Unexpected test write' } });
      },
    );
    const draftsPath = department ? '/department-head/drafts' : '/drafts';
    await page.goto(draftsPath, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('button', { name: 'Submit draft 101' })).toBeVisible({
      timeout: 20_000,
    });
    await page.getByRole('button', { name: 'Submit draft 101' }).click();
    await expect(page).toHaveURL(/step=review/);
    await expect(page.getByRole('heading', { name: 'Review & Submit', exact: true })).toBeVisible();
    await expect(page.getByText('Saved clinic supplies', { exact: true })).toBeVisible();
    expect(writes).toHaveLength(0);
    // Incomplete drafts must be corrected before either saving or submitting.
    await page.getByRole('button', { name: 'Submit requisition', exact: true }).click();
    const date = page.getByLabel('When do you need this?');
    await expect(date).toHaveAttribute('aria-invalid', 'true');
    expect(writes).toHaveLength(0);
    await date.fill('2026-12-10');
    await page.getByLabel('Requisition title').fill('Reviewed clinic supplies');
    await page.getByRole('button', { name: 'Review & Submit', exact: true }).click();
    await expect(page.getByText('Reviewed clinic supplies', { exact: true })).toBeVisible();
    await page.screenshot({
      path: test.info().outputPath('draft-review.png'),
      animations: 'disabled',
    });
    await page.getByRole('button', { name: 'Submit requisition', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Requisition submitted' })).toBeVisible();
    expect(writes.map(({ method }) => method)).toEqual(['PATCH', 'POST']);
    expect(writes[0].body?.title).toBe('Reviewed clinic supplies');
    expect(writes[1].path).toBe(`/api/requisitions/${department ? 'my/' : ''}101/submit/`);
    await page.screenshot({
      path: test.info().outputPath('submission-confirmation.png'),
      animations: 'disabled',
    });
    await page.getByRole('button', { name: 'Back to requests', exact: true }).click();
    await expect(page.locator('.request-list-page')).toBeVisible();
    await expect(page.getByRole('button', { name: 'View request REQ-0101' })).toBeVisible();
  });
}
