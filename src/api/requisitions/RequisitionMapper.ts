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
  routing_mode?: 'catalogue' | 'legacy';
  school?: number | null;
  shop?: number | null;
  section?: number | null;
  title: string;
  campus?: string;
  cost_centre: string;
  justification: string;
  required_date: string | null;
  comments: string;
  department: number | null;
  request_type: RequestKind | '';
  classification?: 'academic' | 'non_academic' | '';
  is_emergency: boolean;
  is_non_catalogue: boolean;
  emergency_justification: string;
  items: {
    item_type?: LineKind;
    catalogue_item: number | null;
    custom_name: string;
    custom_details: string;
    unit: string;
    quantity: number;
    estimated_unit_cost: string | null;
    notes: string;
    purpose?: string;
    requested_classification?: string;
  }[];
}

const NETWORK_ERROR = "Couldn't reach the server. Check your connection and try again.";

const TOP_LEVEL_FIELDS: Record<string, string> = {
  school: 'school', shop: 'school', destination: 'school',
  title: 'title',
  campus: 'campus',
  cost_centre: 'costCentre',
  justification: 'justification',
  required_date: 'requiredDate',
  comments: 'comments',
  department: 'department',
  request_type: 'requestKind',
  classification: 'classification',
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
    const lines = form.items.filter(
      (item) =>
        item.catalogueItemId !== null ||
        item.name.trim() !== '' ||
        item.specification.trim() !== '' ||
        item.unit.trim() !== '' ||
        item.unitPrice !== 0 ||
        item[amountKey(item)] !== 1,
    );
    // The requester no longer picks goods or services: the lines decide it.
    const lineKinds = new Set(lines.map((item) => lineKind(item, kind)));
    const requestType = lineKinds.size > 1 ? 'mixed' : lineKinds.has('services') ? 'services' : lineKinds.size ? 'goods' : '';
    const forShop = Boolean(form.shop);
    return {
      title: form.title,
      ...(form.routingMode ? { routing_mode: form.routingMode } : {}),
      ...(form.routingMode === 'catalogue' ? {} : { campus: form.campus }),
      ...(form.school === undefined ? {} : { school: form.school }),
      ...(form.shop === undefined ? {} : { shop: form.shop }),
      ...(form.section === undefined ? {} : { section: form.section }),
      cost_centre: form.costCentre,
      justification: form.justification,
      required_date: form.requiredDate || null,
      comments: form.comments,
      department: form.routingMode === 'catalogue' ? null : form.department ? Number(form.department) : null,
      request_type: requestType,
      ...(form.routingMode === 'catalogue' ? { classification: forShop ? '' : form.classification ?? '' } : {}),
      is_emergency: isEmergency,
      is_non_catalogue: form.items.some((item) => item.isCustom),
      emergency_justification: form.emergencyJustification,
      items: lines
        .map((item) => ({
          item_type: lineKind(item, kind),
          catalogue_item: item.isCustom ? null : item.catalogueItemId,
          custom_name: item.isCustom ? item.name.trim() : '',
          custom_details: item.isCustom ? item.specification : '',
          quantity: item[amountKey(item)],
          unit: item.unit,
          estimated_unit_cost:
            Number.isFinite(item.unitPrice) && item.unitPrice > 0
              ? item.unitPrice.toFixed(2)
              : null,
          notes: item.specification,
          ...(form.routingMode === 'catalogue' ? {
            purpose: item.purpose?.trim() || '',
            // A school request's own classification routes every line; a shop's use-dependent lines are Shop services.
            requested_classification: item.catalogue?.classification_depends_on_use && forShop ? 'shop_services' : '',
          } : {}),
        })),
    };
  }

  static fromRecord(record: RequisitionRecord): RequisitionPayload {
    const items = Array.isArray(record.items) ? record.items : [];
    return {
      title: record.title ?? '',
      ...(record.routing_mode ? { routingMode: record.routing_mode } : {}),
      campus: record.campus ?? '',
      ...(record.school == null ? {} : { school: record.school }),
      ...(record.shop == null ? {} : { shop: record.shop }),
      ...(record.section == null ? {} : { section: record.section }),
      department: record.department == null ? '' : String(record.department),
      costCentre: record.cost_centre ?? '',
      classification: record.classification === 'academic' || record.classification === 'non_academic' ? record.classification : '',
      requestKind: 'mixed',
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
              purpose: item.purpose || '',
              requestedClassification: item.requested_classification || '',
              itemKind: (item.item_type || record.request_type) === 'services' ? 'services' : 'goods',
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
    const routingIssues = Array.isArray(error.body.routing_issues)
      ? error.body.routing_issues.flatMap((entry) => {
          if (!isRecord(entry)) return [];
          const line = typeof entry.line_index === 'number' ? form.items[entry.line_index] : undefined;
          return toMessages(entry.messages).map((message) => ({
            field: line ? `items.${line.id}.name` : 'items', message,
          }));
        }) : [];
    const issues = Object.entries(error.body).filter(([key]) => key !== 'routing_issues').flatMap(([key, value]) =>
      key === 'items'
        ? RequisitionMapper.itemIssues(value, form)
        : RequisitionMapper.fieldIssues(key, value),
    );
    const combined = [...routingIssues, ...issues];
    return combined.length > 0
      ? combined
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

    return value.flatMap((entry): RequisitionValidationIssue[] => {
      if (typeof entry === 'string') return [{ field: 'items', message: entry }];
      const item: RequisitionItem | undefined = form.items[value.indexOf(entry)];
      if (!item || !isRecord(entry)) return [];

      const fieldFor: Record<string, string> = {
        catalogue_item: 'name',
        custom_name: 'name',
        custom_details: 'specification',
        quantity: amountKeyFor(lineKind(item, form.requestKind || 'goods')),
        estimated_unit_cost: 'unitPrice',
        notes: 'specification',
        item_type: 'name',
        purpose: 'purpose', requested_classification: 'requestedClassification',
      };
      return Object.entries(entry).flatMap(([key, messages]) =>
        toMessages(messages).map((message) => ({
          field: `items.${item.id}.${fieldFor[key] ?? 'name'}`,
          message,
        })),
      );
    });
  }
}
