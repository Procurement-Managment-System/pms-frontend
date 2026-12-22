import { catalogueCategories } from '../../utils/catalogueCategories.ts';
import { classificationLabel, type CatalogueRoutingFields } from '../../utils/catalogueRouting.ts';

/** Read-only catalogue setup; this does not imply the request has been routed. */
export function CatalogueLineDetails({ details }: { details?: CatalogueRoutingFields }) {
  if (!details) return null;
  const categories = catalogueCategories(details);
  const reviewer = details.reviewer_category_name || (details.reviewer_category
    ? `Reviewer category #${details.reviewer_category}`
    : details.reviewer_category_label
      ? `${details.reviewer_category_label} (needs mapping)`
      : 'None (general review)');
  return (
    <dl className="my-2 grid gap-2 text-xs sm:grid-cols-3">
      {[
        ['Catalogue categories', categories.join(', ') || 'Not supplied'],
        ['Classification', classificationLabel(details)],
        ['Reviewer category', reviewer],
      ].map(([label, value]) => (
        <div key={label}>
          <dt className="text-muted">{label}</dt>
          <dd className="m-0 break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
