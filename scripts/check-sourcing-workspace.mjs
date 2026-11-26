// Isolated browser fixtures: no live API writes or supplier emails.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const debug = process.env.DASHBOARD_DEBUG_URL || 'http://127.0.0.1:9449';
const app = process.env.DASHBOARD_BASE_URL || 'http://127.0.0.1:5178';
const target = await fetch(debug + '/json/new?about:blank', { method: 'PUT' }).then((r) =>
  r.json(),
);
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.onopen = resolve;
  ws.onerror = reject;
});
let sequence = 0;
const pending = new Map(),
  errors = [],
  downloads = [],
  mutations = [];
const requests = [1, 2].map((id) => ({
  id,
  requester: 99,
  title: `Browser materials ${id}`,
  status: 'APPROVED',
  department: 1,
  department_name: 'Learning',
  request_type: 'goods',
  items: [
    {
      id,
      catalogue_item: null,
      custom_name: `Materials ${id}`,
      quantity: 2,
      unit: 'boxes',
      estimated_unit_cost: '1000.00',
    },
  ],
  attachments: [],
  technical_specifications: 'Deliver sealed boxes.',
  sourcing_status: 'NOT_ASSIGNED',
}));
const suppliers = [1, 2, 3].map((id) => ({
  id,
  name: `Browser supplier ${id}`,
  email: `supplier${id}@example.test`,
  status: 'ACTIVE',
}));
let documents = [],
  responded = false;
const lots = () =>
  requests.map((r, i) => ({
    number: i + 1,
    requisition_id: r.id,
    reference: `REQ-000${r.id}`,
    title: r.title,
    department: 'Learning',
    scope: r.title,
    specifications: r.technical_specifications,
    items: [{ name: `Materials ${r.id}`, quantity: 2, unit: 'boxes', details: '' }],
    attachments: [],
  }));
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    const timeout = setTimeout(() => reject(Error('Timed out ' + method)), 30000);
    pending.set(id, {
      resolve: (v) => {
        clearTimeout(timeout);
        resolve(v);
      },
      reject,
    });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
ws.onmessage = async (event) => {
  const message = JSON.parse(event.data);
  if (message.id) {
    const p = pending.get(message.id);
    if (p) {
      pending.delete(message.id);
      if (message.error) p.reject(message.error);
      else p.resolve(message.result);
    }
  }
  if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails);
  if (message.method !== 'Fetch.requestPaused') return;
  const { requestId, request } = message.params;
  const path = new URL(request.url).pathname.replace(/^\/backend/, '');
  let result = { results: [], next: null, count: 0 };
  if (path.endsWith('/auth/session/'))
    result = {
      authenticated: true,
      user: {
        id: '1',
        name: 'Browser procurement',
        email: 'procurement@example.test',
        roles: ['Procurement Officer'],
      },
      csrfToken: 'browser',
    };
  if (path === '/api/users/me/') result = { username: 'browser', full_name: 'Browser procurement' };
  if (path === '/api/requisitions/') result = { results: requests, next: null, count: 2 };
  if (path === '/api/procurement-rules/')
    result = [
      {
        id: 1,
        name: 'Browser RFQ rule',
        procurement_method: 'rfq',
        min_amount: '0',
        max_amount: '1000000',
        minimum_quotes: 3,
        currency: 'UGX',
        is_active: true,
      },
    ];
  if (path === '/api/suppliers/') result = suppliers;
  if (path === '/api/requisitions/solicitations/options/') result = { minimum_suppliers: 3 };
  if (path === '/api/requisitions/solicitations/') result = documents;
  if (path === '/api/requisitions/solicitations/batch/') {
    const payload = JSON.parse(request.postData);
    assert.deepEqual(payload.documents[0].requisitions, [1, 2]);
    documents = payload.documents.map((d, i) => ({
      ...d,
      id: i + 1,
      reference: 'RFQ-000001',
      requisition: 1,
      requisition_ids: d.requisitions,
      status: 'DRAFT',
      effective_status: 'DRAFT',
      document: { lots: lots() },
      invitations: [],
    }));
    result = documents;
    mutations.push(path);
  }
  if (path === '/api/requisitions/solicitations/batch/publish/') {
    const payload = JSON.parse(request.postData);
    assert.equal(payload.suppliers.length, 3);
    documents = documents.map((d) => ({
      ...d,
      status: 'PUBLISHED',
      effective_status: 'PUBLISHED',
      invitations: suppliers.map((s) => ({ supplier_name: s.name, delivery_status: 'SENT' })),
    }));
    result = documents;
    mutations.push(path);
  }
  if (path === '/api/requisitions/solicitations/1/') result = documents[0];
  if (path === '/api/requisitions/supplier-invitations/browser-private/') {
    if (request.method === 'POST') {
      responded = true;
      mutations.push(path);
      result = { id: 1 };
    } else
      result = {
        id: 1,
        reference: 'RFQ-000001',
        kind: 'RFQ',
        title: 'Browser combined requirements',
        instructions: 'Deliver in 14 days.',
        closing_at: '2099-12-01T12:00:00Z',
        effective_status: 'PUBLISHED',
        lots: lots(),
        response_submitted: responded,
      };
  }
  if (path.endsWith('/document/')) {
    downloads.push(request.url);
    await send('Fetch.fulfillRequest', {
      requestId,
      responseCode: 200,
      responseHeaders: [{ name: 'Content-Type', value: 'application/octet-stream' }],
      body: Buffer.from('browser-only document fixture').toString('base64'),
    });
    return;
  }
  await send('Fetch.fulfillRequest', {
    requestId,
    responseCode: 200,
    responseHeaders: [{ name: 'Content-Type', value: 'application/json' }],
    body: Buffer.from(JSON.stringify(result)).toString('base64'),
  });
};
async function evaluate(expression) {
  const result = await send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (result.exceptionDetails) throw Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
const pause = () => new Promise((r) => setTimeout(r, 250));
async function until(expression) {
  for (let i = 0; i < 100; i++) {
    if (await evaluate(expression)) return;
    await pause();
  }
  throw Error('Not ready: ' + expression + '\n' + (await evaluate('document.body.innerText')));
}
async function click(text) {
  await evaluate(
    `(()=>{const e=[...document.querySelectorAll('button,a')].find(e=>e.textContent.replace(/\\s+/g,' ').trim().includes(${JSON.stringify(text)}));if(!e)throw Error('Missing '+${JSON.stringify(text)});e.click();})()`,
  );
  await pause();
}
async function value(selector, value) {
  await evaluate(
    `(()=>{const e=document.querySelector(${JSON.stringify(selector)});const p=e.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(p,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await pause();
}
async function responsive(selector) {
  for (const width of [320, 375, 768, 1440]) {
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: width < 600,
    });
    await pause();
    assert.equal(
      await evaluate(`document.documentElement.scrollWidth<=innerWidth+1`),
      true,
      `page overflow ${width}`,
    );
    assert.equal(
      await evaluate(`Boolean(document.querySelector(${JSON.stringify(selector)}))`),
      true,
    );
  }
}
async function screenshot(name) {
  const directory = new URL('../node_modules/.tmp/sourcing-evidence/', import.meta.url);
  await mkdir(directory, { recursive: true });
  const capture = await send('Page.captureScreenshot', { format: 'png' });
  await writeFile(new URL(name + '.png', directory), Buffer.from(capture.data, 'base64'));
}
try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Fetch.enable', {
    patterns: [{ urlPattern: '*/backend/*', requestStage: 'Request' }],
  });
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source:
      "localStorage.setItem('greenhill.pms.theme','light');localStorage.setItem('greenhill.pms.sidebar-collapsed','false');",
  });
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await send('Page.navigate', { url: app + '/?previewRole=procurement-officer' });
  await until(`document.body?.innerText.includes('Sourcing & RFQs')`);
  await click('Sourcing & RFQs');
  await until(`document.body?.innerText.includes('+ Create Sourcing')`);
  await click('+ Create Sourcing');
  await evaluate(`document.querySelector('[role=menuitem]').click()`);
  await until(`document.body?.innerText.includes('Continue with one RFQ')`);
  await click('Continue with one RFQ');
  await until(
    `document.querySelectorAll('.sourcing-composer tbody input[type=checkbox]').length===2`,
  );
  await click('Select all matches');
  await click('Continue');
  await value('.sourcing-composer select', '1');
  await value('.sourcing-composer input[type=datetime-local]', '2099-12-01T15:00');
  await evaluate(
    `document.querySelectorAll('.sourcing-supplier-grid input').forEach(e=>e.click())`,
  );
  await pause();
  await click('Save & review document');
  await until(`document.querySelectorAll('.sourcing-lots article').length===2`);
  await click('PDF');
  await click('Word');
  assert.equal(downloads.length, 2);
  await click('Back to sourcing');
  await click('RFQs / RFPs');
  await until(`document.body?.innerText.includes('Continue draft')`);
  await click('Continue draft');
  await until(`document.querySelectorAll('.sourcing-lots article').length===2`);
  await click('Edit details');
  await until(`document.querySelectorAll('.sourcing-supplier-grid input').length===3`);
  await evaluate(`document.querySelectorAll('.sourcing-supplier-grid input').forEach(e=>e.click())`);
  await pause();
  await responsive('.sourcing-composer');
  await click('Save & review document');
  await until(`document.querySelectorAll('.sourcing-lots article').length===2`);
  await responsive('.sourcing-composer');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await screenshot('combined-review-light');
  await evaluate(`document.querySelector('.app-shell').classList.replace('light','dark')`);
  await responsive('.sourcing-composer');
  await screenshot('combined-review-dark');
  await click('Publish & send to suppliers');
  await until(`document.body?.innerText.includes('Browser supplier 3: SENT')`);
  await send('Page.navigate', { url: app + '/?supplierInvitation=browser-private' });
  await until(`document.querySelectorAll('.sourcing-lots article').length===2`);
  await responsive('.supplier-invitation-page');
  await screenshot('supplier-light');
  await click('Dark mode');
  await responsive('.supplier-invitation-page');
  await screenshot('supplier-dark');
  await value('.supplier-invitation-page input[type=number]', '6000');
  await evaluate(
    `(()=>{const e=document.querySelector('.supplier-invitation-page textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(e,'All lots, delivery in 14 days');e.dispatchEvent(new Event('input',{bubbles:true}));})()`,
  );
  await click('Submit response');
  await until(`document.body?.innerText.includes('Your response has been received')`);
  assert.equal(responded, true);
  assert.equal(errors.length, 0, JSON.stringify(errors));
  const directory = new URL('../node_modules/.tmp/sourcing-evidence/', import.meta.url);
  await mkdir(directory, { recursive: true });
  await writeFile(
    new URL('browser-results.json', directory),
    JSON.stringify(
      { mutations, downloads, responsiveWidths: [320, 375, 768, 1440], errors },
      null,
      2,
    ),
  );
  console.log(
    'Combined RFQ, downloads, publication, private supplier response and responsive checks passed.',
  );
} finally {
  await send('Fetch.disable').catch(() => {});
  await send('Page.close').catch(() => {});
  ws.close();
}
