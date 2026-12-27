import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError } from '../src/api/requisitions/ApiClient.ts';
import { RequisitionMapper } from '../src/api/requisitions/RequisitionMapper.ts';
import type { RequisitionRecord } from '../src/api/requisitions/requisitions.ts';
import { createEmptyForm, createItem, requestKindLabel } from '../src/types/requisition.ts';
import { cartToRequisition } from '../src/utils/catalogueCart.ts';
import {
  calculateItemTotal,
  lineKind,
  validateRequisition,
  type RequisitionPayload,
} from '../src/utils/requisitionFormUtils.ts';
import { needsPurchaseOrder, purchaseOrderItems } from '../src/utils/purchaseOrderLines.ts';
import { itemsForKind } from '../src/utils/requisitionItemSelection.ts';
import type { CartEntry } from '../src/components/procurement/useCatalogueCart.ts';

const mixedForm = (): RequisitionPayload => ({
  ...createEmptyForm(),
  title: 'Science lab refurbishment',
  campus: 'Primary',
  department: '4',
  requestKind: 'mixed',
  requiredDate: '2099-12-31',
  items: [
    { ...createItem(), id: 'g', itemKind: 'goods', catalogueItemId: 41, name: 'Bench', specification: 'Oak, 1.8 m', quantity: 3, duration: 1, unit: 'each', unitPrice: 100 },
    { ...createItem(), id: 's', itemKind: 'services', isCustom: true, name: 'Rewiring', specification: 'Benches 1–6', quantity: 1, duration: 10, unit: 'days', unitPrice: 50 },
  ],
});

test('a line follows the request type unless the request is mixed', () => {
  assert.equal(lineKind({ itemKind: 'services' }, 'goods'), 'goods');
  assert.equal(lineKind({}, 'services'), 'services');
  assert.equal(lineKind({ itemKind: 'services' }, 'mixed'), 'services');
  assert.equal(lineKind({}, 'mixed'), 'goods');
});

test('mixed totals use quantity for goods lines and duration for service lines', () => {
  const [goods, service] = mixedForm().items;
  assert.equal(calculateItemTotal(goods, 'mixed'), 300);
  assert.equal(calculateItemTotal(service, 'mixed'), 500);
});

test('mixed validation applies goods rules and service rules per line', () => {
  const form = mixedForm();
  assert.deepEqual(validateRequisition(form), []);
  form.items[1] = { ...form.items[1], specification: ' ', duration: 0 };
  form.items[0] = { ...form.items[0], quantity: 0 };
  const fields = validateRequisition(form).map((issue) => issue.field);
  assert.deepEqual(fields.sort(), ['items.g.quantity', 'items.s.duration', 'items.s.specification']);
});

test('saving a mixed request sends item_type and each line’s own amount', () => {
  const body = RequisitionMapper.toRequest(mixedForm());
  assert.equal(body.request_type, 'mixed');
  assert.deepEqual(
    body.items.map(({ item_type, quantity, unit }) => ({ item_type, quantity, unit })),
    [
      { item_type: 'goods', quantity: 3, unit: 'each' },
      { item_type: 'services', quantity: 10, unit: 'days' },
    ],
  );
});

test('the saved request type comes from the lines', () => {
  const form = mixedForm();
  assert.equal(RequisitionMapper.toRequest(form).request_type, 'mixed');
  const goodsOnly = { ...form, items: form.items.filter((item) => item.itemKind === 'goods') };
  assert.equal(RequisitionMapper.toRequest(goodsOnly).request_type, 'goods');
  const servicesOnly = { ...form, items: form.items.filter((item) => item.itemKind === 'services') };
  assert.equal(RequisitionMapper.toRequest(servicesOnly).request_type, 'services');
  assert.equal(RequisitionMapper.toRequest({ ...form, items: [] }).request_type, '');
});

test('a saved mixed draft reopens with each line type', () => {
  const form = RequisitionMapper.fromRecord({
    request_type: 'mixed',
    items: [
      { id: 1, catalogue_item: 41, catalogue_item_name: 'Bench', quantity: 3, item_type: 'goods' },
      { id: 2, catalogue_item: null, catalogue_item_name: '', custom_name: 'Rewiring', quantity: 10, item_type: 'services' },
    ],
  } as unknown as RequisitionRecord);
  assert.deepEqual(form.items.map((item) => item.itemKind), ['goods', 'services']);
});

test('line errors on a mixed request map quantity to the line’s own amount field', () => {
  const error = new ApiError('Bad request', 400, {
    items: [{ quantity: ['Too small.'] }, { quantity: ['Too long.'], item_type: ['Required.'] }],
  });
  assert.deepEqual(
    RequisitionMapper.toIssues(error, mixedForm()).map((issue) => issue.field),
    ['items.g.quantity', 'items.s.duration', 'items.s.name'],
  );
});

test('a cart with goods and services opens as a mixed request', () => {
  const entry = (id: number, type: 'Goods' | 'Service'): CartEntry => ({
    item: { id, name: `Item ${id}`, code: '', category: 'Lab', categories: ['Lab'], description: '', type, unit: 'each' },
    quantity: 2,
  });
  const form = cartToRequisition([entry(1, 'Goods'), entry(2, 'Service')]);
  assert.equal(form.requestKind, 'mixed');
  assert.deepEqual(form.items.map((item) => item.itemKind), ['goods', 'services']);
  assert.equal(cartToRequisition([entry(1, 'Goods')]).items[0].itemKind, 'goods');
});

test('purchase orders take goods requests and the goods lines of mixed requests', () => {
  const items = [
    { id: 1, catalogue_item: 1, catalogue_item_name: 'Bench', quantity: 3, item_type: 'goods' as const },
    { id: 2, catalogue_item: null, catalogue_item_name: '', quantity: 10, item_type: 'services' as const },
  ];
  assert.deepEqual(purchaseOrderItems({ request_type: 'mixed', items }).map((item) => item.id), [1]);
  assert.equal(needsPurchaseOrder({ request_type: 'mixed', items }), true);
  assert.equal(needsPurchaseOrder({ request_type: 'mixed', items: [items[1]] }), false);
  assert.equal(needsPurchaseOrder({ request_type: 'services', items }), false);
  assert.equal(needsPurchaseOrder({ request_type: 'goods' }), true);
});

test('request type labels include Goods & services', () => {
  assert.equal(requestKindLabel('mixed'), 'Goods & services');
  assert.equal(requestKindLabel('goods'), 'Goods');
  assert.equal(requestKindLabel('', ''), '');
});

test('switching to and from Goods & services keeps the lines that still fit', () => {
  const goods = { ...createEmptyForm(), requestKind: 'goods' as const };
  goods.items = [{ ...createItem(), name: 'Bench' }];
  const mixed = itemsForKind(goods, 'mixed');
  assert.deepEqual(mixed.map((item) => [item.name, item.itemKind]), [['Bench', 'goods']]);

  const form = mixedForm();
  assert.deepEqual(itemsForKind(form, 'services').map((item) => item.name), ['Rewiring']);
  assert.equal(itemsForKind(form, 'services')[0].itemKind, undefined);
  assert.equal(itemsForKind(goods, 'services')[0].name, '');
});
