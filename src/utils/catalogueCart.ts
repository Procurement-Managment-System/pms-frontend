import type { CartEntry } from '../components/procurement/useCatalogueCart.ts';
import { createEmptyForm, createItem } from '../types/requisition.ts';
import { catalogueRoutingFields } from './catalogueRouting.ts';

export function cartToRequisition(entries: CartEntry[]) {
  const form = createEmptyForm();
  if (!entries.length) return form;
  const kindOf = (entry: CartEntry) => (entry.item.type === 'Service' ? 'services' : 'goods');
  // A basket with both goods and services becomes one Goods & services request.
  const mixed = new Set(entries.map(kindOf)).size > 1;
  form.requestKind = mixed ? 'mixed' : kindOf(entries[0]);
  // Category is a browsing filter, not the scope of the whole request.
  form.category = new Set(entries.map((entry) => entry.item.category)).size === 1
    ? entries[0].item.category : '';
  form.items = entries.map((entry) => ({
    ...createItem(),
    ...(mixed ? { itemKind: kindOf(entry) } : {}),
    catalogueItemId: entry.item.id,
    catalogue: catalogueRoutingFields(entry.item),
    name: entry.item.name,
    specification: '',
    quantity: entry.quantity,
    duration: entry.quantity,
    unit: entry.item.unit,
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
