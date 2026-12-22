import type { RequisitionItem } from '../../types';

type ProcurementClass = 'academic' | 'non_academic' | 'shop_services';

interface RoutingGroup {
  key: string;
  className: string;
  reviewer: string;
  approver: string;
  items: string[];
  dependsOnUse: boolean;
}

const classLabels: Record<ProcurementClass, string> = {
  academic: 'Academic',
  non_academic: 'Non-academic',
  shop_services: 'Shop services',
};

const approverLabels: Record<ProcurementClass, string> = {
  academic: 'School approvers',
  non_academic: 'School approvers',
  shop_services: 'Shop approvers',
};

function routeClass(item: RequisitionItem): ProcurementClass | undefined {
  const classification = item.catalogue?.classification_depends_on_use
    ? item.requestedClassification
    : item.catalogue?.procurement_class;
  return classification === 'academic' || classification === 'non_academic' || classification === 'shop_services'
    ? classification
    : undefined;
}

function buildGroups(items: RequisitionItem[]): RoutingGroup[] {
  const groups = new Map<string, RoutingGroup>();
  for (const item of items) {
    if (item.isCustom || !item.catalogue) continue;
    const classification = routeClass(item);
    const reviewer = item.catalogue.reviewer_category_name ||
      item.catalogue.reviewer_category_label ||
      (item.catalogue.reviewer_category ? `Reviewer category #${item.catalogue.reviewer_category}` : 'General review by a reviewer for this school or shop');
    const className = classification ? classLabels[classification] : 'Classification not set';
    const approver = classification ? approverLabels[classification] : 'Approver not determined';
    const key = `${classification ?? 'unclassified'}:${reviewer}`;
    const group = groups.get(key) ?? {
      key,
      className,
      reviewer,
      approver,
      items: [],
      dependsOnUse: false,
    };
    group.items.push(item.name);
    group.dependsOnUse ||= Boolean(item.catalogue.classification_depends_on_use);
    groups.set(key, group);
  }
  return [...groups.values()];
}

export function CatalogueRoutingSummary({
  items,
}: {
  items: RequisitionItem[];
}) {
  const groups = buildGroups(items);
  if (!groups.length) return null;

  return (
    <section className="rounded-xl border border-line p-4" aria-labelledby="catalogue-routing-title">
      <div className="mb-3">
        <h4 id="catalogue-routing-title" className="m-0 font-semibold">Routing preview</h4>
        <p className="m-0 mt-1 text-sm text-muted">PMS groups catalogue items by class and reviewer category.</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {groups.map((group) => (
          <li key={group.key} className="min-w-0 rounded-lg border border-line bg-surface p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong>{group.className}</strong>
              <span className="text-xs text-muted">{group.items.length} {group.items.length === 1 ? 'line' : 'lines'}</span>
            </div>
            <p className="m-0 mt-2 break-words text-sm">
              {group.reviewer} <span aria-hidden="true" className="px-1 text-muted">→</span> {group.approver}
            </p>
            <p className="m-0 mt-1 break-words text-xs text-muted">
              {group.items.join(', ')}
            </p>
            {group.dependsOnUse && (
              <p className="m-0 mt-1 text-xs text-muted">Classification uses the intended-use details entered above.</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
