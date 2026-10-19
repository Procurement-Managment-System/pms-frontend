import assert from 'node:assert/strict';
import test from 'node:test';
import {
  notificationRequisitionId,
  type NotificationRecord,
} from '../src/features/activity/api/notificationsModel.ts';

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
