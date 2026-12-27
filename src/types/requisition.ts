import type {
  LineKind,
  RequestKind,
  RequisitionItem,
  RequisitionPayload,
  RequisitionValidationIssue,
} from '.';
import { MIN_EMERGENCY_JUSTIFICATION_LENGTH } from '../utils/requisitionFormUtils.ts';
import { urgencyForDate } from '../utils/requisitionUrgency.ts';

export const KIND_REQUIRED = 'Please select Goods, Services or Goods & services to continue.';

/** Which amount field a line uses. Pass a line kind (see `lineKind`) for mixed requests. */
export const amountKeyFor = (kind: LineKind | RequestKind): 'quantity' | 'duration' =>
  kind === 'services' ? 'duration' : 'quantity';

const REQUEST_KIND_LABELS: Record<string, string> = {
  goods: 'Goods',
  services: 'Services',
  mixed: 'Goods & services',
};

/** Display label for a request type, e.g. on lists and review screens. */
export const requestKindLabel = (kind: string | null | undefined, fallback = 'Not set') =>
  REQUEST_KIND_LABELS[String(kind ?? '').toLowerCase()] ?? fallback;

export const createItem = (): RequisitionItem => ({
  id: crypto.randomUUID(),
  catalogueItemId: null,
  isCustom: false,
  name: '',
  specification: '',
  quantity: 1,
  unitPrice: 0,
  duration: 1,
  unit: '',
});

export const createEmptyForm = (): RequisitionPayload => ({
  school: null,
  title: '',
  campus: '',
  department: '',
  costCentre: '',
  classification: '',
  // Goods or service comes from each line's catalogue item; the saved type is worked out from the lines.
  requestKind: 'mixed',
  priority: 'normal',
  emergencyJustification: '',
  justification: '',
  requiredDate: '',
  supportingDocuments: [],
  items: [createItem()],
  clarificationRecipient: '',
  clarificationMessage: '',
  comments: '',
});

/** Rules that come from the backend contract, on top of the existing form validation. */
export function validateApiRules(form: RequisitionPayload): RequisitionValidationIssue[] {
  const issues: RequisitionValidationIssue[] = [];

  if (!form.requestKind) {
    issues.push({ field: 'requestKind', message: KIND_REQUIRED });
  }
  if (urgencyForDate(form.requiredDate) === 'emergency') {
    const justificationLength = form.emergencyJustification.trim().length;
    if (justificationLength < MIN_EMERGENCY_JUSTIFICATION_LENGTH) {
      issues.push({
        field: 'emergencyJustification',
        message: justificationLength
          ? `Enter at least ${MIN_EMERGENCY_JUSTIFICATION_LENGTH} characters explaining why this request is urgent.`
          : 'Enter an emergency justification.',
      });
    }
  }
  for (const item of form.items) {
    if (item.isCustom ? !item.name.trim() : item.catalogueItemId === null) {
      issues.push({
        field: `items.${item.id}.name`,
        message: item.isCustom
          ? 'Enter the item or service name.'
          : 'Select an item from the catalogue or choose Other.',
      });
    }
  }
  return issues;
}

/** Keeps the first issue per field so each field shows a single message. */
export const uniqueByField = (issues: RequisitionValidationIssue[]) =>
  issues.filter(
    (issue, index) => issues.findIndex((other) => other.field === issue.field) === index,
  );

/** Match validation errors to the shared purchase-request wizard step. */
export function requisitionStepForField(field: string): number {
  if (field === 'items' || field.startsWith('items.') || field.startsWith('clarification')) return 2;
  if (field === 'justification') return 3;
  if (['supportingDocuments', 'comments'].includes(field)) return 4;
  return 1;
}
