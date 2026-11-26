// Browser fixtures only: real registrations and accounts are never changed.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const debug = process.env.CFO_DEBUG_URL || 'http://127.0.0.1:9453';
const app = process.env.CFO_BASE_URL || 'http://127.0.0.1:5178';
const target = await fetch(debug + '/json/new?about:blank', { method: 'PUT' }).then(r => r.json());
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
let sequence = 0;
const pending = new Map(), errors = [], decisions = [];
const schools = [1, 2].map(id => ({ id: String(id), tab: 'Schools & departments', status: 'Pending review',
  record: { id: `new-school-${id}`, kind: 'School', name: `Browser school ${id}`, code: `SCH-TEST-${id}`, scope: 'All schools', owner: 'Assigned head', value: 'Main delivery gate', details: { phone: '0700000000' } },
  effective: '2026-11-12', proposed_by_name: 'School administrator', proposed_by: 2,
  reviewed_by_name: '', review_note: '', reason: '', approval_route: 'Chief Financial Officer', can_review: true }));
function send(method, params = {}) { return new Promise((resolve, reject) => {
  const id = ++sequence; const timer = setTimeout(() => reject(Error('Timed out: ' + method)), 30000);
  pending.set(id, { resolve: value => { clearTimeout(timer); resolve(value); }, reject });
  ws.send(JSON.stringify({ id, method, params }));
}); }
ws.onmessage = async event => {
  const message = JSON.parse(event.data);
  if (message.id) { const callback = pending.get(message.id); if (callback) { pending.delete(message.id); if (message.error) callback.reject(message.error); else callback.resolve(message.result); } }
  if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails);
  if (message.method !== 'Fetch.requestPaused') return;
  const { requestId, request } = message.params;
  const path = new URL(request.url).pathname.replace(/^\/backend/, '');
  let result = { results: [], count: 0, next: null };
  if (path.endsWith('/auth/session/')) result = { authenticated: true, user: { id: '1', name: 'CFO reviewer', email: 'cfo@example.test', roles: ['Chief Financial Officer'] }, csrfToken: 'browser-only' };
  if (path === '/api/users/me/') result = { username: 'cfo', full_name: 'CFO reviewer' };
  if (path === '/api/configuration/changes/') result = { results: schools, count: schools.length, next: null };
  if (/^\/api\/configuration\/changes\/\d+\/review\/$/.test(path)) {
    const body = JSON.parse(request.postData);
    const school = schools.find(item => path.includes('/' + item.id + '/'));
    assert.equal(school.status, 'Pending review');
    assert.ok(body.action !== 'reject' || body.note.trim());
    school.status = body.action === 'approve' ? 'Approved' : 'Rejected'; school.can_review = false;
    school.reviewed_by_name = 'CFO reviewer'; school.review_note = body.note;
    decisions.push(body); result = school;
  }
  await send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'application/json' }], body: Buffer.from(JSON.stringify(result)).toString('base64') });
};
async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
const pause = () => new Promise(resolve => setTimeout(resolve, 250));
async function until(expression) { for (let attempt = 0; attempt < 100; attempt++) { if (await evaluate(expression)) return; await pause(); } throw Error('Not ready: ' + expression + '\n' + await evaluate('document.body?.innerText')); }
async function click(text) {
  await evaluate(`(()=>{const node=[...document.querySelectorAll('button,a')].find(e=>e.textContent.trim()===${JSON.stringify(text)});if(!node)throw Error('Missing '+${JSON.stringify(text)});node.click();})()`); await pause();
}
async function field(selector, value) {
  await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});const prototype=e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLSelectElement.prototype;Object.getOwnPropertyDescriptor(prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));})()`); await pause();
}
const evidence = new URL('../node_modules/.tmp/cfo-evidence/', import.meta.url);
async function layouts(theme) {
  await evaluate(`(()=>{const root=document.querySelector('.app-shell');root.classList.remove('light','dark');root.classList.add(${JSON.stringify(theme)});})()`);
  for (const width of [320, 375, 768, 1440]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: width < 600 }); await pause();
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), true, `${theme} overflow at ${width}`);
    const screenshot = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(new URL(`${theme}-${width}.png`, evidence), Buffer.from(screenshot.data, 'base64'));
  }
}
try {
  await mkdir(evidence, { recursive: true });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Fetch.enable', { patterns: [{ urlPattern: '*/backend/*', requestStage: 'Request' }] });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: "localStorage.setItem('greenhill.pms.theme','light');localStorage.setItem('greenhill.pms.sidebar-collapsed','false');" });
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: app });
  await until(`document.body?.innerText.includes('School approvals')`); await click('School approvals');
  await until(`document.querySelector('[aria-label="School submissions"]') && !document.body.innerText.includes('Loading school submissions')`);
  await evaluate(`document.querySelector('[aria-label="School submissions"] button[aria-pressed]').click()`); await pause();
  assert.equal(await evaluate(`document.querySelector('[aria-label="School review details"]').innerText.includes('Assigned head')`), true);
  await layouts('light'); await layouts('dark');
  await click('Approve school'); await until(`document.body?.innerText.includes('was approved and is now available')`);
  await until(`document.querySelector('[aria-label="School submissions"] button[aria-pressed]')?.innerText.includes('Browser school 2')`);
  await evaluate(`document.querySelector('[aria-label="School submissions"] button[aria-pressed]').click()`); await pause();
  const disabled = await evaluate(`[...document.querySelectorAll('button')].find(e=>e.textContent.trim()==='Reject school').disabled`);
  assert.equal(disabled, true);
  await field('[aria-label="School review details"] textarea', 'Confirm the delivery address.');
  await click('Reject school'); await until(`document.body?.innerText.includes('was rejected')`);
  await field('[aria-label="Filter school status"]', 'Approved');
  await until(`document.querySelector('[aria-label="School submissions"]').innerText.includes('Browser school 1')`);
  await evaluate(`document.querySelector('[aria-label="School submissions"] button[aria-pressed]').click()`); await pause();
  assert.equal(await evaluate(`document.querySelector('[aria-label="School review details"]').innerText.includes('Decision recorded by CFO reviewer')`), true);
  assert.equal(decisions.length, 2); assert.equal(errors.length, 0, JSON.stringify(errors));
  await writeFile(new URL('results.json', evidence), JSON.stringify({ decisions, errors, widths: [320, 375, 768, 1440] }, null, 2));
  console.log('CFO school approvals: details, approve, reject, history and light/dark responsive checks passed.');
} finally { await send('Fetch.disable').catch(() => {}); await send('Page.close').catch(() => {}); ws.close(); }
