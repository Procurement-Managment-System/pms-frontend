import { describe, expect, it } from 'vitest';
import { createEmptyForm, createItem } from '../../types/requisition.ts';
import { ApiError } from './ApiClient.ts';
import { RequisitionMapper } from './RequisitionMapper.ts';

describe('RequisitionMapper.toIssues', () => {
  it('maps item errors using the rows that were sent to the API', () => {
    const form = createEmptyForm();
    form.requestKind = 'goods';
    const submittedItem = {
      ...createItem(),
      id: 'submitted-item',
      catalogueItemId: 42,
      name: 'Exercise books',
    };
    form.items = [createItem(), submittedItem, createItem()];

    const issues = RequisitionMapper.toIssues(
      new ApiError('Validation failed', 400, {
        items: [{ quantity: ['Ensure this value is greater than zero.'] }],
      }),
      form,
    );

    expect(issues).toEqual([
      {
        field: 'items.submitted-item.quantity',
        message: 'Ensure this value is greater than zero.',
      },
    ]);
  });
});
