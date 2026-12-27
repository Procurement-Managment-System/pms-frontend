import { requiredDateError, urgencyForDate } from './requisitionUrgency.ts';
import type { CatalogueRoutingFields } from './catalogueRouting.ts';

/** `mixed` is a Goods & services request: each line says whether it is goods or a service. */
export type RequestKind = 'goods' | 'services' | 'mixed' | '';

/** What one line is. Goods lines go to a purchase order, service lines to a contract. */
export type LineKind = 'goods' | 'services';

export interface RequisitionItem {
  id: string;
  catalogueItemId: number | null;
  isCustom: boolean;
  name: string;
  specification: string;
  quantity: number;
  unitPrice: number;
  duration: number;
  unit: string;
  /** Only used when the request is `mixed`; otherwise every line follows the request type. */
  itemKind?: LineKind;
  /** Display metadata; resolved routing must come from the server on submission. */
  catalogue?: CatalogueRoutingFields;
  purpose?: string;
  requestedClassification?: 'academic' | 'non_academic' | 'shop_services' | '';
}

/** Academic or non-academic: routes every line of a school request. Shops have none. */
export type RequestClassification = 'academic' | 'non_academic' | '';

export const CLASSIFICATION_OPTIONS: { value: Exclude<RequestClassification, ''>; label: string; description: string }[] = [
  { value: 'academic', label: 'Academic', description: 'Teaching, learning and classroom use' },
  { value: 'non_academic', label: 'Non-academic', description: 'Administration, operations and facilities' },
];

export const classificationLabel = (value: RequestClassification | undefined) =>
  CLASSIFICATION_OPTIONS.find((option) => option.value === value)?.label ?? '';

export interface RequisitionPayload {
  routingMode?: 'legacy' | 'catalogue';
  school?: number | null;
  shop?: number | null;
  section?: number | null;
  title: string;
  campus: string;
  department: string;
  costCentre: string;
  classification?: RequestClassification;
  requestKind: RequestKind;
  priority: 'emergency' | 'normal';
  emergencyJustification: string;
  justification: string;
  requiredDate: string;
  supportingDocuments: File[];
  items: RequisitionItem[];
  clarificationRecipient: string;
  clarificationMessage: string;
  comments: string;
}

export interface RequisitionValidationIssue {
  field: string;
  message: string;
}

export const MAX_SUPPORTING_DOCUMENT_SIZE = 5 * 1024 * 1024;
export const MIN_EMERGENCY_JUSTIFICATION_LENGTH = 20;

export const REQUEST_KINDS: Exclude<RequestKind, ''>[] = ['goods', 'services', 'mixed'];

export const isRequestKind = (value: unknown): value is Exclude<RequestKind, ''> =>
  REQUEST_KINDS.includes(value as Exclude<RequestKind, ''>);

/** The kind of one line: its own type on a mixed request, otherwise the request type. */
export function lineKind(item: Pick<RequisitionItem, 'itemKind'>, requestKind: RequestKind): LineKind {
  if (requestKind === 'mixed') return item.itemKind ?? 'goods';
  return requestKind === 'services' ? 'services' : 'goods';
}

export function calculateItemTotal(item: RequisitionItem, requestKind: RequestKind): number {
  if (!requestKind) return 0;
  const unitPrice = Math.max(0, Number(item.unitPrice) || 0);
  const amount = lineKind(item, requestKind) === 'goods' ? item.quantity : item.duration;
  return Math.max(0, Number(amount) || 0) * unitPrice;
}

export function validateRequisition(data: RequisitionPayload): RequisitionValidationIssue[] {
  const issues: RequisitionValidationIssue[] = [];
  const addIssue = (field: string, message: string) => {
    issues.push({ field, message });
  };

  if (!data.title.trim()) {
    addIssue('title', 'Enter a requisition title.');
  }
  if (data.routingMode === 'catalogue' && !data.school && !data.shop) {
    addIssue('school', 'Choose the school or shop for this request.');
  }
  if (data.routingMode !== 'catalogue' && !data.campus) {
    addIssue('campus', 'Ask your administrator to assign your school.');
  }
  if (data.routingMode !== 'catalogue' && !data.department) {
    addIssue('department', 'Ask your administrator to assign your department.');
  }
  if (data.routingMode === 'catalogue' && !data.shop && !data.classification) {
    addIssue('classification', 'Choose whether this request is academic or non-academic.');
  }
  if (!isRequestKind(data.requestKind)) {
    addIssue(
      'requestKind',
      'Please select Goods, Services or Goods & services before submitting your requisition.',
    );
  }
  // Ordinary justification is optional (backend `requisitions.0040_requisition_justification`).
  const dateError = requiredDateError(data.requiredDate);
  if (dateError) addIssue('requiredDate', dateError);
  if (urgencyForDate(data.requiredDate) === 'emergency') {
    const emergencyJustification = data.emergencyJustification.trim();
    if (!emergencyJustification) {
      addIssue('emergencyJustification', 'Enter an emergency justification.');
    } else if (emergencyJustification.length < MIN_EMERGENCY_JUSTIFICATION_LENGTH) {
      addIssue(
        'emergencyJustification',
        `Enter at least ${MIN_EMERGENCY_JUSTIFICATION_LENGTH} characters explaining why this request is urgent.`,
      );
    }
  }

  if (data.items.length === 0) {
    addIssue('items', 'Add at least one item or service.');
  }

  data.items.forEach((item) => {
    const prefix = `items.${item.id}`;
    if (!item.name.trim()) {
      addIssue(`${prefix}.name`, 'Enter a description for this item.');
    }
    if (data.routingMode !== 'catalogue' && item.catalogue?.classification_depends_on_use && !item.specification.trim()) {
      addIssue(`${prefix}.specification`, 'Describe where and how this item or service will be used.');
    }
    if (data.routingMode === 'catalogue' && item.catalogue?.classification_depends_on_use) {
      if (!item.purpose?.trim()) addIssue(`${prefix}.purpose`, 'Explain the intended use.');
    }

    const kind = data.requestKind ? lineKind(item, data.requestKind) : null;
    if (kind === 'goods') {
      if (!item.specification.trim()) {
        addIssue(
          `${prefix}.specification`,
          'Describe the specification, or request clarification below if you are not sure.',
        );
      }
      if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
        addIssue(`${prefix}.quantity`, 'Enter a quantity greater than zero.');
      }
    } else if (kind === 'services') {
      if (!item.specification.trim()) {
        addIssue(`${prefix}.specification`, 'Describe the service specifications or scope.');
      }
      if (!Number.isFinite(item.duration) || item.duration <= 0) {
        addIssue(`${prefix}.duration`, 'Enter a duration greater than zero.');
      }
    }

    if (kind && !item.unit.trim()) {
      addIssue(
        `${prefix}.unit`,
        kind === 'goods'
          ? 'Enter a unit of measure.'
          : 'Enter the service duration unit.',
      );
    }
  });

  data.supportingDocuments.forEach((file) => {
    if (file.size > MAX_SUPPORTING_DOCUMENT_SIZE) {
      addIssue('supportingDocuments', `${file.name} exceeds the 10 MB per-file limit.`);
    }
  });

  return issues;
}
