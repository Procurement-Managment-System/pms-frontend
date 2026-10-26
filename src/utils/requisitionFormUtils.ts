export type RequestKind = 'goods' | 'services' | '';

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
}

export interface RequisitionPayload {
  title: string;
  campus: string;
  department: string;
  costCentre: string;
  category: string;
  requestKind: RequestKind;
  priority: 'emergency' | 'flexible' | 'normal';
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

export const MAX_SUPPORTING_DOCUMENT_SIZE = 10 * 1024 * 1024;
export const MIN_EMERGENCY_JUSTIFICATION_LENGTH = 20;

export function calculateItemTotal(item: RequisitionItem, requestKind: RequestKind): number {
  const unitPrice = Math.max(0, Number(item.unitPrice) || 0);
  if (requestKind === 'goods') {
    return Math.max(0, Number(item.quantity) || 0) * unitPrice;
  }
  if (requestKind === 'services') {
    return Math.max(0, Number(item.duration) || 0) * unitPrice;
  }
  return 0;
}

export function validateRequisition(data: RequisitionPayload): RequisitionValidationIssue[] {
  const issues: RequisitionValidationIssue[] = [];
  const addIssue = (field: string, message: string) => {
    issues.push({ field, message });
  };

  if (!data.title.trim()) {
    addIssue('title', 'Enter a requisition title.');
  }
  if (!data.campus) {
    addIssue('campus', 'Select a campus.');
  }
  if (!data.department) {
    addIssue('department', 'Select a department.');
  }
  if (!data.costCentre.trim()) {
    addIssue('costCentre', 'Enter a cost centre.');
  }
  if (!data.category) {
    addIssue('category', 'Select a category.');
  }
  if (data.requestKind !== 'goods' && data.requestKind !== 'services') {
    addIssue('requestKind', 'Please select Goods or Services before submitting your requisition.');
  }
  if (!data.justification.trim()) {
    addIssue('justification', 'Provide a business justification.');
  }
  if (data.priority === 'emergency') {
    if (!data.requiredDate) {
      addIssue('requiredDate', 'Choose a required date for an emergency requisition.');
    }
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

    if (data.requestKind === 'goods') {
      if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
        addIssue(`${prefix}.quantity`, 'Enter a quantity greater than zero.');
      }
    } else if (data.requestKind === 'services') {
      if (!item.specification.trim()) {
        addIssue(`${prefix}.specification`, 'Describe the service specifications or scope.');
      }
      if (!Number.isFinite(item.duration) || item.duration <= 0) {
        addIssue(`${prefix}.duration`, 'Enter a duration greater than zero.');
      }
    }

    if (data.requestKind && !item.unit.trim()) {
      addIssue(
        `${prefix}.unit`,
        data.requestKind === 'goods'
          ? 'Enter a unit of measure.'
          : 'Enter the service duration unit.',
      );
    }

    if (data.requestKind && (!Number.isFinite(item.unitPrice) || item.unitPrice <= 0)) {
      addIssue(`${prefix}.unitPrice`, 'Enter an estimated cost greater than zero.');
    }
  });

  data.supportingDocuments.forEach((file) => {
    if (file.size > MAX_SUPPORTING_DOCUMENT_SIZE) {
      addIssue('supportingDocuments', `${file.name} exceeds the 10 MB per-file limit.`);
    }
  });

  return issues;
}
