import type { RequisitionItem } from '../../types';

type ProcurementClass = 'academic' | 'non_academic' | 'shop_services';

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

/** Who will review and approve the request: its type, school or shop and department decide, not its items. */
export function CatalogueRoutingSummary({
  items,
  classification,
  departmentName,
}: {
  items: RequisitionItem[];
  /** The request's type: academic or non-academic for a school, shop services for a shop. */
  classification?: ProcurementClass | '';
  /** The department a non-academic request names, if any. */
  departmentName?: string;
}) {
  const names = items.filter((item) => !item.isCustom && item.catalogue).map((item) => item.name);
  if (!names.length) return null;
  const reviewer = departmentName
    ? `Head of ${departmentName}, or a reviewer without a department`
    : 'A reviewer for this school or shop';

  return (
    <section className="rounded-xl border border-line p-4" aria-labelledby="catalogue-routing-title">
      <div className="mb-3">
        <h4 id="catalogue-routing-title" className="m-0 font-semibold">Routing preview</h4>
        <p className="m-0 mt-1 text-sm text-muted">The request type decides who reviews and approves every line.</p>
      </div>
      <div className="min-w-0 rounded-lg border border-line bg-surface p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong>{classification ? classLabels[classification] : 'Request type not chosen'}</strong>
          <span className="text-xs text-muted">{names.length} {names.length === 1 ? 'line' : 'lines'}</span>
        </div>
        <p className="m-0 mt-2 break-words text-sm">
          {reviewer} <span aria-hidden="true" className="px-1 text-muted">→</span>{' '}
          {classification ? approverLabels[classification] : 'Approver not determined'}
        </p>
        <p className="m-0 mt-1 break-words text-xs text-muted">{names.join(', ')}</p>
      </div>
    </section>
  );
}
