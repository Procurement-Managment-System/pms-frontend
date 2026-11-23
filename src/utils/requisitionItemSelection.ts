import type { RequisitionItem } from '../types';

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
