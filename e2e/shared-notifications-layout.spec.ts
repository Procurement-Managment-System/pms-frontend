import { expect, test } from '@playwright/test';
import { mockApi, setTheme } from './support/mockApi.ts';

const item={id: 21,event:'general',title:'Demo workflow update',message:'A sample request has changed.',related_type:'',related_id:'',is_read:false,created_at:'2026-11-24T10:00:00Z'};
for (const [role,path] of [['General User','/notifications'],['Reviewer','/reviewer/notifications'],['Store Manager','/notifications'],['Supplier','/notifications']] as const) {
  for(const theme of ['light','dark'] as const) {
    test(`${role} uses one shared notification feed in ${theme}`,async({page})=>{
      await mockApi(page,{roles:[role],overrides:{'/api/notifications/':[item]}});
      await setTheme(page,theme);
      await page.setViewportSize({width:390,height:844});
      await page.goto(path);
      await expect(page.getByRole('heading',{name:'Notifications',exact:true})).toBeVisible();
      await expect(page.locator('.notification-workspace .notification-feed-row')).toHaveCount(1);
      await expect(page.getByText(item.title,{exact:true})).toHaveCount(1);
      await expect(page.getByText('Assigned approvals',{exact:true})).toHaveCount(0);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
    });
  }
}
