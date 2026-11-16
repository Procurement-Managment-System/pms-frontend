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
