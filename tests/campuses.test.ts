import assert from 'node:assert/strict';
import test from 'node:test';
import { campusSavePayload, mapCampusDetails, type CampusApiRecord } from '../src/features/organisations/api/campuses.ts';

const unassignedCampus: CampusApiRecord = {
  id: 7,
  name: 'Main Campus',
  code: 'GH-CEN-01',
  region: 'Central',
  owner_id: null,
  address: '',
  phone: '',
  is_active: true,
};

test('maps backend campus fields to the organisation editor model', () => {
  assert.deepEqual(mapCampusDetails([unassignedCampus]), {
    'Main Campus': {
      id: '7',
      code: 'GH-CEN-01',
      region: 'Central',
      ownerId: '',
      address: '',
      phone: '',
      active: true,
    },
  });
});

test('campus creation sends a nullable owner using the backend field names', () => {
  assert.deepEqual(
    campusSavePayload(' New Campus ', {
      code: 'GH-EAS-01',
      region: 'Eastern',
      ownerId: '',
      address: '',
      phone: '',
      active: true,
    }),
    {
      name: 'New Campus',
      code: 'GH-EAS-01',
      region: 'Eastern',
      owner_id: null,
      address: '',
      phone: '',
      is_active: true,
    },
  );
});

test('campus owner IDs are serialized as numbers and invalid IDs are rejected', () => {
  assert.equal(
    campusSavePayload('Main Campus', {
      region: 'Central',
      ownerId: '12',
      address: '',
      phone: '',
      active: true,
    }).owner_id,
    12,
  );
  assert.throws(
    () =>
      campusSavePayload('Main Campus', {
        region: 'Central',
        ownerId: 'invalid',
        address: '',
        phone: '',
        active: true,
      }),
    /valid campus owner/,
  );
});
