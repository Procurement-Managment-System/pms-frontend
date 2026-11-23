const key = 'supplier-active-rfq';

export function readSupplierRfqSelection(owner?: string): number {
  try {
    window.sessionStorage.removeItem(key);
    return owner ? Number(window.sessionStorage.getItem(key + '.' + owner)) : 0;
  } catch {
    return 0;
  }
}

export function rememberSupplierRfq(owner: string | undefined, id: number): void {
  if (!owner) return;
  try {
    window.sessionStorage.removeItem(key);
    window.sessionStorage.setItem(key + '.' + owner, String(id));
  } catch {
    // The supplier can still select an RFQ on the next screen.
  }
}

export function clearSupplierRfqSelection(owner?: string | number): void {
  window.sessionStorage.removeItem(key);
  if (owner != null) window.sessionStorage.removeItem(key + '.' + owner);
}
