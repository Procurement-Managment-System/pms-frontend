import type { RequestKind, RequisitionItem, RequisitionPayload } from '../types';
import { createItem } from '../types/requisition.ts';
import { lineKind } from './requisitionFormUtils.ts';

/**
 * The lines to keep when the request type changes. Moving to Goods & services keeps every line,
 * tagged with the old type; leaving it keeps the lines of the new type. Any other switch starts again.
 */
export function itemsForKind(
  form: Pick<RequisitionPayload, 'category' | 'items' | 'requestKind'>,
  kind: RequestKind,
): RequisitionItem[] {
  const previous = form.requestKind;
  if (kind === 'mixed' && previous && previous !== 'mixed') {
    return form.items.map((item) => ({ ...item, itemKind: previous }));
  }
  if (previous === 'mixed' && kind) {
    const kept = form.items
      .filter((item) => lineKind(item, 'mixed') === kind)
      .map(({ itemKind: _itemKind, ...item }) => item);
    if (kept.length) return kept;
  }
  return [form.category === 'Other' ? { ...createItem(), isCustom: true } : createItem()];
}

export function insertSelectedItem(
  items: RequisitionItem[],
  selected: RequisitionItem,
): RequisitionItem[] {
  if (
    selected.catalogueItemId !== null &&
    items.some((item) => item.catalogueItemId === selected.catalogueItemId)
  )
    return items;
  const empty = items.findIndex(
    (item) =>
      item.catalogueItemId === null &&
      !item.isCustom &&
      !item.name.trim() &&
      !item.specification.trim() &&
      !item.unit.trim() &&
      item.quantity === 1 &&
      item.duration === 1 &&
      item.unitPrice === 0,
  );
  return empty < 0
    ? [...items, selected]
    : items.map((item, index) => (index === empty ? selected : item));
}
