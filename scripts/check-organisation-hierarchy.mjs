// Browser-only fixtures: every API request is intercepted. No application
// database is read or written by this check.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const debug = process.env.DASHBOARD_DEBUG_URL || 'http://127.0.0.1:9448';
const app = process.env.DASHBOARD_BASE_URL || 'http://127.0.0.1:5176';
const target = await fetch(debug + '/json/new?about:blank', {
  method: 'PUT',
  signal: AbortSignal.timeout(10000),
}).then((r) => r.json());
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.onopen = resolve;
  ws.onerror = reject;
});
let seq = 0;
const pending = new Map();
const browserErrors = [];
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++seq;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(Error('Browser timeout: ' + method));
    }, 30000);
    pending.set(id, {
      resolve: (r) => {
        clearTimeout(timer);
        resolve(r);
      },
      reject: (e) => {
        clearTimeout(timer);
        reject(e);
      },
    });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
const row = (id, name, scope, details = {}, extra = {}) => ({
  id,
  name,
  scope,
  details,
  owner: 'Unassigned',
  value: '',
  code: id.toUpperCase(),
  status: 'Active',
  ...extra,
});
const fixture = {
  records: {
    'Schools & departments': [
      row('campus:1', 'School A', 'School A', {}, { kind: 'School', value: 'Receiving A' }),
      row('campus:2', 'School B', 'School B', {}, { kind: 'School' }),
      row('department:1', 'Department A', 'School A', { campus_ids: [1] }, { kind: 'Department' }),
      row('department:2', 'Department B', 'School B', { campus_ids: [2] }, { kind: 'Department' }),
    ],
    'Cost centres': [
      row(
        'costcenter:1',
        'Centre A',
        'School A',
        { department_id: 1, allocation_id: 1, financial_year_id: 1 },
        { budget: 1000 },
      ),
      row(
        'costcenter:2',
        'Centre B',
        'School B',
        { department_id: 2, allocation_id: 2, financial_year_id: 1 },
        { budget: 1000 },
      ),
    ],
    'Budget lines': [
      row('budgetline:1', 'Line A', 'School A', { allocation_id: 1 }, { budget: 100 }),
      row('budgetline:2', 'Line B', 'School B', { allocation_id: 2 }, { budget: 100 }),
    ],
    'Financial years': [row('year:1', 'Test financial year', 'All schools')],
  },
  schools: [1, 2].map((id) => ({
    id: 'School ' + (id === 1 ? 'A' : 'B'),
    record_id: 'campus:' + id,
    name: 'School ' + (id === 1 ? 'A' : 'B'),
    code: 'S' + id,
    address: '',
    departments: [
      {
        id: 'department:' + id,
        name: 'Department ' + (id === 1 ? 'A' : 'B'),
        head: 'Unassigned',
        centres: [],
      },
    ],
  })),
  changes: [],
  financial_year: { id: 1, name: 'Test financial year', is_closed: false },
  summary: { organisational_units: 2, allocation: '2000', drafts: 0, pending_review: 0 },
  users: [],
  approval_levels: [],
  notification_events: [{ id: 'general', name: 'General' }],
  audit: [],
  current_user_id: 1,
  current_user_name: 'School Admin',
  today: '2026-11-07',
  open_access: true,
};
const proposals = [];
const supplierActions = [];
const performanceQueries = [];
let codeRequests = 0;
let pendingSchoolApproval = true;
let catalogueSent = false;
let cataloguePublished = false;
const catalogueRows = Array.from({ length: 43 }, (_, index) => ({
  category: 'Browser category',
  name: 'Browser item ' + index,
  type: 'goods',
  code: 'ITM-' + (501 + index),
  description: 'Browser-only upload fixture',
}));
let submittedCatalogueRows = [];
const catalogueSubmission = () => ({
  id: 501,
  status: cataloguePublished ? 'Approved' : 'Pending',
  rows: catalogueRows,
  source_name: 'catalogue.csv',
  submitted_by: 'School Admin',
  reviewed_by: cataloguePublished ? 'Finance Reviewer' : null,
  review_note: '',
  can_review: !cataloguePublished,
  has_file: true,
});
const approval = {
  id: '99',
  tab: 'Schools & departments',
  status: 'Pending review',
  can_review: true,
  approval_route: 'Chief Financial Officer',
  proposed_by_name: 'School Admin',
  effective: '2026-11-07',
  record: row(
    'new-school',
    'School requiring approval',
    'All schools',
    { phone: '0700000000' },
    { kind: 'School', code: 'SCH-0001', value: 'Delivery point' },
  ),
  reason: 'Created school.',
};
ws.onmessage = async ({ data }) => {
  const message = JSON.parse(data);
  if (message.method === 'Runtime.exceptionThrown')
    browserErrors.push(message.params.exceptionDetails);
  const callback = pending.get(message.id);
  if (callback) {
    pending.delete(message.id);
    message.error ? callback.reject(message.error) : callback.resolve(message.result);
  }
  if (message.method === 'Fetch.requestPaused') {
    const { requestId, request } = message.params;
    // Development modules live in src/api and src/auth; they are code, not API calls.
    const pathname = new URL(request.url).pathname;
    if (pathname.startsWith('/src/') || pathname.startsWith('/node_modules/')) {
      await send('Fetch.continueRequest', { requestId });
      return;
    }
    let result = { results: [], count: 0, next: null, previous: null };
    if (request.url.includes('/auth/session/'))
      result = { csrfToken: 'browser-test-csrf', user: null };
    if (request.url.includes('/api/configuration/workspace/')) result = fixture;
    if (pathname.endsWith('/api/suppliers/'))
      result = {
        results: [{ id: 701, name: 'Browser performance supplier' }],
        next: null,
        count: 1,
      };
    if (request.url.includes('/api/suppliers/performance/?')) {
      performanceQueries.push(request.url);
      result = {
        from: '2025-11-08',
        to: '2026-11-08',
        summary: {
          orders: 3,
          suppliers: 1,
          delivered: 2,
          on_time_rate: 50,
          overdue: 1,
          disputed: 1,
          open_follow_ups: supplierActions.filter((row) => row.status !== 'RESOLVED').length,
        },
        outcomes: [
          { key: 'on_time', value: 1 },
          { key: 'late', value: 1 },
          { key: 'overdue', value: 1 },
          { key: 'awaiting', value: 0 },
          { key: 'no_date', value: 0 },
        ],
        monthly: [{ month: '2026-11', on_time: 1, late: 1, overdue: 1 }],
        suppliers: [
          {
            id: 701,
            name: 'Browser performance supplier',
            orders: 3,
            delivered: 2,
            on_time_rate: 50,
            late: 1,
            overdue: 1,
            disputed: 1,
          },
        ],
        orders: [],
      };
    }
    if (request.url.includes('/api/suppliers/performance/follow-ups/')) {
      if (request.method === 'POST') {
        const action = {
          ...JSON.parse(request.postData),
          id: 801,
          supplier_name: 'Browser performance supplier',
          added_by: 'School Admin',
          edited_by: 'School Admin',
        };
        supplierActions.push(action);
        result = action;
      } else if (request.method === 'PATCH') {
        Object.assign(supplierActions[0], JSON.parse(request.postData));
        result = supplierActions[0];
      } else result = { results: supplierActions, next: null, count: supplierActions.length };
    }
    if (request.url.includes('/api/finance/budget-dashboard/'))
      result = {
        calculation_basis: 'Browser-only empty budget fixture',
        financial_years: [],
        campuses: [],
        departments: [],
        summary: { allocated: null, committed: null, spent: null, remaining: null },
        monthly_spend: [],
        department_budgets: [],
      };
    if (request.url.includes('/api/catalogue/items/'))
      result = {
        results: cataloguePublished
          ? catalogueRows.map((row, index) => ({ ...row, id: 501 + index, is_active: true }))
          : [],
        count: cataloguePublished ? catalogueRows.length : 0,
        next: null,
      };
    if (request.url.includes('/api/catalogue/submissions/')) {
      if (request.method === 'GET') result = catalogueSent ? [catalogueSubmission()] : [];
      if (request.method === 'POST') {
        if (request.url.includes('/review/')) {
          cataloguePublished = true;
          result = catalogueSubmission();
        } else if (request.postData?.includes('preview')) {
          result = { rows: catalogueRows, source_name: 'catalogue.csv' };
        } else {
          const match = request.postData?.match(/name="rows"\r\n\r\n([^\r]+)/);
          if (match) submittedCatalogueRows = JSON.parse(match[1]);
          catalogueSent = true;
          result = catalogueSubmission();
        }
      }
    }
    if (request.url.endsWith('/api/configuration/document-templates/'))
      result = {
        fields: { reference: 'Saved order reference', supplier_name: 'Saved supplier name' },
      };
    if (request.url.includes('/api/configuration/document-templates/generate/'))
      result = [{ id: 1, name: 'Saved purchase order' }];
    if (request.url.includes('/api/configuration/codes/')) {
      if (request.method === 'POST') codeRequests++;
      result = { code: 'AUTO-0001' };
    }
    if (request.url.includes('/api/configuration/changes/') && request.method === 'GET') {
      result = {
        results: pendingSchoolApproval ? [approval] : [],
        count: pendingSchoolApproval ? 1 : 0,
        next: null,
        previous: null,
      };
    }
    if (request.url.includes('/api/configuration/changes/99/review/')) {
      pendingSchoolApproval = false;
      result = { ...approval, status: 'Approved', can_review: false };
    } else if (request.url.includes('/api/configuration/changes/') && request.method === 'POST') {
      const proposal = JSON.parse(request.postData);
      proposals.push(proposal);
      result = { ...proposal, id: String(proposals.length), status: 'Pending review' };
    }
    await send('Fetch.fulfillRequest', {
      requestId,
      responseCode: request.method === 'OPTIONS' ? 204 : 200,
      responseHeaders: [
        { name: 'Content-Type', value: 'application/json' },
        { name: 'Access-Control-Allow-Origin', value: '*' },
        { name: 'Access-Control-Allow-Headers', value: '*' },
        { name: 'Access-Control-Allow-Methods', value: '*' },
      ],
      body: Buffer.from(JSON.stringify(result)).toString('base64'),
    }).catch((error) => {
      if (error?.message !== 'Invalid InterceptionId.') throw error;
    });
  }
};
async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw Error(JSON.stringify(r.exceptionDetails));
  return r.result.value;
}
const settle = () => new Promise((r) => setTimeout(r, 500));
async function click(text, selector = 'button') {
  await evaluate(
    `(()=>{const e=[...document.querySelectorAll(${JSON.stringify(selector)})].find(e=>e.textContent.trim()===${JSON.stringify(text)}||e.getAttribute('aria-label')===${JSON.stringify(text)});if(!e)throw Error('Missing control: '+${JSON.stringify(text)});e.click()})()`,
  );
  await settle();
}
async function field(label, value) {
  await evaluate(
    `(()=>{const label=[...document.querySelectorAll('dialog[open] label')].find(e=>e.textContent.trim().startsWith(${JSON.stringify(label)}));const e=label?.querySelector('input,textarea');if(!e)throw Error('Missing field');Object.getOwnPropertyDescriptor(e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))})()`,
  );
  await settle();
}
async function closeDialog() {
  await evaluate(
    `document.querySelector('dialog[open] button[aria-label="Close editor"]').click()`,
  );
  await settle();
}
try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Fetch.enable', {
    patterns: [
      { urlPattern: '*api/*', requestStage: 'Request' },
      { urlPattern: '*auth/*', requestStage: 'Request' },
      { urlPattern: '*backend/*', requestStage: 'Request' },
    ],
  });
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await send('Page.navigate', { url: app + '/?previewRole=system-admin' });
  for (let i = 0; i < 100; i++) {
    if (await evaluate(`Boolean(document.querySelector('.header-role-preview'))`)) break;
    await new Promise((r) => setTimeout(r, 200));
  }
  await evaluate(
    `history.pushState({appPage:'Organisations'},'');window.dispatchEvent(new PopStateEvent('popstate'))`,
  );
  await settle();
  for (let i = 0; i < 40; i++) {
    if (
      await evaluate(
        `[...document.querySelectorAll('.sa-tree > button')].some(button => button.textContent.trim()==='School A')`,
      )
    )
      break;
    await settle();
  }
  assert.ok(
    await evaluate(
      `[...document.querySelectorAll('.sa-tree > button')].some(button => button.textContent.trim()==='School A')`,
    ),
    JSON.stringify({
      body: await evaluate(`document.body.innerText.slice(0,1800)`),
      errors: browserErrors,
    }),
  );
  await click('School A', '.sa-tree > button');
  assert.ok(
    await evaluate(
      `document.querySelector('.sa-rail').textContent.includes('Department A')&&!document.querySelector('.sa-rail').textContent.includes('Department B')`,
    ),
  );
  assert.deepEqual(
    await evaluate(
      `[...document.querySelectorAll('.sa-rail > section > .sa-section-heading h2')].map(e=>e.textContent)`,
    ),
    ['School A', 'Departments', 'Cost centres', 'Budget lines'],
  );
  assert.equal(await evaluate(`document.querySelectorAll('.sa-rail table').length`), 3);
  await click('Edit school');
  assert.ok(
    await evaluate(
      `(()=>{const l=[...document.querySelectorAll('dialog[open] .sa-automatic-fields label')].find(l=>l.textContent.trim()==='Edited by');return l?.querySelector('input')?.readOnly&&l.querySelector('input').value==='School Admin'&&!document.querySelector('dialog[open]').textContent.includes('Accountable owner')})()`,
    ),
  );

  assert.equal(
    await evaluate(
      `document.querySelector('dialog[open] input:not([readonly]):not([type=date])').value`,
    ),
    'School A',
  );
  assert.ok(
    await evaluate(
      `document.querySelector('dialog[open]').textContent.includes('Delivery address')`,
    ),
  );
  const dimensions = await evaluate(
    `(()=>{const e=[...document.querySelectorAll('dialog[open] label')].find(e=>e.textContent.trim().startsWith('Head of school'))?.querySelector('select');const c=getComputedStyle(e);return {height:e.clientHeight,font:parseFloat(c.fontSize),padding:parseFloat(c.paddingTop)+parseFloat(c.paddingBottom)}})()`,
  );
  assert.ok(
    dimensions.height - dimensions.padding >= dimensions.font * 1.5,
    'Dropdown text fits without clipping: ' + JSON.stringify(dimensions),
  );
  await closeDialog();
  await click('Add school');
  assert.equal(
    await evaluate(
      `document.querySelector('dialog[open] input:not([readonly]):not([type=date])').value`,
    ),
    '',
  );
  assert.ok(
    await evaluate(
      `!document.querySelector('dialog[open]').textContent.includes('Reason for change')&&[...document.querySelectorAll('dialog[open] input[readonly]')].some(e=>e.value==='AUTO-0001')`,
    ),
  );
  assert.ok(
    await evaluate(
      `document.querySelector('dialog[open]').textContent.includes('Head of school')&&!document.querySelector('dialog[open]').textContent.includes('Record state')`,
    ),
  );
  await field('Effective date', '2026-12-01');
  assert.ok(
    await evaluate(
      `[...document.querySelectorAll('dialog[open] input[readonly]')].some(e=>e.value==='Awaiting approval')`,
    ),
  );
  await mkdir('node_modules/.tmp', { recursive: true });
  for (const width of [1440, 960, 375]) {
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await settle();
    assert.ok(
      await evaluate(
        `(()=>{const d=document.querySelector('dialog[open]');return d.scrollWidth<=d.clientWidth+1&&d.getBoundingClientRect().width<=innerWidth})()`,
      ),
      'Modal fits at ' + width,
    );
    const screenshot = await send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: false,
    });
    await writeFile(
      `node_modules/.tmp/school-form-${width}.png`,
      Buffer.from(screenshot.data, 'base64'),
    );
  }
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });
  assert.equal(codeRequests, 0, 'Opening and cancelling forms must not reserve codes');
  await closeDialog();
  await click('Add school');
  assert.ok(
    await evaluate(
      `[...document.querySelectorAll('dialog[open] input[readonly]')].some(e=>e.value==='AUTO-0001')`,
    ),
    'Reopening keeps the same preview code',
  );
  await closeDialog();
  await click('Add department');
  assert.ok(
    await evaluate(
      `(()=>{const l=[...document.querySelectorAll('dialog[open] .sa-automatic-fields label')].find(l=>l.textContent.trim()==='Added by');return l?.querySelector('input')?.readOnly&&l.querySelector('input').value==='School Admin'})()`,
    ),
  );

  assert.ok(
    await evaluate(
      `[...document.querySelectorAll('dialog[open] input[readonly]')].some(e=>e.value==='School A')`,
    ),
  );
  await evaluate(`document.querySelector('dialog[open] input[type=checkbox]').click()`);
  await field('Department name', 'New department');
  await field('Effective date', '2026-11-07');
  await click('Send for approval', 'dialog[open] button');
  for (let i = 0; i < 20 && !proposals.length; i++) await settle();
  if (!proposals.length)
    console.log(
      await evaluate(
        `({fields:[...document.querySelectorAll('dialog[open] input,dialog[open] textarea')].map(e=>({value:e.value,valid:e.validity.valid,message:e.validationMessage})),errors:[...document.querySelectorAll('[role=alert]')].map(e=>e.textContent)})`,
      ),
    );
  assert.deepEqual(proposals.at(-1).record.details.campus_ids.sort(), [1, 2]);
  assert.equal(proposals.at(-1).record.scope, 'School A');
  await click('Edit department');
  assert.equal(
    await evaluate(
      `document.querySelector('dialog[open] input:not([readonly]):not([type=date])').value`,
    ),
    'Department A',
  );
  await closeDialog();
  await click('Department A', '.sa-rail button[aria-pressed]');
  assert.ok(
    await evaluate(
      `document.querySelector('.sa-rail').textContent.includes('School profile')&&document.querySelector('.sa-rail').textContent.includes('Add department')`,
    ),
  );
  assert.ok(
    await evaluate(
      `(()=>{const s=[...document.querySelectorAll('.sa-rail > section')].find(s=>s.querySelector('h2')?.textContent==='Cost centres');return s.textContent.includes('Centre A')&&!s.textContent.includes('Centre B')})()`,
    ),
  );
  await evaluate(
    `[...document.querySelectorAll('.sa-rail button')].find(e=>e.textContent.trim()==='Centre A').click()`,
  );
  await settle();
  assert.ok(
    await evaluate(
      `(()=>{const s=[...document.querySelectorAll('.sa-rail > section')].find(s=>s.querySelector('h2')?.textContent==='Budget lines');return s.textContent.includes('Line A')&&!s.textContent.includes('Line B')})()`,
    ),
  );
  await click('Add cost centre');
  assert.ok(
    await evaluate(
      `[...document.querySelectorAll('dialog[open] input[readonly]')].some(e=>e.value==='Department A')`,
    ),
  );
  await closeDialog();
  await click('Add budget line');
  assert.ok(
    await evaluate(
      `[...document.querySelectorAll('dialog[open] input[readonly]')].some(e=>e.value==='Centre A')`,
    ),
  );
  await closeDialog();
  await mkdir('node_modules/.tmp', { recursive: true });
  for (const width of [1440, 960, 375]) {
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await settle();
    const fits = await evaluate(`document.documentElement.scrollWidth<=innerWidth+1`);
    if (!fits)
      console.log(
        await evaluate(
          `({viewport:innerWidth,page:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>innerWidth+1&&!e.closest('.app-sidebar')}).slice(0,18).map(e=>({tag:e.tagName,classes:e.className,width:Math.round(e.getBoundingClientRect().width),right:Math.round(e.getBoundingClientRect().right)}))})`,
        ),
      );
    await evaluate(
      `[...document.querySelectorAll('.sa-rail > section')].find(s=>s.querySelector('h2')?.textContent==='Cost centres').scrollIntoView({block:'start'})`,
    );
    const shot = await send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: false,
    });
    await writeFile(
      `node_modules/.tmp/organisation-${width}.png`,
      Buffer.from(shot.data, 'base64'),
    );
    assert.ok(fits, 'Page fits at ' + width);
  }
  await click('Department A', '.sa-rail button[aria-pressed]');
  assert.ok(
    await evaluate(
      `!document.querySelector('.sa-rail').textContent.includes('Centre A')&&!document.querySelector('.sa-rail').textContent.includes('Line A')&&document.querySelector('.sa-rail').textContent.includes('School profile')`,
    ),
  );
  await click('School B', '.sa-tree > button');
  assert.ok(
    await evaluate(
      `document.querySelector('.sa-rail').textContent.includes('Department B')&&!document.querySelector('.sa-rail').textContent.includes('Department A')`,
    ),
  );
  await evaluate(
    `history.pushState({appPage:'System settings'},'');window.dispatchEvent(new PopStateEvent('popstate'))`,
  );
  await settle();
  await click('Notifications', '.sa-tabs button');
  await settle();
  await evaluate(
    `(()=>{const e=[...document.querySelectorAll('label')].find(e=>e.textContent.trim().startsWith('Event'))?.querySelector('select');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,'general');e.dispatchEvent(new Event('change',{bubbles:true}))})()`,
  );
  for (const width of [1440, 960, 375]) {
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await settle();
    const clipped = await evaluate(
      `[...document.querySelectorAll('#root input:not([type=checkbox]):not([type=radio]):not([type=hidden]),#root select:not([multiple])')].filter(e=>e.getBoundingClientRect().width&&e.getBoundingClientRect().height).map(e=>{const s=getComputedStyle(e);return {name:e.getAttribute('aria-label')||e.closest('label')?.textContent.slice(0,50)||e.tagName,height:e.clientHeight,space:e.clientHeight-parseFloat(s.paddingTop)-parseFloat(s.paddingBottom),line:parseFloat(s.lineHeight)}}).filter(e=>e.space+1<e.line)`,
    );
    assert.deepEqual(clipped, [], 'Text fits all visible controls at ' + width);
    await evaluate(
      `[...document.querySelectorAll('h2')].find(e=>e.textContent==='New notification template')?.scrollIntoView({block:'start'})`,
    );
    const notificationShot = await send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: false,
    });
    await writeFile(
      `node_modules/.tmp/notification-controls-${width}.png`,
      Buffer.from(notificationShot.data, 'base64'),
    );

    assert.ok(await evaluate(`document.documentElement.scrollWidth<=innerWidth+1`));
  }
  await evaluate(
    `history.pushState({appPage:'Procurement configuration'},'');window.dispatchEvent(new PopStateEvent('popstate'))`,
  );
  await settle();
  assert.equal(
    await evaluate(`document.querySelectorAll('.sa-procurement-steps .sa-tree > button').length`),
    5,
    'Five expandable purchase steps',
  );
  assert.ok(
    await evaluate(
      `document.querySelector('.sa-procurement-steps').textContent.includes('Request requirements')`,
    ),
  );
  await click('Add rule');
  await field('Name', 'New request requirement');
  assert.ok(
    await evaluate(
      `Boolean([...document.querySelectorAll('dialog[open] button')].find(e=>e.textContent.includes('Add requirement')))`,
    ),
  );
  await closeDialog();
  assert.deepEqual(
    await evaluate(
      `[...document.querySelectorAll('.sa-tabs button')].map(button=>button.textContent.trim())`,
    ),
    ['Purchase rules', 'Catalogue & categories', 'Approval matrix', 'Supplier performance'],
  );
  assert.ok(
    await evaluate(
      `![...document.querySelectorAll('.app-sidebar button,.app-sidebar a')].some(e=>e.textContent.includes('Workflow configuration'))`,
    ),
  );
  await click('2. Approval workflow', '.sa-procurement-steps .sa-tree > button');
  for (const label of ['Delegation', 'Escalation']) {
    await click(label, '.sa-step-children button');
    assert.equal(
      await evaluate(`document.querySelector('.sa-procurement-steps .sa-rail h2')?.textContent`),
      label,
    );
    assert.ok(
      await evaluate(
        `document.querySelector('.sa-procurement-steps .sa-rail').textContent.includes('Test a purchase')`,
      ),
    );
    await click('Add rule');
    assert.ok(
      await evaluate(
        label === 'Escalation'
          ? `document.querySelector('dialog[open]').textContent.includes('Escalate to role')&&document.querySelector('dialog[open]').textContent.includes('Notify delegator')`
          : `document.querySelector('dialog[open]').textContent.includes('Reason for delegation')`,
      ),
    );
    await closeDialog();
  }
  for (const label of ['Approval matrix', 'Supplier performance']) {
    await click(label, '.sa-tabs button');
    assert.ok(
      await evaluate(
        label === 'Approval matrix'
          ? `document.body.textContent.includes('Approval designer')`
          : `Boolean([...document.querySelectorAll('h2')].find(e=>e.textContent==='Supplier performance'))`,
      ),
    );
    for (const width of [1440, 960, 375]) {
      await send('Emulation.setDeviceMetricsOverride', {
        width,
        height: 1000,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await settle();
      assert.ok(
        await evaluate(`document.documentElement.scrollWidth<=innerWidth+1`),
        label + ' fits ' + width,
      );
    }
  }
  await click('Add follow-up', 'section[aria-label="Supplier performance follow-up"] button');
  await evaluate(
    `(async()=>{const form=document.querySelector('section[aria-label="Supplier performance follow-up"] form'); const select=form.querySelector('select');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(select,'701');select.dispatchEvent(new Event('change',{bubbles:true}));await new Promise(resolve=>setTimeout(resolve,0));const input=[...form.querySelectorAll('label')].find(e=>e.textContent.startsWith('Action to take')).querySelector('input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'Confirm replacement delivery');input.dispatchEvent(new Event('input',{bubbles:true}));})()`,
  );
  await settle();
  await evaluate(
    `document.querySelector('section[aria-label="Supplier performance follow-up"] form').requestSubmit()`,
  );
  await settle();
  assert.equal(supplierActions.length, 1, 'A follow-up is sent to the actual API contract');
  assert.ok(
    await evaluate(
      `document.querySelector('section[aria-label="Supplier performance follow-up"]').textContent.includes('Confirm replacement delivery')`,
    ),
  );
  await click('Update', 'section[aria-label="Supplier performance follow-up"] button');
  await evaluate(
    `(async()=>{const form=document.querySelector('section[aria-label="Supplier performance follow-up"] form');const select=[...form.querySelectorAll('select')].find(e=>!e.disabled);Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(select,'RESOLVED');select.dispatchEvent(new Event('change',{bubbles:true}));await new Promise(resolve=>setTimeout(resolve,0));const notes=form.querySelector('textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(notes,'Replacement delivery confirmed.');notes.dispatchEvent(new Event('input',{bubbles:true}));})()`,
  );
  await settle();
  await evaluate(
    `document.querySelector('section[aria-label="Supplier performance follow-up"] form').requestSubmit()`,
  );
  await settle();
  assert.equal(supplierActions[0].status, 'RESOLVED');
  assert.ok(
    await evaluate(
      `document.querySelector('section[aria-label="Supplier performance follow-up"] [aria-label="Delivery outcomes chart"] svg') !== null`,
    ),
  );
  await click('Purchase rules', '.sa-tabs button');
  await click('3. Sourcing', '.sa-procurement-steps .sa-tree > button');
  assert.ok(
    await evaluate(
      `document.querySelector('.sa-procurement-steps').textContent.includes('Purchase amounts & methods')`,
    ),
  );
  await click('Add rule');
  assert.ok(
    await evaluate(
      `Boolean([...document.querySelectorAll('dialog[open] label')].find(e=>e.textContent.includes('Minimum amount')))`,
    ),
  );
  await closeDialog();
  await click('5. Orders & receipts', '.sa-procurement-steps .sa-tree > button');
  assert.ok(
    await evaluate(
      `document.querySelector('.sa-procurement-steps').textContent.includes('Manage document templates')`,
    ),
  );
  for (const width of [1440, 960, 375]) {
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await settle();
    assert.ok(
      await evaluate(`document.documentElement.scrollWidth<=innerWidth+1`),
      'Purchase steps fit ' + width,
    );
    const shot = await send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: false,
    });
    await writeFile(
      `node_modules/.tmp/purchase-steps-${width}.png`,
      Buffer.from(shot.data, 'base64'),
    );
  }
  await click('Manage document templates');
  await settle();
  assert.ok(await evaluate(`document.body.textContent.includes('Prepare a template')`));
  await click('Add template');
  assert.ok(
    await evaluate(
      `document.querySelector('dialog[open] input[type=file]')?.accept==='.docx,.pdf'`,
    ),
  );
  assert.ok(
    await evaluate(
      `Boolean([...document.querySelectorAll('dialog[open] label')].find(e=>e.textContent.includes('Document type')))`,
    ),
  );
  await closeDialog();
  await click('Supported fields', 'summary');
  for (const width of [1440, 960, 375]) {
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await settle();
    assert.ok(
      await evaluate(`document.documentElement.scrollWidth<=innerWidth+1`),
      'Template manager fits ' + width,
    );
  }
  await evaluate(
    `history.pushState({appPage:'Procurement configuration'},'');window.dispatchEvent(new PopStateEvent('popstate'))`,
  );
  await settle();
  await click('Catalogue & categories', '.sa-tabs button');
  await click('Add item');
  assert.ok(
    await evaluate(
      `Boolean(document.querySelector('section[aria-label="Catalogue and categories"] input[value="AUTO-0001"]'))`,
    ),
  );
  await click('Cancel', 'section[aria-label="Catalogue and categories"] button');
  await click('Add item');
  assert.ok(
    await evaluate(
      `Boolean(document.querySelector('section[aria-label="Catalogue and categories"] input[value="AUTO-0001"]'))`,
    ),
  );
  await click('Cancel', 'section[aria-label="Catalogue and categories"] button');
  await evaluate(
    `(()=>{const input=document.querySelector('section[aria-label="Catalogue and categories"] input[type=file]');const transfer=new DataTransfer();transfer.items.add(new File([${JSON.stringify(['Category,Item,Type', ...catalogueRows.map((row) => [row.category, row.name, row.type].join(','))].join('\n'))}],'catalogue.csv',{type:'text/csv'}));input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await settle();
  assert.ok(
    await evaluate(
      `document.querySelector('section[aria-label="Catalogue and categories"]').textContent.includes('Review upload: catalogue.csv')`,
    ),
  );
  for (const width of [1440, 960, 375]) {
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await settle();
    assert.ok(
      await evaluate(`document.documentElement.scrollWidth<=innerWidth+1`),
      'Catalogue preview fits ' + width,
    );
    await evaluate(
      `document.querySelector('section[aria-label="Catalogue and categories"]').scrollIntoView({block:'start'})`,
    );
    const catalogueShot = await send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: false,
    });
    await writeFile(
      `node_modules/.tmp/catalogue-preview-${width}.png`,
      Buffer.from(catalogueShot.data, 'base64'),
    );
  }
  assert.equal(
    await evaluate(
      `document.querySelectorAll('section[aria-label="Catalogue and categories"] fieldset').length`,
    ),
    20,
  );
  await click('Next rows');
  assert.ok(
    await evaluate(
      `document.querySelector('section[aria-label="Catalogue and categories"]').textContent.includes('Row 21')`,
    ),
  );
  await click('Next rows');
  assert.equal(
    await evaluate(
      `document.querySelectorAll('section[aria-label="Catalogue and categories"] fieldset').length`,
    ),
    3,
  );
  await click('Send to Finance for approval');
  assert.equal(
    submittedCatalogueRows.length,
    43,
    'Submission retains rows from every preview page',
  );
  assert.equal(catalogueSent, true);
  assert.equal(cataloguePublished, false, 'Sending does not publish catalogue items');
  await send('Page.navigate', { url: app + '/?previewRole=finance' });
  for (let i = 0; i < 50; i++) {
    if (await evaluate(`document.querySelector('.header-role-preview select')?.value==='finance'`))
      break;
    await settle();
  }
  await evaluate(
    `history.pushState({appPage:'Approval queue'},'');window.dispatchEvent(new PopStateEvent('popstate'))`,
  );
  for (let i = 0; i < 40; i++) {
    if (
      await evaluate(
        `Boolean(document.querySelector('section[aria-label="Catalogue Finance approvals"] summary'))`,
      )
    )
      break;
    if (i === 3) await evaluate(`window.dispatchEvent(new PopStateEvent('popstate'))`);
    await settle();
  }
  assert.ok(
    await evaluate(
      `Boolean(document.querySelector('section[aria-label="Catalogue Finance approvals"] summary'))`,
    ),
    await evaluate(`document.body.innerText.slice(0,1200)`),
  );
  await evaluate(
    `document.querySelector('section[aria-label="Catalogue Finance approvals"] summary').click()`,
  );
  await settle();
  assert.ok(
    await evaluate(
      `document.querySelector('section[aria-label="Catalogue Finance approvals"]').textContent.includes('Browser category')`,
    ),
  );
  await click('Approve and publish');
  assert.equal(cataloguePublished, true, 'Finance approval publishes the catalogue');
  for (const role of [
    'general-user',
    'budget-holder',
    'finance',
    'procurement-officer',
    'store-manager',
    'cfo',
    'system-admin',
  ]) {
    await send('Page.navigate', { url: app + '/?previewRole=' + role });
    for (let i = 0; i < 50; i++) {
      if (
        await evaluate(
          `document.querySelector('.header-role-preview select')?.value===${JSON.stringify(role)}`,
        )
      )
        break;
      await settle();
    }
    await evaluate(
      `history.pushState({appPage:'Item Categorization'},'');window.dispatchEvent(new PopStateEvent('popstate'))`,
    );
    for (let i = 0; i < 40; i++) {
      if (
        await evaluate(
          `document.querySelector('.catalogue-selection-page')?.textContent.includes('Browser item')`,
        )
      )
        break;
      await settle();
    }
    assert.ok(
      await evaluate(
        `document.querySelector('.catalogue-selection-page')?.textContent.includes('Browser item')`,
      ),
      'Shared approved catalogue is accessible to ' +
        role +
        ': ' +
        (await evaluate(`document.body.innerText.slice(0,1200)`)),
    );
  }
  await send('Page.navigate', {
    url: app + '/department-head/item-categorization?previewRole=department-head',
  });
  for (let i = 0; i < 50; i++) {
    if (
      await evaluate(
        `document.querySelector('.catalogue-selection-page')?.textContent.includes('Browser item')`,
      )
    )
      break;
    if (i === 3) await evaluate(`window.dispatchEvent(new PopStateEvent('popstate'))`);
    await settle();
  }
  assert.ok(
    await evaluate(
      `document.querySelector('.catalogue-selection-page')?.textContent.includes('Browser item')`,
    ),
    'Department head uses the same approved catalogue',
  );
  await send('Page.navigate', { url: app + '/?previewRole=cfo' });
  for (let i = 0; i < 30; i++) {
    if (await evaluate(`document.querySelector('.header-role-preview select')?.value==='cfo'`))
      break;
    await settle();
  }
  await settle();
  await evaluate(
    `history.pushState({appPage:'Approval queue'},'');window.dispatchEvent(new PopStateEvent('popstate'))`,
  );
  for (let i = 0; i < 30; i++) {
    if (
      await evaluate(
        `Boolean(document.querySelector('section[aria-label="Configuration approvals"]')?.textContent.includes('School requiring approval'))`,
      )
    )
      break;
    await settle();
  }
  assert.ok(
    await evaluate(
      `document.querySelector('section[aria-label="Configuration approvals"]')?.textContent.includes('School requiring approval')`,
    ),
    await evaluate(`document.body.innerText.slice(0,1800)`),
  );
  await click('Approve', 'section[aria-label="Configuration approvals"] button');
  assert.equal(pendingSchoolApproval, false, 'CFO decision reaches the shared review endpoint');
  console.log(
    'PASS school selection and prefilled editing; multi-school department proposal; ordered department, cost-centre and budget-line tables; unclipped shared controls; supplier performance charts and persisted follow-up create/resolve; catalogue upload preview and Finance publication; shared approved catalogue access for all eight roles; responsive viewports. All API calls intercepted.',
  );
} finally {
  ws.send(JSON.stringify({ id: ++seq, method: 'Page.close' }));
  ws.close();
}
