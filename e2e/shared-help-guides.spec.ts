import { expect, test } from '@playwright/test';
import { roleProfiles } from '../src/access/roleProfiles.ts';
import { mockApi } from './support/mockApi.ts';
for(const role of Object.values(roleProfiles)){
  test(`${role.label} has its own Help guide and screenshot`,async({page})=>{
    await mockApi(page,{roles:[role.label]});
    await page.goto(role.id==='reviewer'?'/reviewer/help-support':'/help-support');
    await expect(page.getByRole('heading',{name:'Help',exact:true})).toBeVisible();
    const guide=page.locator('.help-guide-page');
    await expect(guide.locator('ol li')).toHaveCount(3);
    await expect(guide.getByRole('button',{name:'Contact administrator'})).toBeVisible();
    const picture=guide.locator('img');
    await expect(picture).toBeVisible();
    await expect.poll(()=>picture.evaluate((image: HTMLImageElement)=>image.naturalWidth)).toBeGreaterThan(0);
  });
}
