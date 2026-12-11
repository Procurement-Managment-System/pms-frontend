import assert from 'node:assert/strict';
import test from 'node:test';
import { cartToRequisition, consumeCartSelection } from '../src/utils/catalogueCart.ts';
import type { CartEntry } from '../src/components/procurement/useCatalogueCart.ts';

const pens: CartEntry = {
  item: {
    id: 7,
    name: 'Pens',
    code: 'ITM-0007',
    category: 'Office',
    categories: ['Office', 'Classroom'],
    description: 'Source spreadsheet',
    type: 'Goods',
    unit: 'Box',
  },
  quantity: 2,
};
test('checkout preselects catalogue IDs, quantities and type without copying source text into specifications', () => {
  const form = cartToRequisition([pens]);
  assert.equal(form.requestKind, 'goods');
  assert.equal(form.category, 'Office');
  assert.equal(form.items.length, 1);
  assert.equal(form.items[0].catalogueItemId, 7);
  assert.equal(form.items[0].quantity, 2);
  assert.equal(form.items[0].isCustom, false);
  assert.equal(form.items[0].specification, '');
  assert.equal(pens.item.code, 'ITM-0007');
});
test('service checkout carries cart quantity into duration', () => {
  const form = cartToRequisition([{ ...pens, item: { ...pens.item, type: 'Service' } }]);
  assert.equal(form.requestKind, 'services');
  assert.equal(form.items[0].duration, 2);
});

test('mixed-category checkout keeps each line type and catalogue routing facts', () => {
  const form = cartToRequisition([
    { ...pens, item: { ...pens.item, procurement_class: 'academic' } },
    { quantity: 3, item: {
      ...pens.item, id: 8, name: 'Computer installation', category: 'IT services',
      categories: ['IT services'], type: 'Service', unit: 'Day',
      classification_depends_on_use: true, reviewer_category: 4,
      reviewer_category_name: 'IT and software',
    } },
  ]);
  assert.equal(form.requestKind, 'mixed');
  assert.equal(form.category, '');
  assert.deepEqual(form.items.map((item) => item.itemKind), ['goods', 'services']);
  assert.equal(form.items[0].catalogue?.procurement_class, 'academic');
  assert.equal(form.items[1].duration, 3);
  assert.equal(form.items[1].catalogue?.category, 'IT services');
  assert.equal(form.items[1].catalogue?.classification_depends_on_use, true);
  assert.equal(form.items[1].catalogue?.reviewer_category, 4);
});
test('saving consumes only the original cart selection and preserves later additions', () => {
  const paper = { ...pens, item: { ...pens.item, id: 8, name: 'Paper' }, quantity: 1 };
  const result = consumeCartSelection([{ ...pens, quantity: 3 }, paper], [pens]);
  assert.deepEqual(
    result.map((line) => [line.item.id, line.quantity]),
    [
      [7, 1],
      [8, 1],
    ],
  );
  assert.equal(pens.quantity, 2);
  assert.deepEqual(consumeCartSelection([pens], [pens]), []);
});
