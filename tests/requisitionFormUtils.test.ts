import assert from 'node:assert/strict';
import test from 'node:test';
import { requisitionToday } from '../src/utils/requisitionUrgency.ts';
import {
  calculateItemTotal,
  MAX_SUPPORTING_DOCUMENT_SIZE,
  validateRequisition,
} from '../src/utils/requisitionFormUtils.ts';
import { requisitionStepForField, validateApiRules } from '../src/types/requisition.ts';
import type { RequisitionItem, RequisitionPayload } from '../src/utils/requisitionFormUtils.ts';

const item: RequisitionItem = {
  id: 'line-1',
  catalogueItemId: 1,
  isCustom: false,
  name: 'Notebook',
  specification: 'A4 ruled',
  quantity: 4,
  unitPrice: 2500,
  duration: 2,
  unit: 'each',
};

const requisition: RequisitionPayload = {
  title: 'Classroom supplies',
  campus: 'Primary',
  department: 'Library',
  costCentre: 'CC-100',
  category: 'Office supplies',
  requestKind: 'goods',
  priority: 'normal',
  emergencyJustification: '',
  justification: 'Replace depleted classroom stock.',
  requiredDate: '2099-12-31',
  supportingDocuments: [],
  items: [item],
  clarificationRecipient: '',
  clarificationMessage: '',
  comments: '',
};

test('requires an explicit request type choice before submission', () => {
  const issues = validateRequisition({
    ...requisition,
    requestKind: '',
  });

  assert.ok(
    issues.some(
      (issue) =>
        issue.field === 'requestKind' &&
        issue.message ===
          'Please select Goods, Services or Goods & services before submitting your requisition.',
    ),
  );
});

test('reports all required request and goods item details without mutating input', () => {
  const incomplete = {
    ...requisition,
    title: '  ',
    campus: '',
    department: '',
    costCentre: '',
    category: '',
    justification: '',
    items: [{ ...item, name: '', quantity: 0, unit: '', unitPrice: 0 }],
  };
  const issues = validateRequisition(incomplete);

  assert.deepEqual(
    issues.map(({ field }) => field),
    [
      'title',
      'campus',
      'department',
      'items.line-1.name',
      'items.line-1.quantity',
      'items.line-1.unit',
    ],
  );
  assert.equal(incomplete.items[0].name, '');
});

test('accepts a request without an ordinary justification', () => {
  assert.deepEqual(validateRequisition({ ...requisition, justification: '   ' }), []);
});

test('a catalogue category is an optional filter and use-dependent lines require a purpose', () => {
  assert.deepEqual(validateRequisition({ ...requisition, category: '' }), []);
  const issues = validateRequisition({ ...requisition, items: [{
    ...item, specification: '', catalogue: { classification_depends_on_use: true },
  }] });
  assert.ok(issues.some((issue) => issue.field === 'items.line-1.specification'));
});

test('a goods line needs a specification', () => {
  assert.deepEqual(
    validateRequisition({ ...requisition, items: [{ ...item, specification: '  ' }] }).map(
      (issue) => issue.field,
    ),
    ['items.line-1.specification'],
  );
});

test('validates service specifications and duration while accepting complete goods and services', () => {
  assert.deepEqual(validateRequisition(requisition), []);

  const service: RequisitionPayload = {
    ...requisition,
    requestKind: 'services',
    items: [{ ...item, specification: '', duration: 0, unit: '' }],
  };
  assert.deepEqual(
    validateRequisition(service).map((issue) => issue.field),
    ['items.line-1.specification', 'items.line-1.duration', 'items.line-1.unit'],
  );

  assert.deepEqual(
    validateRequisition({
      ...service,
      items: [{ ...item, specification: 'Quarterly servicing', unit: 'months' }],
    }),
    [],
  );
});

test('requires emergency justification of at least 20 non-whitespace characters', () => {
  const missingJustification = validateRequisition({
    ...requisition,
    priority: 'emergency',
    requiredDate: requisitionToday(),
  });
  assert.ok(missingJustification.some((issue) => issue.field === 'emergencyJustification'));

  const tooShort = {
    ...requisition,
    priority: 'emergency' as const,
    requiredDate: requisitionToday(),
    emergencyJustification: '  Need it now.  ',
  };
  assert.ok(validateApiRules(tooShort).some((issue) => issue.field === 'emergencyJustification'));

  assert.deepEqual(
    validateRequisition({
      ...requisition,
      priority: 'emergency',
      emergencyJustification: 'Generator failure threatens operations.',
      requiredDate: '2099-12-31',
    }),
    [],
  );
});

test('accepts a named custom item without a catalogue ID', () => {
  const customItem = {
    ...item,
    catalogueItemId: null,
    isCustom: true,
    name: 'Specialized lab equipment',
  };
  const customRequisition = { ...requisition, items: [customItem] };

  assert.deepEqual(validateApiRules(customRequisition), []);
});

test('requires choosing a catalogue item or entering a custom item name', () => {
  const emptySelection = {
    ...item,
    catalogueItemId: null,
    isCustom: false,
    name: '',
  };
  const issue = validateApiRules({ ...requisition, items: [emptySelection] });

  assert.deepEqual(issue, [
    {
      field: 'items.line-1.name',
      message: 'Select an item from the catalogue or choose Other.',
    },
  ]);
});

test('calculates goods and service totals from their respective quantities', () => {
  assert.equal(calculateItemTotal(item, 'goods'), 10000);
  assert.equal(calculateItemTotal(item, 'services'), 5000);
  assert.equal(calculateItemTotal(item, ''), 0);
});

test('accepts documents up to 10 MB and rejects larger files', () => {
  const withinLimit = new File(['document'], 'within.pdf');
  Object.defineProperty(withinLimit, 'size', {
    value: MAX_SUPPORTING_DOCUMENT_SIZE,
  });
  const overLimit = new File(['document'], 'large.pdf');
  Object.defineProperty(overLimit, 'size', {
    value: MAX_SUPPORTING_DOCUMENT_SIZE + 1,
  });

  assert.deepEqual(
    validateRequisition({
      ...requisition,
      supportingDocuments: [withinLimit],
    }),
    [],
  );
  assert.ok(
    validateRequisition({
      ...requisition,
      supportingDocuments: [overLimit],
    }).some((issue) => issue.field === 'supportingDocuments'),
  );
});
test('wizard separates later required fields from basic-information validation', () => {
  const incomplete = { ...requisition, justification: '', items: [] };
  const issues = [...validateRequisition(incomplete), ...validateApiRules(incomplete)];
  assert.equal(issues.filter((issue) => requisitionStepForField(issue.field) === 1).length, 0);
  assert.ok(issues.some((issue) => requisitionStepForField(issue.field) === 2));
  // The justification step has no required field: ordinary justification is optional.
  assert.equal(issues.filter((issue) => requisitionStepForField(issue.field) === 3).length, 0);
});

test('wizard validates the date and derived emergency justification in basic information', () => {
  const issues = validateRequisition({
    ...requisition,
    priority: 'emergency',
    emergencyJustification: '',
    requiredDate: requisitionToday(),
  });
  assert.equal(
    requisitionStepForField(
      issues.find((issue) => issue.field === 'emergencyJustification')!.field,
    ),
    1,
  );
  assert.equal(requisitionStepForField('requiredDate'), 1);
  assert.equal(requisitionStepForField('items.line-1.unitPrice'), 2);
  assert.equal(requisitionStepForField('supportingDocuments'), 4);
});

test('purchase requests can continue without a cost centre', () => {
  assert.deepEqual(validateRequisition({ ...requisition, costCentre: '' }), []);
});

test('requesters can submit goods and services without entering prices', () => {
  for (const requestKind of ['goods', 'services'] as const) {
    assert.deepEqual(
      validateRequisition({ ...requisition, requestKind, items: [{ ...item, unitPrice: 0 }] }),
      [],
    );
  }
});
