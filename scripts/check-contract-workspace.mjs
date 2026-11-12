// Browser-only fixtures. All backend requests are intercepted; no real records are written.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const debug = process.env.DASHBOARD_DEBUG_URL || 'http://127.0.0.1:9449';
const app = process.env.DASHBOARD_BASE_URL || 'http://127.0.0.1:5177';
const target = await fetch(debug + '/json/new?about:blank', { method: 'PUT' }).then((result) =>
  result.json(),
);
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.onopen = resolve;
  ws.onerror = reject;
});
let sequence = 0;
const pending = new Map();
const errors = [];
const mutations = [];
const budgetOverviewAdminRequests = [];
const uploadedBudgets = [];
let fixtureRole = 'system-admin';
const budgetRows = [{ cost_center_code: 'TEST-CC', department: 'Browser department', name: 'Learning materials', code: 'BL-001', amount: '1250.50' }];
async function send(method, params = {}) {
  const result = await new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(Error('Timed out: ' + method));
    }, 30000);
    pending.set(id, {
      resolve: (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      reject,
    });
    ws.send(JSON.stringify({ id, method, params }));
  });
  if (method === 'Emulation.setDeviceMetricsOverride') {
    await send('Emulation.setPageScaleFactor', { pageScaleFactor: 1 });
  }
  return result;
}
const fixture = (id, status) => ({
  id,
  reference: `CT-TEST-${id}`,
  title: id === 1 ? 'Browser maintenance contract' : 'Browser pending contract',
  supplier: 1,
  supplier_name: 'Browser supplier',
  department: 1,
  department_name: 'Browser department',
  kind: 'SERVICES',
  value: '250000.00',
  currency: 'UGX',
  start_date: '2026-01-01',
  end_date: '2027-12-31',
  notice_days: 30,
  description: 'Browser-only service agreement',
  obligations: 'Monthly inspection report',
  status,
  display_status: status === 'APPROVED' ? 'Active' : 'Pending approval',
  added_by: 'Browser reviewer',
  created_at: '2026-11-10T08:00:00Z',
  updated_at: '2026-11-10T08:00:00Z',
  milestones: [],
  documents: [],
  evidence: [],
  change_requests: [],
  events: [
    {
      id: 1,
      action: 'CREATED',
      reason: '',
      changes: {},
      actor_name: 'Browser reviewer',
      created_at: '2026-11-10T08:00:00Z',
    },
  ],
});
const records = [fixture(1, 'APPROVED'), fixture(2, 'PENDING')];
ws.onmessage = async (event) => {
  const message = JSON.parse(event.data);
  if (message.id) {
    const callback = pending.get(message.id);
    if (callback) {
      pending.delete(message.id);
      if (message.error) callback.reject(message.error);
      else callback.resolve(message.result);
    }
  }
  if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails);
  if (message.method !== 'Fetch.requestPaused') return;
  const { requestId, request } = message.params;
  const path = new URL(request.url).pathname.replace(/^\/backend/, '');
  let result = { results: [], next: null, count: 0 };
  if (path === '/api/budget-submissions/options/') result = {
    cost_centers: [{ id: 1, code: 'TEST-CC', name: 'Learning', department_id: 1, department__name: 'Browser department' }],
    financial_years: [{ id: 1, name: '2026/2027' }],
  };
  if (path === '/api/budget-submissions/extract/') result = { rows: budgetRows };
  if (path === '/api/budget-submissions/') {
    if (request.method === 'POST') {
      const item = { id: 1, title: 'Browser budget', financial_year: 1, financial_year_name: '2026/2027',
        rows: budgetRows, submitted_by: 'Browser reviewer', total: '1250.50', status: 'Pending Finance',
        created_at: '2026-11-12T10:00:00Z', decisions: [], has_document: true, original_name: 'budget.csv', can_decide: false };
      uploadedBudgets.push(item); result = item; mutations.push(path);
    } else {
      const role = fixtureRole;
      result = uploadedBudgets.map(item => ({ ...item, can_decide: (role === 'finance' && item.status === 'Pending Finance') || (role === 'cfo' && item.status === 'Pending CFO') }));
    }
  }
  if (/^\/api\/budget-submissions\/\d+\/review\/$/.test(path)) {
    const item = uploadedBudgets[0];
    item.status = item.status === 'Pending Finance' ? 'Pending CFO' : 'Approved';
    result = { ...item, can_decide: false }; mutations.push(path);
  }
  if (path.startsWith('/api/requisition-lookups/')) result = [];
  if (path === '/api/requisitions/budget/') result = {
    department: { id: 1, name: 'Browser department', code: 'BROWSER' }, has_budget: true,
    allocated: '1500.50', pending: '0.00', committed: '0.00', spent: '0.00', available: '1500.50',
    utilization_percent: '0.00', financial_year: { id: 1, name: '2026/2027', start_date: '2026-07-01', end_date: '2027-06-30', is_closed: false },
    available_years: [{ id: 1, name: '2026/2027' }], cost_centers: [],
  };
  if (path === '/auth/session/' || path === '/api/auth/session/') {
    const role = await evaluate(
      `new URLSearchParams(location.search).get('previewRole') || 'system-admin'`,
    );
    fixtureRole = role;
    const roles = {
      'system-admin': 'System Administrator',
      'general-user': 'General User',
      supplier: 'Supplier',
      'procurement-officer': 'Procurement Officer',
      finance: 'Finance',
      'budget-holder': 'Budget Holder',
      cfo: 'Chief Financial Officer',
      'store-manager': 'Store Manager',
      'contract-officer': 'Contract Officer',
      'department-head': 'Department Head',
    };
    const loggedOut = await evaluate(`new URLSearchParams(location.search).has('unauthenticated')`);
    result = {
      authenticated: !loggedOut,
      user: loggedOut
        ? null
        : {
            id: '1',
            name: 'Browser reviewer',
            email: 'browser@example.test',
            roles: [roles[role]],
          },
      csrfToken: 'browser-csrf',
    };
  }
  if (path === '/api/users/me/')
    result = {
      username: 'browser-reviewer',
      full_name: 'Browser reviewer',
      email: 'browser@example.test',
      photo_url: '',
    };
  if (path === '/api/suppliers/' || path === '/api/departments/')
    result = [
      { id: 1, name: path.includes('suppliers') ? 'Browser supplier' : 'Browser department' },
    ];
  if (path === '/api/department/dashboard/')
    result = {
      department: { id: 1, name: 'Browser department', code: 'BROWSER' },
      total_requests: 0,
      requests_by_status: {},
      requests: [],
      pending_approvals_count: 0,
      pending_approvals: [],
      budget: {
        department_id: 1,
        available: false,
        status: 'awaiting_budget_holder',
        allocated: null,
        spent: null,
        remaining: null,
        reason: 'No allocation in browser fixture',
      },
      recent_activity: [],
    };
  if (path === '/api/configuration/workspace/')
    result = {
      records: {},
      schools: [],
      changes: [],
      financial_year: null,
      summary: { organisational_units: 0, allocation: null, drafts: 0, pending_review: 0 },
      users: [],
      approval_levels: [],
      notification_events: [],
      audit: [],
      current_user_id: null,
      current_user_name: '',
      today: '2026-11-10',
      open_access: true,
    };
  if (path === '/api/reports/types/') result = [];
  if (path === '/api/finance/budget-dashboard/')
    result = {
      calculation_basis: 'Browser-only fixture',
      financial_years: [],
      campuses: [],
      departments: [],
      summary: { allocated: null, committed: null, spent: null, remaining: null },
      monthly_spend: [],
      department_budgets: [],
    };
  if (path === '/api/contracts/') {
    if (request.method === 'POST') {
      const body = request.postData?.startsWith('{') ? JSON.parse(request.postData) : {};
      if (!request.postData?.startsWith('{')) {
        for (const match of (request.postData || '').matchAll(/name="([^"]+)"\r\n\r\n([^\r]*)/g))
          body[match[1]] = match[2];
      }
      const row = {
        ...fixture(3, 'DRAFT'),
        ...body,
        id: 3,
        reference: 'CT-TEST-3',
        display_status: 'Draft',
      };
      records.push(row);
      if (request.postData?.includes('filename="agreement.txt"'))
        row.documents.push({
          id: 1,
          title: 'Original agreement',
          file: 'agreement.txt',
          added_by: 'Browser reviewer',
          uploaded_at: '2026-11-10T10:00:00Z',
        });
      result = row;
      mutations.push(path);
    } else result = records;
  }
  if (path === '/api/contracts/extract/')
    result = {
      file_name: 'agreement.txt',
      fields: {
        title: 'Extracted maintenance agreement',
        supplier: 1,
        department: 1,
        kind: 'SERVICES',
        value: '500000.00',
        start_date: '2026-11-10',
        end_date: '2027-11-10',
        notice_days: 30,
        description: 'Monthly maintenance visits',
        obligations: 'Signed inspection report',
      },
      warnings: ['Review every suggested detail before saving.'],
      text_preview: 'Contract title: Extracted maintenance agreement',
    };
  const match = path.match(/^\/api\/contracts\/(\d+)\/(.*)$/);
  if (match) {
    const row = records.find((item) => item.id === Number(match[1]));
    const resource = match[2];
    if (request.method === 'GET') result = row;
    else {
      mutations.push(path);
      const body = request.postData?.startsWith('{') ? JSON.parse(request.postData) : {};
      if (resource === 'actions/') {
        row.status = {
          APPROVE: 'APPROVED',
          SUBMIT: 'PENDING',
          RETURN: 'RETURNED',
          REJECT: 'REJECTED',
        }[body.action];
        row.display_status =
          row.status === 'APPROVED'
            ? 'Active'
            : row.status === 'PENDING'
              ? 'Pending approval'
              : row.status;
        row.events.push({
          id: row.events.length + 1,
          action: body.action,
          reason: body.reason,
          changes: {},
          actor_name: 'Browser reviewer',
          created_at: '2026-11-10T09:00:00Z',
        });
        result = row;
      } else if (resource === 'milestones/') {
        result = { ...body, id: 1, completed_at: null, completion_notes: '' };
        row.milestones.push(result);
      } else if (resource === 'documents/') {
        result = {
          id: 1,
          title: 'Browser agreement',
          file: '/agreement.pdf',
          added_by: 'Browser reviewer',
          uploaded_at: '2026-11-10T09:00:00Z',
        };
        row.documents.push(result);
      } else if (resource === 'changes/') {
        result = {
          ...body,
          id: 1,
          status: 'PENDING',
          decision_reason: '',
          added_by: 'Browser reviewer',
          created_at: '2026-11-10T09:00:00Z',
        };
        row.change_requests.push(result);
        row.pending_changes = row.change_requests.filter(
          (item) => item.status === 'PENDING',
        ).length;
      }
    }
  }
  let responseCode = 200;
  if (['/api/cost-centers/', '/api/campuses/', '/api/departments/', '/api/users/', '/api/configuration/workspace/', '/api/admin/dashboard/summary/'].includes(path) && await evaluate(`new URLSearchParams(location.search).get('previewRole') === 'budget-holder'`)) {
    if (await evaluate(`Boolean(document.querySelector('.budget-holder-overview'))`)) budgetOverviewAdminRequests.push(path);
    responseCode = 403;
    result = { detail: 'System administrator access is required.' };
  }
  await send('Fetch.fulfillRequest', {
    requestId,
    responseCode,
    responseHeaders: [{ name: 'Content-Type', value: 'application/json' }],
    body: Buffer.from(JSON.stringify(result)).toString('base64'),
  }).catch((error) => {
    if (error?.message !== 'Invalid InterceptionId.') throw error;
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
const settle = () => new Promise((resolve) => setTimeout(resolve, 350));
async function until(expression) {
  for (let attempt = 0; attempt < 60; attempt++) {
    if (await evaluate(expression)) return;
    await settle();
  }
  throw Error('Condition did not become true: ' + expression);
}
async function click(text, selector = 'button') {
  await evaluate(
    `(()=>{const node=[...document.querySelectorAll(${JSON.stringify(selector)})].find(node=>node.textContent.trim()===${JSON.stringify(text)}||node.getAttribute('aria-label')===${JSON.stringify(text)});if(!node)throw Error('Missing control: '+${JSON.stringify(text)});node.click();})()`,
  );
  await settle();
}
async function fill(fields) {
  await evaluate(
    `(()=>{const form=document.querySelector('dialog.operations-dialog[open] form');for(const [name,value] of Object.entries(${JSON.stringify(fields)})){const control=form.elements.namedItem(name);if(!control)throw Error('Missing field '+name);control.value=value;control.dispatchEvent(new Event('change',{bubbles:true}));}})()`,
  );
}
async function save() {
  await evaluate(`document.querySelector('dialog.operations-dialog[open] form').requestSubmit()`);
  await until(`!document.querySelector('dialog.operations-dialog[open]')`);
  await settle();
}
async function screenshot(name) {
  const result = await send('Page.captureScreenshot', { format: 'png' });
  const directory = new URL('../node_modules/.tmp/contracts-browser-evidence/', import.meta.url);
  await mkdir(directory, { recursive: true });
  await writeFile(new URL(name + '.png', directory), Buffer.from(result.data, 'base64'));
}
try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Fetch.enable', {
    patterns: [{ urlPattern: '*/backend/*', requestStage: 'Request' }],
  });
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `localStorage.setItem('greenhill.pms.theme','light');localStorage.setItem('greenhill.pms.sidebar-collapsed','false');`,
  });
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await send('Page.navigate', { url: app + '/?previewRole=contract-officer' });
  await until(
    `Boolean(document.querySelector('.operations-chart-grid')) && document.body.textContent.includes('Sample data')`,
  );
  assert.ok(
    await evaluate(`document.body.textContent.includes('School network maintenance')`),
    'Temporary preview populates the register',
  );
  assert.ok(
    await evaluate(
      `(()=>{const frame=document.querySelector('.operations-shell').getBoundingClientRect();return frame.x===0&&frame.y===0&&Math.abs(frame.width-innerWidth)<1})()`,
    ),
    'Application fills the viewport without the reference backdrop',
  );
  assert.equal(
    await evaluate(`getComputedStyle(document.querySelector('.topbar')).borderBottomWidth`),
    '0px',
  );
  await new Promise((resolve) => setTimeout(resolve, 1800));
  assert.equal(
    await evaluate(`document.querySelectorAll('.overview-status-chart li').length`),
    7,
    'Status legend preserves the actual contract lifecycle states',
  );
  assert.equal(
    await evaluate(`document.querySelector('.overview-chart-centre strong').textContent.trim()`),
    '12',
    'Donut centre shows the total number of contracts',
  );
  assert.equal(
    await evaluate(
      `[...document.querySelectorAll('.overview-status-chart li strong')].reduce((total, node) => total + Number(node.textContent), 0)`,
    ),
    12,
    'Summary outcomes account for every contract',
  );
  assert.ok(
    await evaluate(
      `['Active','Pending approval','Expiring soon','Returned','Rejected','Closed','Expired'].every(name => [...document.querySelectorAll('.overview-status-chart li')].some(node => node.textContent.includes(name)))`,
    ),
    'No lifecycle status is merged into an approval outcome',
  );
  assert.ok(
    await evaluate(
      `document.querySelector('.overview-status-chart').closest('.operations-panel').getBoundingClientRect().height<320`,
    ),
    'Detailed statuses retain a compact chart card',
  );
  await screenshot('contract-sample-overview');
  await click('Contracts', '.operational-navigation button');
  await until(`document.querySelectorAll('.contract-portfolio-card').length===12`);
  assert.ok(
    await evaluate(
      `parseFloat(getComputedStyle(document.querySelector('.contract-focus-card strong')).fontSize)>=24`,
    ),
    'Action counters remain visually prominent',
  );
  await screenshot('contract-workspace-light');
  await evaluate(`document.querySelector('.contract-portfolio-card h3 button').click()`);
  await until(`Boolean(document.querySelector('.contract-detail-drawer[open]'))`);
  assert.equal(
    await evaluate(
      `document.querySelectorAll('.contract-detail-drawer .operations-tabs button').length`,
    ),
    6,
    'One drawer contains information, milestones, documents, changes, sign-off and history',
  );
  await screenshot('contract-detail-drawer-light');
  await click('Close details', '.contract-detail-drawer button');
  await until(`!document.querySelector('.contract-detail-drawer[open]')`);
  assert.equal(
    await evaluate(`document.querySelectorAll('.contract-portfolio-card').length`),
    12,
    'Closing details preserves the portfolio',
  );
  await click('Overview', '.operational-navigation button');
  await click('New contract');
  await click('Enter details manually', 'dialog.operations-dialog[open] button');
  await fill({
    title: 'Preview only',
    kind: 'SERVICES',
    supplier: '1',
    department: '1',
    value: '500000',
    notice_days: '30',
    start_date: '2026-11-10',
    end_date: '2027-11-10',
    description: 'Visual preview only',
    obligations: 'Sample obligation',
  });
  await evaluate(`document.querySelector('dialog.operations-dialog[open] form').requestSubmit()`);
  await until(
    `document.querySelector('dialog.operations-dialog[open]')?.textContent.includes('Switch to Live data')`,
  );
  assert.equal(mutations.length, 0, 'Preview records cannot write to the backend');
  await click('Cancel', 'dialog.operations-dialog[open] button');
  await click('Use live data');
  await until(
    `Boolean(document.querySelector('.operations-chart-grid')) && document.body.textContent.includes('Browser maintenance contract')`,
  );
  assert.equal(
    await evaluate(`document.querySelectorAll('[aria-label="Dashboard summary"] article').length`),
    4,
  );
  assert.equal(
    await evaluate(`document.querySelectorAll('.operations-chart-grid > section').length`),
    3,
  );
  if (await evaluate(`Boolean(document.querySelector('[aria-label="Expand sidebar"]'))`))
    await click('Expand sidebar');
  await new Promise((resolve) => setTimeout(resolve, 1800));
  await screenshot('contract-overview-light-desktop');
  for (const width of [1440, 1280, 1024, 960, 768, 375, 320]) {
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: width < 600,
    });
    await settle();
    if (!(await evaluate(`document.documentElement.scrollWidth<=innerWidth+1`))) {
      await screenshot('overflow-' + width);
      console.log(
        await evaluate(
          `JSON.stringify({viewport:innerWidth,document:document.documentElement.scrollWidth,body:document.body.scrollWidth,nodes:[...document.querySelectorAll('.app, main, .operations-bottom-grid, .operations-panel, .operations-table-scroll, .app-sidebar')].map(e=>({cls:e.className,width:e.getBoundingClientRect().width,scroll:e.scrollWidth,overflow:getComputedStyle(e).overflowX,position:getComputedStyle(e).position,transform:getComputedStyle(e).transform}))})`,
        ),
      );
      console.log(
        await evaluate(
          `JSON.stringify([...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1&&getComputedStyle(e).position!=='fixed').map(e=>({tag:e.tagName,class:e.className,right:e.getBoundingClientRect().right,width:e.getBoundingClientRect().width})).slice(0,16))`,
        ),
      );
      assert.fail(`Contract overview fits ${width}px`);
    }
  }
  await screenshot('contract-overview-light-mobile');
  assert.ok(
    await evaluate(
      `document.querySelector('.operations-global-search').getBoundingClientRect().width>80`,
    ),
    'Mobile search remains usable',
  );
  assert.ok(
    await evaluate(
      `document.querySelector('.operations-settings-button').getBoundingClientRect().width>20`,
    ),
    'Mobile settings remains visible',
  );
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await evaluate(`document.querySelector('.operational-account').open=true`);
  await click('Dark mode', '.operational-account-menu button');
  assert.ok(await evaluate(`document.querySelector('.operations-shell.dark')!==null`));
  await screenshot('contract-overview-dark-desktop');
  await click('New contract');
  await evaluate(
    `(()=>{const transfer=new DataTransfer();transfer.items.add(new File(['Contract title: Extracted maintenance agreement'],'agreement.txt',{type:'text/plain'}));const input=document.querySelector('input[aria-label="Upload contract document"]');input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));})()`,
  );
  await until(
    `document.querySelector('dialog.operations-dialog[open] input[name="title"]')?.value==='Extracted maintenance agreement'`,
  );
  assert.equal(
    await evaluate(
      `document.querySelector('dialog.operations-dialog[open] input[name="value"]').value`,
    ),
    '500000.00',
    'Uploaded document prefills review fields',
  );
  await screenshot('contract-document-review');
  await until(
    `document.querySelector('dialog.operations-dialog[open] select[name="supplier"]')?.options.length>1`,
  );
  await fill({
    title: 'Browser registered contract',
    kind: 'SERVICES',
    supplier: '1',
    department: '1',
    value: '500000',
    notice_days: '30',
    start_date: '2026-11-10',
    end_date: '2027-11-10',
    description: 'Browser-only registration',
    obligations: 'Annual service report',
  });
  await save();
  assert.equal(records.length, 3);
  await until(`document.body.textContent.includes('CT-TEST-3')`);
  assert.equal(
    records[2].documents.length,
    1,
    'Original agreement is attached during registration',
  );
  await click('Upload document');
  await fill({ title: 'Browser agreement' });
  await evaluate(
    `(()=>{const transfer=new DataTransfer();transfer.items.add(new File(['%PDF-1.4'],'agreement.pdf',{type:'application/pdf'}));document.querySelector('dialog.operations-dialog[open] input[type="file"]').files=transfer.files;})()`,
  );
  await save();
  assert.equal(records[2].documents.length, 2);
  await click('Send for approval');
  await fill({ reason: 'Agreement checked' });
  await save();
  assert.equal(records[2].status, 'PENDING');
  await click('Approve contract');
  await fill({ reason: 'Terms accepted' });
  await save();
  assert.equal(records[2].status, 'APPROVED');
  await click('Milestones', '.operations-tabs button');
  await click('Add milestone');
  await fill({ title: 'Quarterly report', due_date: '2027-01-10', obligation: 'Signed report' });
  await save();
  assert.equal(records[2].milestones.length, 1);
  await click('Changes', '.operations-tabs button');
  await click('Propose change');
  await fill({
    kind: 'RENEWAL',
    proposed_end_date: '2028-11-10',
    reason: 'Continue required services',
  });
  await save();
  assert.equal(records[2].change_requests.length, 1);
  assert.equal(
    records[2].end_date,
    '2027-11-10',
    'A proposal does not silently change the approved contract',
  );
  await click('History', '.operations-tabs button');
  assert.ok(await evaluate(`document.body.textContent.includes('Terms accepted')`));
  await click('Close details', '.contract-detail-drawer button');
  await until(
    `!document.querySelector('.contract-detail-drawer[open]') && Boolean(document.querySelector('.operations-chart-grid'))`,
  );
  assert.ok(
    await evaluate(`!new URLSearchParams(location.search).has('contractId')`),
    'Closing the drawer restores the same workspace and clears the selected detail',
  );
  await click('Contracts', '.operational-navigation button');
  await until(`Boolean(document.querySelector('.contract-card-grid'))`);
  assert.equal(
    await evaluate(
      `document.querySelectorAll('.operational-navigation section:first-child button').length`,
    ),
    2,
    'Contract management has only two main destinations',
  );
  assert.ok(
    await evaluate(
      `Boolean(document.querySelector('.contract-workspace-hero')) && document.querySelectorAll('.contract-focus-card').length===3`,
    ),
    'Workspace combines portfolio summary, action queues and contracts',
  );
  await screenshot('contract-workspace-dark');
  await click('Reviews', '.contract-workspace-tabs button');
  assert.equal(
    await evaluate(`document.querySelectorAll('.contract-portfolio-card').length`),
    2,
    'Review queue includes pending contracts/changes, not all approved contracts',
  );
  for (const width of [1440, 1024, 768, 375, 320]) {
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: width < 600,
    });
    await settle();
    assert.ok(
      await evaluate(`document.documentElement.scrollWidth<=innerWidth+1`),
      'Consolidated contract workspace fits ' + width,
    );
  }
  await evaluate(`document.querySelector('.contract-portfolio-card h3 button').click()`);
  await until(`Boolean(document.querySelector('.contract-detail-drawer[open]'))`);
  assert.ok(
    await evaluate(
      `document.querySelector('.contract-detail-drawer').getBoundingClientRect().width<=innerWidth`,
    ),
    'Contract detail drawer fits mobile',
  );
  await click('Close details', '.contract-detail-drawer button');
  await click('Create Requisition', '.operational-navigation button');
  await until(`Boolean(document.querySelector('#create-requisition-title'))`);
  assert.equal(
    await evaluate(`document.querySelectorAll('nav[aria-label="Request steps"] button').length`),
    5,
    'Merged requisition form retains all five steps and final review',
  );
  assert.ok(
    await evaluate(`!document.querySelector('select[name="costCentre"]')`),
    'Purchase request does not reintroduce the removed cost-centre field',
  );
  await send('Page.navigate', { url: app + '/?previewRole=department-head' });
  await until(`Boolean(document.querySelector('.department-head-screen'))`);
  for (const width of [1440, 960, 375]) {
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: width < 600,
    });
    await settle();
    assert.ok(
      await evaluate(`document.documentElement.scrollWidth<=innerWidth+1`),
      'Department Head fits ' + width,
    );
    if (width === 1440) {
      assert.equal(await evaluate(`getComputedStyle(document.querySelector('.overview-metrics')).gridTemplateColumns.split(' ').length`), 4, 'Department Head uses the shared desktop metric row');
      assert.equal(await evaluate(`getComputedStyle(document.querySelector('.overview-charts')).gridTemplateColumns.split(' ').length`), 3, 'Department Head uses the shared desktop chart row');
    }
    if (width === 1440 || width === 375) await screenshot('department-head-overview-' + width);
  }
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await click('Budgets', '.operational-navigation button');
  await until(`document.body.innerText.includes('Live approved department budget')`);
  assert.ok(await evaluate(`!document.body.innerText.includes('local sample information')`), 'Department Head budget reads the live shared snapshot');
  assert.ok(await evaluate(`document.body.innerText.includes('1,501')`), 'Department Head sees the approved allocation');
  for (const role of [
    'system-admin',
    'general-user',
    'supplier',
    'procurement-officer',
    'finance',
    'budget-holder',
    'cfo',
    'store-manager',
  ]) {
    await send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await send('Page.navigate', { url: app + '/?previewRole=' + role });
    await until(`Boolean(document.querySelector('.app-shell'))`);
    const original = ['system-admin', 'general-user', 'supplier'].includes(role);
    if (!original) {
      if (role !== 'store-manager') {
        await until(`Boolean(document.querySelector('.shared-overview'))`);
        assert.equal(await evaluate(`getComputedStyle(document.querySelector('.shared-overview')).fontFamily.includes('Montserrat')`), true, role + ' uses shared Montserrat typography');
        assert.equal(await evaluate(`document.querySelectorAll('.shared-overview .overview-metrics > article').length`), 4, role + ' preserves its four metrics');
        assert.ok(await evaluate(`[...document.querySelectorAll('.overview-metric-value')].every(node=>node.getBoundingClientRect().height <= parseFloat(getComputedStyle(node).lineHeight)+1)`), role + ' keeps each summary value on one line');
      }
      if (role === 'budget-holder') {
        await until(`!document.querySelector('.bho-refresh:disabled')`);
        assert.deepEqual(budgetOverviewAdminRequests, [], 'Budget Holder Overview never requests administrator-only resources');
        assert.ok(await evaluate(`!document.querySelector('.budget-holder-overview [role="alert"]')`), 'Budget Holder Overview loads without an administrator-access banner');
        assert.equal(await evaluate(`document.querySelectorAll('.budget-holder-overview .overview-metrics button').length`), 4, 'Shared Budget Holder metric cards retain their existing actions');
        assert.deepEqual(await evaluate(`[...document.querySelectorAll('.operational-navigation button')].map(node=>node.textContent.trim())`), ['Overview', 'Approval queue', 'Budget', 'Reports', 'Create Requisition', 'Item Categorization', 'My Requests', 'Drafts']);
        await click('Budget', '.operational-navigation button');
        await until(`document.body.innerText.includes('Department Budget Balances')`);
        await click('Reports', '.operational-navigation button');
        await until(`document.body.innerText.includes('Generate a report')`);
        await click('Overview', '.operational-navigation button');
        await until(`Boolean(document.querySelector('.budget-holder-overview'))`);
        assert.deepEqual(await evaluate(`[...document.querySelectorAll('.bho-status-panel .overview-status-legend li')].map(node=>Math.round(node.getBoundingClientRect().height))`), [40, 40, 40], 'Status rows keep reference spacing rather than stretching with the card');
        assert.deepEqual(await evaluate(`[...document.querySelectorAll('.bho-utilization-panel .overview-gauge-values span')].map(node=>node.textContent)`), ['Used', 'Total'], 'Budget values use the same two-figure layout as the reference');
        assert.ok(await evaluate(`[...document.querySelectorAll('.overview-charts > article')].every(node=>Math.abs(node.getBoundingClientRect().height-240)<1)`), 'Budget Holder chart cards share the reference height');
      }
      assert.ok(
        await evaluate(
          `Boolean(document.querySelector('.operational-sidebar-footer .operational-account'))`,
        ),
        role + ' has the shared bottom account menu',
      );
      assert.ok(
        await evaluate(
          `!document.querySelector('.topbar .header-create-request') && !document.querySelector('.topbar .header-role-preview')`,
        ),
        role + ' keeps the operational top bar minimal',
      );
    }
    assert.ok(
      await evaluate(
        `Boolean(document.querySelector(${JSON.stringify(original ? '.non-approver-shell' : '.operations-shell')}))`,
      ),
      role + ' uses the correct shared frame',
    );
    for (const width of [1440, 960, 375]) {
      await send('Emulation.setDeviceMetricsOverride', {
        width,
        height: 1000,
        deviceScaleFactor: 1,
        mobile: width < 600,
      });
      await settle();
      if (!original && role !== 'store-manager' && (width === 1440 || width === 375)) {
        await screenshot(role + '-overview-' + width);
      }
      assert.ok(
        await evaluate(`document.documentElement.scrollWidth<=innerWidth+1`),
        role + ' fits ' + width,
      );
    }
  }
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: app + '/?previewRole=budget-holder' });
  await until(`Boolean(document.querySelector('.budget-holder-overview'))`);
  await click('Budget', '.operational-navigation button');
  await until(`Boolean(document.querySelector('.budget-submissions'))`);
  await until(`!document.querySelector('.budget-submissions button:disabled')`);
  await click('Add budget', '.budget-submissions button');
  await evaluate(`(()=>{
    const title=document.querySelector('.budget-upload-fields input');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(title,'Browser budget');
    title.dispatchEvent(new Event('input',{bubbles:true}));
    const year=document.querySelector('.budget-upload-fields select');
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(year,'1');
    year.dispatchEvent(new Event('change',{bubbles:true}));
    const input=document.querySelector('.budget-upload-file input');
    const transfer=new DataTransfer();
    transfer.items.add(new File(['Cost centre code,Budget line,Amount\\nTEST-CC,Learning materials,1250.50'], 'budget.csv', {type:'text/csv'}));
    input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));
  })()`);
  await until(`Boolean(document.querySelector('input[aria-label="Budget line 1"]'))`);
  for (const theme of ['light','dark']) {
    if (await evaluate(`Boolean(document.querySelector('.operations-shell.dark'))`) !== (theme === 'dark')) {
      await evaluate(`document.querySelector('.operational-account').open=true`);
      await click(theme === 'dark' ? 'Dark mode' : 'Light mode', '.operational-account-menu button');
    }
    for (const width of [1440, 1024, 768, 375, 320]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: width < 600 });
      await send('Emulation.setPageScaleFactor', { pageScaleFactor: 1 });
      await settle();
      assert.ok(await evaluate(`document.documentElement.scrollWidth<=innerWidth+1`), 'Budget upload fits '+width);
      assert.ok(await evaluate(`document.querySelector('.budget-upload-form > footer').getBoundingClientRect().height>36`), 'Budget submission actions remain visible');
      assert.ok(await evaluate(`[...document.querySelectorAll('.budget-upload-fields input,.budget-upload-fields select')].every(n=>n.clientHeight>=36)`), 'Budget form inputs do not clip text');
      if (width === 375 || width === 1440) await screenshot('budget-upload-'+theme+'-'+width);
    }
  }
  await click('Review budget', '.budget-upload-form button');
  await until(`document.querySelector('.budget-upload-steps [aria-current]')?.textContent.includes('Review')`);
  assert.ok(await evaluate(`document.querySelector('.budget-upload-form').innerText.includes('UGX 1,250.5')`));
  await click('Send for approval', '.budget-upload-form button');
  await until(`document.querySelector('.budget-submission-list').innerText.includes('Pending Finance')`);
  for (const [role, action, status] of [['finance','Approve & send to CFO','Pending CFO'], ['cfo','Approve budget','Approved']]) {
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: app + '/?previewRole='+role });
    await until(`Boolean(document.querySelector('.shared-overview'))`);
    await click('Approval queue', '.operational-navigation button');
    await until(`document.querySelector('.budget-submission-list')?.innerText.includes('Browser budget')`);
    await evaluate(`document.querySelector('.budget-submission-item').open=true`);
    await click(action, '.budget-submissions button');
    await until(`document.querySelector('.budget-submission-list').innerText.includes(${JSON.stringify(status)})`);
  }
  await send('Page.navigate', { url: app + '/?unauthenticated=1' });
  await until(`Boolean(document.querySelector('input#password'))`);
  assert.ok(
    await evaluate(`!document.querySelector('.app-shell')`),
    'Unauthenticated visitors see the incoming login page',
  );
  assert.equal(errors.length, 0, JSON.stringify(errors));
  assert.ok(mutations.length >= 6);
  console.log(
    'PASS shared role layouts, light/dark themes and responsive navigation; contract workflows; live Department Head budgets; budget upload, preview, Finance review and CFO approval at 320–1440px. Every backend request intercepted.',
  );
} catch (error) {
  console.log(await evaluate('document.body.innerText.slice(0, 5000)'));
  console.log(errors);
  throw error;
} finally {
  await send('Page.close').catch(() => {});
  ws.close();
}
