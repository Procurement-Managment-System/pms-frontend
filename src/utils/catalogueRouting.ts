/** Catalogue facts for display. The server remains responsible for request routing. */
export interface CatalogueRoutingFields {
  category?: string;
  categories?: string[];
  procurement_class?: 'academic' | 'non_academic' | 'shop_services' | '';
  classification_depends_on_use?: boolean;
  reviewer_category?: number | null;
  reviewer_category_name?: string | null;
  reviewer_category_label?: string | null;
}

export function catalogueRoutingFields(source: CatalogueRoutingFields): CatalogueRoutingFields {
  return {
    category: source.category,
    categories: source.categories,
    procurement_class: source.procurement_class,
    classification_depends_on_use: source.classification_depends_on_use,
    reviewer_category: source.reviewer_category,
    reviewer_category_name: source.reviewer_category_name,
    reviewer_category_label: source.reviewer_category_label,
  };
}

export function classificationLabel(source?: CatalogueRoutingFields): string {
  if (source?.classification_depends_on_use) return 'Depends on use';
  const labels: Record<string, string> = {
    academic: 'Academic', non_academic: 'Non-academic', shop_services: 'Shop services',
  };
  return labels[source?.procurement_class || ''] || 'Unclassified';
}
