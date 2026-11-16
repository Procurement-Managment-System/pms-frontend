/** Shared category membership for legacy and multi-category catalogue records. */
export function catalogueCategories(item: { category?: string; categories?: string[] }): string[] {
  return [...new Set((item.categories ?? [item.category ?? '']).filter(Boolean))];
}
