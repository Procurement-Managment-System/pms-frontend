import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiClient } from '../src/api/requisitions/ApiClient.ts';
import { RequisitionService, type SavedRequisition } from '../src/api/requisitions/RequisitionService.ts';
import { createEmptyForm } from '../src/types/requisition.ts';

class RecordingApiClient extends ApiClient {
  calls: { method: string; path: string; body?: unknown }[] = [];
  response: SavedRequisition = { id: 17, status: 'DRAFT' };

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
