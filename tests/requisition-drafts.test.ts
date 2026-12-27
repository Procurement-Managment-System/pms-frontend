import assert from 'node:assert/strict';
import test from 'node:test';
import type { RequisitionRecord } from '../src/api/requisitions/requisitions.ts';
import { createEmptyForm, createItem } from '../src/types/requisition.ts';
import { RequisitionMapper } from '../src/api/requisitions/RequisitionMapper.ts';
import { ApiError } from '../src/api/requisitions/ApiClient.ts';
import { normalizeRequisition } from '../src/api/requisitions/requisitions.ts';

test('incomplete requisition form maps to a valid draft payload shape', () => {
  const payload = RequisitionMapper.toRequest(createEmptyForm());

  assert.equal(payload.title, '');
  assert.equal(payload.department, null);
  assert.equal(payload.request_type, '');
  assert.equal(payload.required_date, null);
  assert.deepEqual(payload.items, []);
});

test('catalogue workflow sends purpose and the request classification without a requester department', () => {
  const form = createEmptyForm();
  form.routingMode = 'catalogue'; form.school = 8; form.classification = 'non_academic';
  form.items = [{ ...createItem(), catalogueItemId: 12, purpose: 'Reception use',
    requestedClassification: 'non_academic', catalogue: { classification_depends_on_use: true } }];
  const payload = RequisitionMapper.toRequest(form);
  assert.equal(payload.routing_mode, 'catalogue');
  assert.equal(payload.school, 8);
  assert.equal(payload.department, null);
  assert.equal('campus' in payload, false);
  assert.equal(payload.items[0].purpose, 'Reception use');
  assert.equal(payload.classification, 'non_academic');
  // The request's classification routes every line; lines no longer carry their own.
  assert.equal(payload.items[0].requested_classification, '');
  assert.equal(RequisitionMapper.toRequest({ ...form, school: null, shop: 3 }).classification, '');
  assert.equal(RequisitionMapper.toRequest({ ...form, school: null, shop: 3 }).items[0].requested_classification, 'shop_services');
});

test('saved catalogue purposes survive normalization and draft reopening', () => {
  const record = normalizeRequisition({ id: 42, routing_mode: 'catalogue', school: 8,
    request_type: 'goods', items: [{ id: 91, catalogue_item: 12, quantity: 1,
      purpose: 'Classroom use', requested_classification: 'academic' }] });
  const form = RequisitionMapper.fromRecord(record);
  assert.equal(form.routingMode, 'catalogue');
  assert.equal(form.items[0].purpose, 'Classroom use');
  assert.equal(form.items[0].requestedClassification, 'academic');
});

test('maps the entered unit price to the backend estimated cost field', () => {
  const form = createEmptyForm();
  form.requestKind = 'goods';
  form.items = [{ ...createItem(), catalogueItemId: 9, unitPrice: 125000 }];

  const payload = RequisitionMapper.toRequest(form);

  assert.equal(payload.items[0]?.estimated_unit_cost, '125000.00');
});

test('backend draft record maps back to editable requisition fields', () => {
  const record: RequisitionRecord = {
    id: 41,
    requester: 7,
    requester_name: 'Ada Green',
    title: 'Lab equipment',
    campus: 'North Campus',
    cost_centre: 'SCI-04',
    category: 'Equipment',
    justification: 'Replace damaged equipment',
    required_date: '2026-11-15',
    comments: 'Deliver before term starts',
    department: 12,
    department_name: 'Science',
    request_type: 'goods',
    request_type_display: 'Goods',
    status: 'DRAFT',
    status_display: 'Draft',
    can_review: false,
    can_edit: false,
    technical_specifications: '',
    is_emergency: false,
    emergency_justification: '',
    current_level: null,
    current_level_name: null,
    workflow_route: null,
    workflow_route_name: null,
    items: [
      {
        id: 20,
        catalogue_item: null,
        catalogue_item_name: 'Microscope',
        custom_name: 'Microscope',
        quantity: 3,
        unit: 'each',
        estimated_unit_cost: '125000.00',
        notes: 'Student laboratory model',
      },
    ],
    submitted_at: null,
    created_at: '2026-10-19T07:00:00Z',
    updated_at: '2026-10-19T07:00:00Z',
  };

  const form = RequisitionMapper.fromRecord(record);
  assert.equal(form.department, '12');
  assert.equal(form.campus, 'North Campus');
  assert.equal(form.costCentre, 'SCI-04');
  assert.equal(form.requiredDate, '2026-11-15');
  assert.equal(form.items[0].name, 'Microscope');
  assert.equal(form.items[0].unitPrice, 125000);
  assert.equal(form.items[0].specification, 'Student laboratory model');
});

test('backend validation details map to their requisition fields', () => {
  const issues = RequisitionMapper.toIssues(
    new ApiError('The server rejected the request.', 400, {
      campus: ['Select a valid campus.'],
      cost_centre: ['This field is required.'],
      required_date: ['Use a valid date.'],
      detail: 'The requisition could not be saved.',
    }),
    createEmptyForm(),
  );

  assert.deepEqual(issues, [
    { field: 'campus', message: 'Select a valid campus.' },
    { field: 'costCentre', message: 'This field is required.' },
    { field: 'requiredDate', message: 'Use a valid date.' },
    { field: 'form', message: 'The requisition could not be saved.' },
  ]);
});


test('unpriced requisition items send no estimate rather than a zero price', () => {
  const form = createEmptyForm();
  form.requestKind = 'goods';
  form.items = [{ ...createItem(), catalogueItemId: 9, quantity: 2, unit: 'each' }];
  assert.equal(RequisitionMapper.toRequest(form).items[0]?.estimated_unit_cost, null);
});
