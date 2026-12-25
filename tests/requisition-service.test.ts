import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiClient, ApiError } from '../src/api/requisitions/ApiClient.ts';
import { RequisitionService, type SavedRequisition } from '../src/api/requisitions/RequisitionService.ts';
import { createEmptyForm } from '../src/types/requisition.ts';

class RecordingApiClient extends ApiClient {
  calls: { method: string; path: string; body?: unknown }[] = [];
  response: SavedRequisition = { id: 17, status: 'DRAFT' };
  preview: unknown = { ready: true, issues: [], setup_issues: [], warnings: [] };

  override async get<T>(path: string): Promise<T> {
    this.calls.push({ method: 'GET', path });
    return this.preview as T;
  }

  override async post<T>(path: string, body?: unknown): Promise<T> {
    this.calls.push({ method: 'POST', path, body });
    return this.response as T;
  }

  override async patch<T>(path: string, body?: unknown): Promise<T> {
    this.calls.push({ method: 'PATCH', path, body });
    return this.response as T;
  }
}

test('saving creates a backend draft and never submits it', async () => {
  const client = new RecordingApiClient();
  const service = new RequisitionService(client);

  const saved = await service.saveDraft(createEmptyForm());

  assert.deepEqual(saved, { id: 17, status: 'DRAFT' });
  assert.equal(client.calls.length, 1);
  assert.equal(client.calls[0].method, 'POST');
  assert.equal(client.calls[0].path, '/api/requisitions/');
  assert.deepEqual(client.calls[0].body, {
    is_emergency: false,
    is_non_catalogue: false,
    emergency_justification: '',
    title: '',
    campus: '',
    school: null,
    cost_centre: '',
    category: '',
    selected_category: '',
    justification: '',
    required_date: null,
    comments: '',
    department: null,
    request_type: '',
    items: [],
  });
});

test('saving an existing draft patches its ID without creating a duplicate', async () => {
  const client = new RecordingApiClient();
  const service = new RequisitionService(client);

  await service.saveDraft(createEmptyForm(), 17);

  assert.equal(client.calls.length, 1);
  assert.equal(client.calls[0].method, 'PATCH');
  assert.equal(client.calls[0].path, '/api/requisitions/17/');
});

test('submission is separate and requires a confirmed submitted response', async () => {
  const client = new RecordingApiClient();
  client.response = { id: 17, status: 'SUBMITTED' };
  const service = new RequisitionService(client);

  await service.submit(17);

  assert.deepEqual(client.calls, [
    { method: 'POST', path: '/api/requisitions/17/submit/', body: undefined },
  ]);

  client.response = { id: 17, status: 'DRAFT' };
  await assert.rejects(service.submit(17), /did not confirm.*submitted/i);
});

test('save rejects a response that does not confirm draft persistence', async () => {
  const client = new RecordingApiClient();
  client.response = { id: 17, status: 'SUBMITTED' };
  const service = new RequisitionService(client);

  await assert.rejects(
    service.saveDraft(createEmptyForm()),
    /did not save.*as a draft/i,
  );
});
test('owner-scoped drafts use the my routes for saving and submission', async () => {
  const client = new RecordingApiClient();
  const service = new RequisitionService(client, '/api/requisitions/my/');

  await service.saveDraft(createEmptyForm());
  await service.saveDraft(createEmptyForm(), 17);
  client.response = { id: 17, status: 'SUBMITTED' };
  await service.submit(17);

  assert.deepEqual(client.calls.map(({ method, path }) => [method, path]), [
    ['POST', '/api/requisitions/my/'],
    ['PATCH', '/api/requisitions/my/17/'],
    ['POST', '/api/requisitions/my/17/submit/'],
  ]);
});


test('preview preserves non-blocking staffing warnings on the owner-scoped route', async () => {
  const client = new RecordingApiClient();
  const service = new RequisitionService(client, '/api/requisitions/my/');
  const warnings = [
    'No reviewer other than you can review ICT yet. The request waits until one is assigned.',
    'Not enough approvers hold the higher approval role yet. The request waits until they are assigned.',
  ];
  client.preview = { ready: true, issues: [], setup_issues: [], warnings };
  assert.deepEqual(await service.previewRouting(17), warnings);
  assert.deepEqual(client.calls, [{ method: 'GET', path: '/api/requisitions/my/17/routing-preview/' }]);
});

test('preview defaults to no warnings for a ready response from an older server', async () => {
  const client = new RecordingApiClient();
  const service = new RequisitionService(client);
  client.preview = { ready: true, issues: [], setup_issues: [] };
  assert.deepEqual(await service.previewRouting(17), []);
});

test('blocking setup issues remain blocking even when staffing warnings are present', async () => {
  const client = new RecordingApiClient();
  const service = new RequisitionService(client);
  const issues = [{ line_id: 1, line_index: 0, messages: ['Quantity or service duration must be positive.'] }];
  const setup_issues = [{ budget: 'The school/shop budget cannot cover this request.' }];
  client.preview = { ready: false, issues, setup_issues, warnings: ['Pending reviewer'] };
  await assert.rejects(service.previewRouting(17), (error: unknown) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 400);
    assert.deepEqual(error.body, { routing_issues: issues, setup_issues });
    return true;
  });
});
