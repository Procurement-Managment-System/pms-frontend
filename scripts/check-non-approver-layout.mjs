import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const base = process.env.DASHBOARD_DEBUG_URL || 'http://127.0.0.1:9334';
const app = process.env.DASHBOARD_BASE_URL || 'http://127.0.0.1:5176';
const reports = [];
const viewportKey = `${process.env.DASHBOARD_WIDTH || 1920}x${process.env.DASHBOARD_HEIGHT || 960}`;
await mkdir('node_modules/.tmp', { recursive: true });
const target = await fetch(base + '/json/new?about:blank', { method: 'PUT' }).then((r) => r.json());
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.onopen = resolve;
  ws.onerror = reject;
});
let seq = 0;
const pending = new Map();
ws.onmessage = ({ data }) => {
  const message = JSON.parse(data);
  const cb = pending.get(message.id);
  if (cb) {
    pending.delete(message.id);
    if (message.error) {
      cb.reject(message.error);
    } else {
      cb.resolve(message.result);
    }
  }
};
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const result = await send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (result.exceptionDetails) throw Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', {
  width: Number(process.env.DASHBOARD_WIDTH || 1920),
  height: Number(process.env.DASHBOARD_HEIGHT || 960),
  deviceScaleFactor: 1,
  mobile: false,
});
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: "localStorage.setItem('greenhill.pms.theme','dark')",
});
const roles = process.argv.slice(2);
for (const role of roles.length
  ? roles
  : ['system-admin', 'general-user', 'procurement-officer', 'store-manager']) {
  await send('Page.navigate', { url: app + '/?previewRole=' + role });
  let ready = false;
  for (let i = 0; i < 300; i++) {
    await new Promise((r) => setTimeout(r, 200));
    ready = await evaluate("Boolean(document.querySelector('.non-approver-dashboard'))");
    if (ready) break;
  }
  if (!ready) throw Error('Dashboard did not mount for ' + role);
  await evaluate('document.fonts.ready.then(()=>true)');
  await new Promise((r) => setTimeout(r, 1000));
  const metrics = await evaluate(`(()=>{
    const frame=document.querySelector('.non-approver-dashboard').getBoundingClientRect();
    const rect=(el)=>{const r=el.getBoundingClientRect();const s=getComputedStyle(el);return {x:Math.round(r.x-frame.x),y:Math.round(r.y-frame.y),w:Math.round(r.width),h:Math.round(r.height),display:s.display,rows:s.gridTemplateRows,padding:s.padding,background:s.backgroundColor};};
    return {palette:[...document.querySelectorAll('.dashboard-stats .stat')].map(el=>getComputedStyle(el).backgroundColor),frame:{x:frame.x,y:frame.y},sidebar:rect(document.querySelector('.app-sidebar')),navigation:rect(document.querySelector('.sidebar-navigation')),slots:Object.fromEntries([...document.querySelectorAll('.dashboard-slot')].map(el=>[el.className.split('--')[1],rect(el)])),grid:rect(document.querySelector('.dashboard-layout'))};
  })()`);
  reports.push({ role, ...metrics });
  const shot = await send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: false,
  });
  await writeFile(
    'node_modules/.tmp/dashboard-' + role + '-' + viewportKey + '.png',
    Buffer.from(shot.data, 'base64'),
  );
}
await writeFile(
  'node_modules/.tmp/dashboard-layout-report-' + viewportKey + '.json',
  JSON.stringify(reports, null, 2),
);
const geometry = ({ frame, sidebar, navigation, slots }) => ({
  frame,
  sidebar: { x: sidebar.x, y: sidebar.y, w: sidebar.w, h: sidebar.h },
  navigation: { x: navigation.x, y: navigation.y, w: navigation.w, h: navigation.h },
  slots: Object.fromEntries(
    Object.entries(slots).map(([name, { x, y, w, h }]) => [name, { x, y, w, h }]),
  ),
});
for (const report of reports) {
  assert.deepEqual(
    geometry(report),
    geometry(reports[0]),
    report.role + ' must use identical geometry',
  );
  assert.equal(report.palette.length, 4, report.role + ' must have four statistics');
  assert.deepEqual(report.palette, reports[0].palette, report.role + ' must use the same colors');
  assert.ok(report.slots.statistics.y - report.slots.filters.h <= 23, 'No blank row below filters');
  console.log(
    'PASS ' + report.role + ': identical card positions, dimensions, sidebar, and statistic colors',
  );
}
await fetch(base + '/json/close/' + target.id);
ws.close();
