type CategoryQuantity = { name: string; quantity: number };

/** Keep charts readable without losing the quantity represented by smaller categories. */
export function summarizeCategoryChart(categories: CategoryQuantity[]): CategoryQuantity[] {
  const requested = categories
    .filter(({ quantity }) => Number.isFinite(quantity) && quantity > 0)
    .sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name));
  if (requested.length <= 5) return requested;
  return [
    ...requested.slice(0, 4),
    {
      name: 'Other categories',
      quantity: requested.slice(4).reduce((total, category) => total + category.quantity, 0),
    },
  ];
}
