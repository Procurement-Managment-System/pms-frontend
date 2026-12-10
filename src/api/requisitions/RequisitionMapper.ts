import type {
  LineKind,
  RequestKind,
  RequisitionItem,
  RequisitionPayload,
  RequisitionValidationIssue,
} from '../../types';
import { KIND_REQUIRED, amountKeyFor, createItem } from '../../types/requisition.ts';
import { ApiError } from './ApiClient.ts';
import type { RequisitionRecord } from './requisitions.ts';
import { urgencyForDate } from '../../utils/requisitionUrgency.ts';
import { lineKind } from '../../utils/requisitionFormUtils.ts';

export interface RequisitionRequest {
  shop?: number | null;
  section?: number | null;
  title: string;
  campus: string;
  cost_centre: string;
  category: string;
  justification: string;
  required_date: string | null;
  comments: string;
  department: number | null;
  request_type: RequestKind | '';
  is_emergency: boolean;
  is_non_catalogue: boolean;
  emergency_justification: string;
  items: {
    /** Sent only when `request_type` is `mixed`. */
    item_type?: LineKind;
    catalogue_item: number | null;
    custom_name: string;
    custom_details: string;
    unit: string;
    quantity: number;
    estimated_unit_cost: string | null;
    notes: string;
  }[];
}

const NETWORK_ERROR = "Couldn't reach the server. Check your connection and try again.";

const TOP_LEVEL_FIELDS: Record<string, string> = {
  title: 'title',
  campus: 'campus',
  cost_centre: 'costCentre',
  category: 'category',
  justification: 'justification',
  required_date: 'requiredDate',
  comments: 'comments',
  department: 'department',
  request_type: 'requestKind',
  is_emergency: 'priority',
  emergency_justification: 'emergencyJustification',
  estimated_unit_cost: 'items',
  custom_name: 'name',
  custom_details: 'specification',
  detail: 'form',
  non_field_errors: 'form',
};

const toMessages = (value: unknown): string[] => {
  if (typeof value === 'string' || typeof value === 'number') return [String(value)];
  if (Array.isArray(value)) return value.flatMap(toMessages);
  if (isRecord(value)) return Object.values(value).flatMap(toMessages);
  return [];
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Translates between the form's shape and the Django API's shape. */
export class RequisitionMapper {
  static toRequest(form: RequisitionPayload): RequisitionRequest {
    const isEmergency = urgencyForDate(form.requiredDate) === 'emergency';
    const kind = form.requestKind || 'goods';
    const amountKey = (item: RequisitionItem) => amountKeyFor(lineKind(item, kind));
    const items = RequisitionMapper.itemsForRequest(form, kind);
    return {
      title: form.title,
      campus: form.campus,
      ...(form.shop === undefined ? {} : { shop: form.shop }),
      ...(form.section === undefined ? {} : { section: form.section }),
      cost_centre: form.costCentre,
      category: form.category,
      justification: form.justification,
      required_date: form.requiredDate || null,
      comments: form.comments,
      department: form.department ? Number(form.department) : null,
      request_type: form.requestKind,
      is_emergency: isEmergency,
      is_non_catalogue: form.category === 'Other' || form.items.some((item) => item.isCustom),
      emergency_justification: form.emergencyJustification,
      items: items.map((item) => ({
        ...(kind === 'mixed' ? { item_type: lineKind(item, kind) } : {}),
        catalogue_item: item.isCustom ? null : item.catalogueItemId,
        custom_name: item.isCustom ? item.name.trim() : '',
        custom_details: item.isCustom ? item.specification : '',
        quantity: item[amountKey(item)],
        unit: item.unit,
        estimated_unit_cost:
          Number.isFinite(item.unitPrice) && item.unitPrice > 0 ? item.unitPrice.toFixed(2) : null,
        notes: item.specification,
      })),
    };
  }

  static fromRecord(record: RequisitionRecord): RequisitionPayload {
    const items = Array.isArray(record.items) ? record.items : [];
    return {
      title: record.title ?? '',
      campus: record.campus ?? '',
      ...(record.shop == null ? {} : { shop: record.shop }),
      ...(record.section == null ? {} : { section: record.section }),
      department: record.department == null ? '' : String(record.department),
      costCentre: record.cost_centre ?? '',
      category: record.category ?? '',
      requestKind: record.request_type ?? '',
      priority: record.is_emergency ? 'emergency' : 'normal',
      emergencyJustification: record.emergency_justification ?? '',
      justification: record.justification ?? '',
      requiredDate: record.required_date ?? '',
      supportingDocuments: [],
      items:
        items.length > 0
          ? items.map((item) => ({
              id: `draft-item-${item.id}`,
              catalogueItemId: item.catalogue_item,
              isCustom: item.catalogue_item == null && Boolean(item.custom_name),
              name: item.item_name || item.custom_name || item.catalogue_item_name || '',
              specification: item.custom_details || item.notes || '',
              quantity: Number(item.quantity) || 1,
              unitPrice: Number(item.estimated_unit_cost ?? item.unit_price) || 0,
              duration: Number(item.quantity) || 1,
              unit: item.unit ?? '',
              ...(record.request_type === 'mixed'
                ? { itemKind: item.item_type === 'services' ? 'services' : 'goods' }
                : {}),
            }))
          : [createItem()],
      clarificationRecipient: '',
      clarificationMessage: '',
      comments: record.comments ?? '',
    };
  }

  static toIssues(error: unknown, form: RequisitionPayload): RequisitionValidationIssue[] {
    if (!(error instanceof ApiError)) return [{ field: 'form', message: NETWORK_ERROR }];
    if (!isRecord(error.body)) {
      return [
        {
          field: 'form',
          message:
            error.status === undefined
              ? error.message
              : `The server rejected the request (error ${error.status}). Please try again.`,
        },
      ];
    }
    const issues = Object.entries(error.body).flatMap(([key, value]) =>
      key === 'items'
        ? RequisitionMapper.itemIssues(value, form)
        : RequisitionMapper.fieldIssues(key, value),
    );
    return issues.length > 0
      ? issues
      : [
          {
            field: 'form',
            message:
              error.status === undefined
                ? error.message
                : `The server rejected the request (error ${error.status}). Please try again.`,
          },
        ];
  }

  private static fieldIssues(key: string, value: unknown): RequisitionValidationIssue[] {
    const field = TOP_LEVEL_FIELDS[key] ?? 'form';
    return toMessages(value).map((message) => ({
      field,
      message:
        key === 'request_type' && !message.includes('cannot be changed') ? KIND_REQUIRED : message,
    }));
  }

  private static itemIssues(
    value: unknown,
    form: RequisitionPayload,
  ): RequisitionValidationIssue[] {
    if (typeof value === 'string') return [{ field: 'items', message: value }];
    if (!Array.isArray(value)) {
      const messages = toMessages(value);
      return messages.map((message) => ({ field: 'items', message }));
    }

    const kind = form.requestKind || 'goods';
    const submittedItems = RequisitionMapper.itemsForRequest(form, kind);
    return value.flatMap((entry, index): RequisitionValidationIssue[] => {
      if (typeof entry === 'string') return [{ field: 'items', message: entry }];
      const item: RequisitionItem | undefined = submittedItems[index];
      if (!item || !isRecord(entry)) return [];

      const fieldFor: Record<string, string> = {
        catalogue_item: 'name',
        custom_name: 'name',
        custom_details: 'specification',
        quantity: amountKeyFor(lineKind(item, kind)),
        estimated_unit_cost: 'unitPrice',
        notes: 'specification',
        item_type: 'name',
      };
      return Object.entries(entry).flatMap(([key, messages]) =>
        toMessages(messages).map((message) => ({
          field: `items.${item.id}.${fieldFor[key] ?? 'name'}`,
          message,
        })),
      );
    });
  }

  private static itemsForRequest(form: RequisitionPayload, kind: RequestKind): RequisitionItem[] {
    return form.items.filter((item) => {
      const amountKey = amountKeyFor(lineKind(item, kind));
      return (
        item.catalogueItemId !== null ||
        item.name.trim() !== '' ||
        item.specification.trim() !== '' ||
        item.unit.trim() !== '' ||
        item.unitPrice !== 0 ||
        item[amountKey] !== 1
      );
    });
  }
}
