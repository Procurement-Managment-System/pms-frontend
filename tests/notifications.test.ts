import assert from 'node:assert/strict';
import test from 'node:test';
import { notificationDeliveryId, type NotificationRecord } from '../src/api/notificationsModel.ts';

const notification: NotificationRecord = {
  id: 12,
  event: 'delivery_recorded',
  title: 'Delivery recorded',
  message: 'Please verify the delivery.',
  related_type: 'deliveries.delivery',
  related_id: '48',
  is_read: false,
  created_at: '2026-10-18T08:00:00Z',
};

test('extracts the delivery link target from a related delivery notification', () => {
  assert.equal(notificationDeliveryId(notification), 48);
});

test('does not treat unrelated notifications or invalid IDs as delivery links', () => {
  assert.equal(
    notificationDeliveryId({
      ...notification,
      event: 'general',
      related_type: 'requisitions.requisition',
    }),
    null,
  );
  assert.equal(notificationDeliveryId({ ...notification, related_id: '0' }), null);
  assert.equal(notificationDeliveryId({ ...notification, related_id: 'not-an-id' }), null);
});
