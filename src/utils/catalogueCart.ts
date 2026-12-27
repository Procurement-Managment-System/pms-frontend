import type { CartEntry } from '../components/procurement/useCatalogueCart.ts';
import { createEmptyForm, createItem } from '../types/requisition.ts';
import { catalogueRoutingFields } from './catalogueRouting.ts';

export function cartToRequisition(entries: CartEntry[]) {
  const form = createEmptyForm();
  if (!entries.length) return form;
  const kindOf = (entry: CartEntry) => (entry.item.type === 'Service' ? 'services' : 'goods');
  // Each line keeps its own goods or service kind; the saved type comes from the lines.
  form.requestKind = 'mixed';
  form.items = entries.map((entry) => ({
    ...createItem(),
    itemKind: kindOf(entry),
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
