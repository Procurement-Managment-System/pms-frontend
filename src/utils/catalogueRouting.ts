/** Catalogue facts for display. The server remains responsible for request routing. */
export interface CatalogueRoutingFields {
  category?: string;
  categories?: string[];
}

export function catalogueRoutingFields(source: CatalogueRoutingFields): CatalogueRoutingFields {
  return {
    category: source.category,
    categories: source.categories,
  };
}

/** The label of an approval group's or request's class. */
export function classificationLabel(source?: { procurement_class?: string }): string {
  const labels: Record<string, string> = {
    academic: 'Academic', non_academic: 'Non-academic', shop_services: 'Shop services',
  };
  return labels[source?.procurement_class || ''] || 'Unclassified';
}
