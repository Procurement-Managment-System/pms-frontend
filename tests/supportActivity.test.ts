import assert from 'node:assert/strict';
import test from 'node:test';
import {
  filterSupportMessages,
  type SupportMessage,
} from '../src/features/activity/components/supportUtils.ts';

const messages: SupportMessage[] = [
  {
    id: 'SUP-1',
    title: 'Cannot open requests',
    category: 'Access',
    reportedBy: 'Peter Kizito',
    campus: 'Main Campus',
    received: 'Today',
    message: 'Requests page is unavailable.',
    status: 'Open',
  },
  {
    id: 'SUP-2',
    title: 'Notification missing',
    category: 'Alerts',
    reportedBy: 'Joan Mbabazi',
    campus: 'Kampala Campus',
    received: 'Today',
    message: 'Approval alert is missing.',
    status: 'In progress',
  },
  {
    id: 'SUP-3',
    title: 'Supplier form error',
    category: 'Suppliers',
    reportedBy: 'Mary Aine',
    campus: 'Main Campus',
    received: 'Yesterday',
    message: 'Supplier form cannot be saved.',
    status: 'Resolved',
  },
];

test('status filters return only tickets that match the selected status', () => {
  assert.deepEqual(
    filterSupportMessages(messages, '', 'All campuses', 'Open messages').map(
      (message) => message.id,
    ),
    ['SUP-1'],
  );
  assert.deepEqual(
    filterSupportMessages(messages, '', 'All campuses', 'In progress messages').map(
      (message) => message.id,
    ),
    ['SUP-2'],
  );
  assert.deepEqual(
    filterSupportMessages(messages, '', 'All campuses', 'Resolved messages').map(
      (message) => message.id,
    ),
    ['SUP-3'],
  );
  assert.equal(filterSupportMessages(messages, '', 'All campuses', 'All messages').length, 3);
});

test('campus and case-insensitive search filters combine with the status filter', () => {
  assert.deepEqual(
    filterSupportMessages(messages, 'PETER', 'Main Campus', 'Open messages').map(
      (message) => message.id,
    ),
    ['SUP-1'],
  );
  assert.deepEqual(filterSupportMessages(messages, 'peter', 'Kampala Campus', 'All messages'), []);
  assert.deepEqual(
    filterSupportMessages(messages, 'SUP-3', 'Main Campus', 'Resolved messages').map(
      (message) => message.id,
    ),
    ['SUP-3'],
  );
});

test('blank and whitespace-only searches leave matching messages unchanged', () => {
  assert.deepEqual(
    filterSupportMessages(messages, '  ', 'Main Campus', 'All messages').map(
      (message) => message.id,
    ),
    ['SUP-1', 'SUP-3'],
  );
});
