import { expect, test } from '@playwright/test';
import { mockApi, freezeTime, setTheme } from './support/mockApi.ts';

for (const theme of ['light', 'dark'] as const) {
  test(`Catalogue submit confirms request and explains missing staff (${theme})`, async ({ page }) => {
    await setTheme(page, theme);
    await freezeTime(page, '2026-11-23T09:00:00+03:00');
    const warning = 'No reviewer other than you can review ICT yet. The request waits until one is assigned.';
    const record = {
      id: 101, status: 'DRAFT', routing_mode: 'catalogue',
      title: 'IT supplies for class', campus: 'GreenHill Academy', school: 8, classification: 'academic', department: null,
      category: 'Stationery', request_type: 'goods', request_type_display: 'Goods',
      required_date: '2026-12-10', justification: 'Stock the classrooms.', comments: '',
      is_emergency: false, is_non_catalogue: false,
      created_at: '2026-11-20T08:00:00Z', updated_at: '2026-11-23T08:00:00Z',
      items: [{ id: 1, catalogue_item: 7, item_name: 'Paper', notes: 'For class', purpose: 'Stock the classrooms', quantity: 3, unit: 'Each' }],
      attachments: [],
    };
    const sequence: string[] = [];
    await mockApi(page, {
      roles: ['General User'],
      overrides: {
        '/api/requisitions/101/': record,
        '/api/requisitions/my/101/': record,
        '/api/requisitions/my/': [record],
        '/api/requisition-lookups/requester/': {
          routing_mode: 'catalogue', campus: record.campus, school: 8, department: '', department_name: '', message: '',
          assignments: [{ campus: record.campus, school: 8, department: '', department_name: '', section: null, shop: null }],
        },
      },
    });
    // No live writes: only these local fixture requests can be mutated.
    await page.route((url) => /^\/api\/requisitions\/(my\/)?101\/(routing-preview\/|submit\/)?$/.test(url.pathname.replace(/^\/backend/, '')), async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (request.method() === 'GET' && path.endsWith('/routing-preview/')) {
        sequence.push('preview');
        return route.fulfill({ json: { ready: true, issues: [], setup_issues: [], warnings: [warning] } });
      }
      if (request.method() === 'PATCH') {
        sequence.push('save');
        return route.fulfill({ json: { id: 101, status: 'DRAFT', routing_mode: 'catalogue' } });
      }
      if (request.method() === 'POST' && path.endsWith('/submit/')) {
        sequence.push('submit');
        record.status = 'SUBMITTED';
        return route.fulfill({ json: { id: 101, status: 'SUBMITTED', routing_mode: 'catalogue' } });
      }
      return route.fallback();
    });
    await page.goto('/drafts');
    await page.getByRole('button', { name: 'Submit draft 101' }).click();
    await expect(page.getByRole('heading', { name: 'Review & Submit', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Submit requisition', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Requisition submitted' })).toBeFocused();
    await expect(page.locator('.requisition-success-icon')).toBeInViewport({ ratio: 1 });
    await expect(page.getByText('Awaiting assignment')).toBeVisible();
    await expect(page.getByText(warning)).not.toBeVisible();
    expect(sequence).toEqual(['save', 'preview', 'submit']);
    await page.screenshot({ path: test.info().outputPath('submitted-with-staffing-warning.png'), animations: 'disabled' });
  });
}
