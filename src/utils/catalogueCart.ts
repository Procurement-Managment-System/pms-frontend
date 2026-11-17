import type { CartEntry } from '../components/procurement/CatalogueCart.tsx';
import { createEmptyForm, createItem } from '../types/requisition.ts';

export function cartToRequisition(entries: CartEntry[]) {
  const form = createEmptyForm();
  if (!entries.length) return form;
  form.requestKind = entries[0].item.type === 'Service' ? 'services' : 'goods';
  form.category = entries[0].item.category;
  form.items = entries.map(({ item, quantity }) => ({
    ...createItem(),
    catalogueItemId: item.id,
    name: item.name,
    specification: '',
    quantity,
    duration: quantity,
    unit: item.unit,
  }));
  return form;
}

/** Clear only the cart selection used by a successfully saved request. */
export function consumeCartSelection(current: CartEntry[], selection: CartEntry[]) {
  const used = new Map(selection.map((line) => [line.item.id, line.quantity]));
  return current.flatMap((line) => {
    const quantity = line.quantity - (used.get(line.item.id) ?? 0);
    return quantity > 0 ? [{ ...line, quantity }] : [];
  });
}
