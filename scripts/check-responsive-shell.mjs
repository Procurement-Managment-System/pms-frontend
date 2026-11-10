import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { roleProfiles } from '../src/access/roleProfiles.ts';

const debug = process.env.DASHBOARD_DEBUG_URL || 'http://127.0.0.1:9334';
const app = process.env.DASHBOARD_BASE_URL || 'http://127.0.0.1:5176';
const target = await fetch(debug + '/json/new?about:blank', { method: 'PUT', signal: AbortSignal.timeout(10_000) }).then(r => r.json());
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
let seq = 0;
const pending = new Map();
ws.onmessage = ({ data }) => {
  const message = JSON.parse(data);
  const callback = pending.get(message.id);
  if (callback) {
    pending.delete(message.id);
    if (message.error) {
      callback.reject(message.error);
    } else {
      callback.resolve(message.result);
    }
  }
};
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    const timeout = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`Browser did not respond to ${method} within 30 seconds`));
    }, 30_000);
    pending.set(id, {
      resolve: result => { clearTimeout(timeout); resolve(result); },
      reject: error => { clearTimeout(timeout); reject(error); },
    });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
async function settle() { await new Promise(r => setTimeout(r, 800)); }
await send('Page.enable');
await mkdir('node_modules/.tmp', { recursive: true });
const reports = [];
const pageReports = [];
const roles = process.argv.slice(2);
const roleList = roles.length ? roles : ['system-admin', 'general-user', 'procurement-officer', 'store-manager', 'budget-holder', 'finance', 'cfo', 'department-head'];
const widths = (process.env.RESPONSIVE_WIDTHS || '320,375,768,960,1024,1280,1600').split(',').map(Number);
for (const width of widths) {
  await send('Emulation.setDeviceMetricsOverride', { width, height: Number(process.env.RESPONSIVE_HEIGHT || 900), deviceScaleFactor: 1, mobile: false });
  for (const role of roleList) {
    await send('Page.navigate', { url: app + '/?previewRole=' + role });
    let ready = false;
    for (let i = 0; i < 100; i++) {
      ready = await evaluate('Boolean(document.querySelector(".sidebar-collapse-control"))');
      if (ready) break;
      await new Promise(r => setTimeout(r, 200));
    }
    assert.ok(ready, role + ' mounted');
    assert.equal(await evaluate('document.querySelector(".header-role-preview select")?.value'), role, 'Requested role preview is active; run the Vite development server');
    await evaluate('Promise.race([document.fonts.ready.then(()=>true),new Promise(resolve=>setTimeout(resolve,5000))])');
    await settle();
    if (width === widths[0]) {
      const metrics = { height: Number(process.env.RESPONSIVE_HEIGHT || 900), deviceScaleFactor: 1, mobile: false };
      await send('Emulation.setDeviceMetricsOverride', { ...metrics, width: 1600 });
      await settle();
      if (await evaluate('document.querySelector(".app-sidebar").dataset.collapsed === "true"')) {
        await evaluate('document.querySelector(".sidebar-collapse-control").click()');
        await settle();
      }
      await send('Emulation.setDeviceMetricsOverride', { ...metrics, width: 1599 });
      await settle();
      assert.equal(await evaluate('document.querySelector(".app-sidebar").dataset.collapsed'), 'true', role + ' navigation collapses first when the screen narrows');
      assert.ok(await evaluate(`(()=>{const layout=document.querySelector('.non-approver-dashboard .dashboard-layout');return !layout||getComputedStyle(layout).gridTemplateColumns.split(' ').length===4})()`), role + ' desktop dashboard layout remains intact after automatic sidebar collapse');
      await send('Emulation.setDeviceMetricsOverride', { ...metrics, width: 1600 });
      await settle();
      assert.equal(await evaluate('document.querySelector(".app-sidebar").dataset.collapsed'), 'false', role + ' wider screens restore the saved expanded preference');
      await send('Emulation.setDeviceMetricsOverride', { ...metrics, width });
      await settle();
    }
    if (await evaluate('document.querySelector(".app-sidebar").dataset.collapsed === "true"')) {
      await evaluate('document.querySelector(".sidebar-collapse-control").click()');
      await settle();
    }
    if (width < 1024) {
      assert.ok(await evaluate('(()=>{const b=document.querySelector(".sidebar-menu-button");return !!b&&getComputedStyle(b).display!=="none"})()'), role + ' mobile menu available');
      await evaluate('document.querySelector(".sidebar-menu-button").click()');
      await settle();
      assert.equal(await evaluate('Math.round(document.querySelector(".app-sidebar").getBoundingClientRect().left)'), 0, role + ' mobile drawer opens');
      await evaluate('window.dispatchEvent(new KeyboardEvent("keydown", {key:"Escape"}))');
      await settle();
      assert.ok(await evaluate('document.querySelector(".app-sidebar").getBoundingClientRect().right <= 1'), role + ' Escape closes the mobile drawer');
      await evaluate('document.querySelector(".sidebar-menu-button").click()');
      await settle();
    }
    const before = await evaluate('({sidebar:document.querySelector(".app-sidebar").getBoundingClientRect().width, main:document.querySelector("main").getBoundingClientRect().width})');
    await evaluate('document.querySelector(".sidebar-collapse-control").click()');
    await settle();
    assert.equal(await evaluate('document.querySelector(".app-sidebar").getBoundingClientRect().width'), 72, role + ' collapses to icon rail');
    assert.equal(await evaluate('document.querySelector(".sidebar-collapse-control").getAttribute("aria-expanded")'), 'false');
    assert.ok(await evaluate('Array.from(document.querySelectorAll(".app-sidebar .nav-item")).filter(b=>getComputedStyle(b).display!=="none").every(b=>b.title.length>0)'), role + ' icons retain labels');
    if (width >= 1024) assert.ok(await evaluate('document.querySelector("main").getBoundingClientRect().width') > before.main, role + ' content gains space');
    const collapsedShot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    await writeFile(`node_modules/.tmp/responsive-collapsed-${role}-${width}.png`, Buffer.from(collapsedShot.data, 'base64'));
    if (width === 1280) {
      await send('Page.reload');
      for (let i = 0; i < 100; i++) {
        if (await evaluate('Boolean(document.querySelector(".sidebar-collapse-control"))')) break;
        await new Promise(r => setTimeout(r, 200));
      }
      await settle();
      assert.equal(await evaluate('document.querySelector(".app-sidebar").getBoundingClientRect().width'), 72, role + ' collapsed preference survives reload');
    }
    await evaluate('document.querySelector(".sidebar-collapse-control").click()');
    await settle();
    assert.equal(await evaluate('document.querySelector(".app-sidebar").getBoundingClientRect().width'), before.sidebar, role + ' expands again');
    if (Number(process.env.RESPONSIVE_HEIGHT || 900) <= 600) {
      assert.ok(await evaluate(`(()=>{const sidebar=document.querySelector('.app-sidebar');sidebar.scrollTop=sidebar.scrollHeight;const controls=[...sidebar.querySelectorAll('button')].filter(e=>e.getBoundingClientRect().width>0);const last=controls.at(-1);const reachable=!last||last.getBoundingClientRect().bottom<=innerHeight+1;sidebar.scrollTop=0;return reachable})()`), role + ' sidebar footer remains reachable in a short window');
    }
    if (width < 1024) {
      await evaluate('document.querySelector(".sidebar-backdrop").click()');
      await settle();
      assert.ok(await evaluate('document.querySelector(".app-sidebar").getBoundingClientRect().right <= 1'), role + ' mobile drawer closes');
    }
    const report = await evaluate(`(()=>({width:innerWidth,pageWidth:document.documentElement.scrollWidth,mainWidth:document.querySelector('main').clientWidth,mainScroll:document.querySelector('main').scrollWidth,header:[...document.querySelectorAll('.topbar,.top-actions,.header-role-preview,.sidebar-menu-button,.department-head-header')].map(e=>({classes:e.className,display:getComputedStyle(e).display,gridColumn:getComputedStyle(e).gridColumn,gridRow:getComputedStyle(e).gridRow,left:e.getBoundingClientRect().left,right:e.getBoundingClientRect().right,height:e.getBoundingClientRect().height})),overflow:[...document.querySelectorAll('main *')].filter(e=>{const r=e.getBoundingClientRect(),m=document.querySelector('main');return r.width>0&&r.right>m.getBoundingClientRect().left+m.clientWidth+1&&getComputedStyle(e).position!=='fixed'&&!e.closest('.app-sidebar')}).slice(0,8).map(e=>({tag:e.tagName,classes:e.className,text:e.textContent?.slice(0,70),parent:e.parentElement?.className,right:Math.round(e.getBoundingClientRect().right)}))}))()`);
    reports.push({ role, ...report });
    if (report.mainScroll > report.mainWidth + 1) console.log('DETAIL ' + JSON.stringify({role,...report}));
    assert.ok(report.header.every(h => h.height === 0 || h.right <= width + 1), role + ' header stays within the viewport at ' + width);
    assert.ok(report.mainScroll <= report.mainWidth + 8 || report.overflow.length === 0, role + ' main content has no horizontal page scroll at ' + width);
    const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    await writeFile(`node_modules/.tmp/responsive-${role}-${width}.png`, Buffer.from(shot.data, 'base64'));
    assert.ok(await evaluate(`(()=>{const calendar=document.querySelector('.non-approver-dashboard .calendar-grid');if(!calendar)return true;const days=[...calendar.querySelectorAll('.weekday')].map(e=>e.getBoundingClientRect());return days.every((d,i)=>d.width>=29&&(!i||d.left>=days[i-1].right-1))})()`), role + ' calendar weekdays have room without overlapping');
    console.log(`PASS ${role} at ${width}px: collapse, expand, labels, viewport fit, and ${width < 1024 ? 'mobile drawer' : 'content resizing'}`);
    if (process.env.CHECK_ALL_PAGES === 'true') {
      const departmentRoutes = ['/department-head', '/department-head/purchase-requests', '/department-head/approvals', '/budgets', '/department-head/reports', '/department-head/profile', '/department-head/notifications', '/department-head/help-support', '/department-head/technical-specifications', '/department-head/item-categorization', '/department-head/drafts', '/department-head/create-request'];
      const pages = role === 'department-head' ? departmentRoutes : roleProfiles[role].pages.filter(p => p !== 'Log out' && p !== 'Coming soon');
      for (const page of pages.filter(p => !process.env.RESPONSIVE_PAGES || process.env.RESPONSIVE_PAGES.split('|').includes(p))) {
        await evaluate(role === 'department-head'
          ? `history.pushState({},'',${JSON.stringify(page + '?previewRole=' + role)});window.dispatchEvent(new PopStateEvent('popstate'))`
          : `history.pushState({appPage:${JSON.stringify(page)}},'');window.dispatchEvent(new PopStateEvent('popstate'))`);
        await settle();
        for (const collapsed of [false, true]) {
          if (await evaluate(`document.querySelector('.app-sidebar').dataset.collapsed !== '${collapsed}'`)) {
            await evaluate('document.querySelector(".sidebar-collapse-control").click()');
            await settle();
          }
          const measurement = await evaluate(`(()=>{const m=document.querySelector('main');return {pageWidth:document.documentElement.scrollWidth,mainWidth:m?.clientWidth,mainScroll:m?.scrollWidth,heading:m?.querySelector('h1,h2')?.textContent,overflow:[...document.querySelectorAll('main *')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>innerWidth+1&&!e.closest('table,.overflow-x-auto,.overview-table-scroll')}).slice(0,5).map(e=>({tag:e.tagName,classes:e.className,text:e.textContent?.slice(0,70),parent:e.parentElement?.className,right:Math.round(e.getBoundingClientRect().right)}))}})()`);
          pageReports.push({ role, page, width, collapsed, ...measurement });
          if (measurement.pageWidth > width + 1 || (measurement.mainScroll > measurement.mainWidth + 8 && measurement.overflow.length > 0)) {
            console.log('OVERFLOW ' + JSON.stringify(pageReports.at(-1)));
            const pageShot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
            await writeFile(`node_modules/.tmp/overflow-${role}-${page.replaceAll(/[^a-z0-9]/gi, '_')}-${width}-${collapsed}.png`, Buffer.from(pageShot.data, 'base64'));
          }
        }
      }
    }
  }
}
await writeFile('node_modules/.tmp/responsive-shell-report.json', JSON.stringify(reports, null, 2));
if (pageReports.length) await writeFile('node_modules/.tmp/responsive-pages-report.json', JSON.stringify(pageReports, null, 2));
ws.send(JSON.stringify({ id: ++seq, method: 'Page.close' }));
ws.close();
assert.ok(reports.every(r => r.pageWidth <= r.width + 1), 'Pages fit the viewport; inspect responsive-shell-report.json for overflows');
assert.ok(pageReports.every(r => r.pageWidth <= r.width + 1 && (r.mainScroll <= r.mainWidth + 8 || r.overflow.length === 0)), 'All routed pages fit their content area; inspect responsive-pages-report.json');
console.log('PASS responsive shell and sidebar controls for all tested roles and widths.');
