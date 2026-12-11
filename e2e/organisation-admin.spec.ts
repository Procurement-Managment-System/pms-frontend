import { expect, test } from '@playwright/test';
import { mockApi, setTheme } from './support/mockApi.ts';

const structure = '/api/organisation-structure/';
const workspace = {
  records: {
    'Schools & departments': [
      { id: 'campus:1', name: 'Kibuli Primary', status: 'Active', details: { physical_campus: 7 } },
      {
        id: 'campus:2',
        name: 'Buwaate Primary',
        status: 'Active',
        details: { physical_campus: 8 },
      },
    ],
  },
  schools: [
    {
      id: 'campus:1',
      record_id: 'campus:1',
      code: 'KIB-PRI',
      name: 'Kibuli Primary',
      address: 'Kibuli',
      departments: [],
    },
    {
      id: 'campus:2',
      record_id: 'campus:2',
      code: 'BUW-PRI',
      name: 'Buwaate Primary',
      address: 'Buwaate',
      departments: [],
    },
  ],
  changes: [],
  financial_year: null,
  summary: { organisational_units: 2, allocation: '0', drafts: 0, pending_review: 0 },
  users: [],
  approval_levels: [],
  notification_events: [],
  audit: [],
  current_user_id: 1,
  open_access: false,
};

test('System Admin configures campus records and reviewer categories from overlay editors', async ({
  page,
}, testInfo) => {
  await setTheme(page, 'light');
  await mockApi(page, {
    roles: ['System Administrator'],
    overrides: {
      '/api/configuration/workspace/': workspace,
      [structure + 'physical-campuses/']: [
        { id: 7, name: 'Kibuli Campus' },
        { id: 8, name: 'Buwaate Campus' },
      ],
      [structure + 'sections/']: [{ id: 4, name: 'Lower Primary', school: 1, parent: null }],
      [structure + 'schools/1/approvers/']: { academic_approver: 9, non_academic_approver: null },
      [structure + 'shops/3/approvers/']: { services_approver: 9 },
      [structure + 'schools/']: [
        { id: 1, name: 'Kibuli Primary', academic_approver_name: 'Jamie N.' },
      ],
      [structure + 'shops/']: [
        { id: 3, name: 'Uniform Shop', physical_campus: 7, services_approver_name: 'Jamie N.' },
        { id: 5, name: 'Book Shop', physical_campus: 8 },
      ],
      [structure + 'shared-departments/']: [
        {
          id: 5,
          name: 'IT',
          code: 'DEP-0005',
          head: 9,
          head_name: 'Jamie N.',
          reviewer_staff: [9],
          reviewer_names: { 9: 'Jamie N.' },
        },
      ],
      [structure + 'department-reviewer-candidates/']: [{ id: 9, name: 'Jamie N.' }],
      [structure + 'reviewer-categories/']: [
        {
          id: 6,
          name: 'IT and software',
          department: 5,
          reviewers: [9],
          reviewer_names: { 9: 'Jamie N.' },
        },
      ],
      [structure + 'reviewer-candidates/']: [{ id: 9, name: 'Jamie N.' }],
      [structure + 'approver-candidates/']: [{ id: 9, name: 'Jamie N.' }],
      '/api/requisition-lookups/departments/': [{ id: 5, name: 'IT' }],
    },
  });
  await page.goto('/organisations');
  await page.getByRole('combobox', { name: 'Campus', exact: true }).selectOption('7');
  await expect(page.getByRole('row', { name: /Kibuli Primary/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /Uniform Shop/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /Buwaate Primary|Book Shop/ })).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('campuses.png') });

  await page.getByRole('button', { name: 'Add campus' }).click();
  await expect(
    page.getByRole('dialog', { name: 'Add campus' }).getByLabel('Campus name'),
  ).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('add-campus.png') });
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Manage sections for Kibuli Primary' }).click();
  await expect(page.getByRole('dialog').getByText('Lower Primary')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('sections.png') });
  await page.getByRole('button', { name: 'Done', exact: true }).click();

  for (const [name, label] of [
    ['Kibuli Primary', 'Academic approver'],
    ['Uniform Shop', 'Shop services approver'],
  ]) {
    await page.getByRole('button', { name: `Manage approvers for ${name}` }).click();
    await expect(
      page
        .getByRole('dialog', { name: 'Manage approvers' })
        .getByRole('combobox', { name: label, exact: true }),
    ).toHaveValue('9');
    await expect(page.getByRole('button', { name: 'Save approvers' })).toBeEnabled();
    await page.screenshot({
      path: testInfo.outputPath(
        name === 'Uniform Shop' ? 'shop-approvers.png' : 'school-approvers.png',
      ),
    });
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  }
  await page.getByRole('tab', { name: 'Shared departments' }).click();
  await page.getByRole('button', { name: 'Edit shared department IT' }).click();
  await expect(
    page
      .getByRole('dialog', { name: 'Edit shared department' })
      .getByRole('combobox', { name: 'Department head', exact: true }),
  ).toHaveValue('9');
  await expect(page.getByRole('button', { name: 'Save department' })).toBeEnabled();
  await page.screenshot({ path: testInfo.outputPath('department.png') });
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();

  const sidebar = page.getByRole('navigation', { name: 'Workspace navigation' });
  await sidebar.getByRole('button', { name: 'Procurement', exact: true }).click();
  await sidebar.getByRole('button', { name: 'Catalogue & categories' }).click();
  await page.getByRole('tab', { name: 'Reviewer categories' }).click();
  await expect(page.getByRole('row', { name: /IT and software.*Jamie N/ })).toBeVisible();
  await page.getByRole('button', { name: 'Edit IT and software' }).click();
  const drawer = page.getByRole('dialog', { name: 'Edit reviewer category' });
  await expect(
    drawer.getByText(/Everyone with the Reviewer role in this shared department can review this category\./),
  ).toBeVisible();
  await expect(drawer.getByRole('button', { name: 'Save category' })).toBeEnabled();
  await page.screenshot({ path: testInfo.outputPath('reviewer-drawer.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(drawer.getByRole('button', { name: 'Save category' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('reviewer-drawer-mobile.png') });
});
