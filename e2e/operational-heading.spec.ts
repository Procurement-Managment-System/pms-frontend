import { expect, test } from '@playwright/test';
import { mockApi, setTheme } from './support/mockApi.ts';

const checks = [
  ['System Administrator','/budget-setup'],
  ['System Administrator','/reports'],
  ['System Administrator','/support-and-activity'],
  ['System Administrator','/system-settings'],
  ['System Administrator','/users-and-permissions'],
  ['Supplier','/supplier-requisition-details'],
  ['Supplier','/help-support'],
  ['Procurement Officer','/help-support'],
  ['CFO','/help-support'],
] as const;
for (const [role,path] of checks) {
  test(`${role} ${path} has one visible page heading`,async ({page})=>{
    await page.setViewportSize({width:1366,height:768});
    await setTheme(page,'light');
    await mockApi(page,{roles:[role]});
    await page.goto(path);
    await expect(page.locator('main')).toBeVisible();
    const headings=page.locator('main h1:visible');
    await expect(headings).toHaveCount(1);
    await expect(headings.first()).toBeVisible();
  });
}
