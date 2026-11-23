import assert from 'node:assert/strict';
import test from 'node:test';
import {
  notificationRequisitionId,
  notificationIsCatalogue,
  type NotificationRecord,
} from '../src/api/activity/notificationsModel.ts';

const notification: NotificationRecord = {
  id: 12,
  event: 'delivered',
  title: 'Delivery recorded',
  message: 'Please verify the delivery.',
  related_type: 'requisitions.Requisition',
  related_id: '48',
  is_read: false,
  created_at: '2026-10-18T08:00:00Z',
};

test('catalogue and category alerts open the catalogue review flow without treating requests as catalogues', () => {
  assert.equal(
    notificationIsCatalogue({ ...notification, related_type: 'catalogue.CatalogueSubmission' }),
    true,
  );
  assert.equal(
    notificationIsCatalogue({
      ...notification,
      related_type: 'configuration.ConfigurationChange',
      title: 'Category approval required',
    }),
    true,
  );
  assert.equal(notificationIsCatalogue(notification), false);
  assert.equal(
    notificationIsCatalogue({
      ...notification,
      related_type: 'configuration.ConfigurationChange',
      title: 'School approval required',
    }),
    false,
  );
});

test('extracts the requisition ID from a delivered requisition notification', () => {
  assert.equal(notificationRequisitionId(notification), 48);
});

test('does not treat unrelated notifications or invalid IDs as delivery links', () => {
  assert.equal(
    notificationRequisitionId({
      ...notification,
      event: 'general',
      related_type: 'requisitions.requisition',
    }),
    null,
  );
  assert.equal(notificationRequisitionId({ ...notification, related_id: '0' }), null);
  assert.equal(notificationRequisitionId({ ...notification, related_id: 'not-an-id' }), null);
  assert.equal(notificationRequisitionId({ ...notification, event: 'delivery_expected' }), null);
});

test('Finance notifications use only the scoped routes and retain server deadlines', async (context) => {
  const { financeNotificationsApi } = await import('../src/api/activity/notifications.ts');
  const fetchOriginal = globalThis.fetch;
  const calls: string[] = [];
  const record = {
    ...notification, action_required: true, is_overdue: true,
    due_at: '2026-11-22T05:00:00Z', urgency: 'high',
  };
  globalThis.fetch = async (input, options) => {
    const url = new URL(String(input), 'https://example.test');
    calls.push((options?.method || 'GET') + ' ' + url.pathname);
    if (url.pathname.endsWith('/auth/session/')) return Response.json({ csrfToken: 'test' });
    return Response.json(url.pathname.endsWith('/notifications/') ? [record] : record);
  };
  context.after(() => { globalThis.fetch = fetchOriginal; });
  assert.equal((await financeNotificationsApi.list())[0]?.due_at, record.due_at);
  assert.equal((await financeNotificationsApi.detail(12)).is_overdue, true);
  await financeNotificationsApi.markRead(12);
  await financeNotificationsApi.markAllRead();
  await financeNotificationsApi.open(12);
  assert.deepEqual(calls.filter((call) => !call.includes('/auth/session/')), [
    'GET /backend/api/finance/notifications/',
    'GET /backend/api/finance/notifications/12/',
    'POST /backend/api/finance/notifications/12/read/',
    'POST /backend/api/finance/notifications/read-all/',
    'POST /backend/api/finance/notifications/12/open/',
  ]);
});
