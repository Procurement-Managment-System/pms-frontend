import type {
  RequestKind,
  RequisitionItem,
  RequisitionPayload,
  RequisitionValidationIssue,
} from '../../../types';
import { KIND_REQUIRED, amountKeyFor } from '../requisitionModel';
import { ApiError } from './ApiClient';

export interface RequisitionRequest {
  title: string;
  department: number;
  request_type: RequestKind | '';
  is_emergency: boolean;
  emergency_justification: string;
  items: {
    catalogue_item: number | null;
    custom_name: string;
    quantity: number;
    notes: string;
  }[];
}

const NETWORK_ERROR = "Couldn't reach the server. Check your connection and try again.";

const TOP_LEVEL_FIELDS: Record<string, string> = {
  title: 'title',
  department: 'department',
  request_type: 'requestKind',
  emergency_justification: 'emergencyJustification',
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
    const isEmergency = form.priority === 'emergency';
    const amountKey = amountKeyFor(form.requestKind || 'goods');
    return {
      title: form.title,
      department: Number(form.department),
      request_type: form.requestKind,
      is_emergency: isEmergency,
      emergency_justification: isEmergency ? form.emergencyJustification : '',
      items: form.items.map((item) => ({
        catalogue_item: item.isCustom ? null : item.catalogueItemId,
        custom_name: item.isCustom ? item.name.trim() : '',
        quantity: item[amountKey],
        notes: item.specification,
      })),
    };
  }

  static toIssues(error: unknown, form: RequisitionPayload): RequisitionValidationIssue[] {
    if (!(error instanceof ApiError)) return [{ field: 'form', message: NETWORK_ERROR }];
    if (!isRecord(error.body)) {
      return [
        { field: 'form', message: `The server rejected the request (error ${error.status}). Please try again.` },
      ];
    }
    const issues = Object.entries(error.body).flatMap(([key, value]) =>
      key === 'items'
        ? RequisitionMapper.itemIssues(value, form)
        : RequisitionMapper.fieldIssues(key, value),
    );
    return issues.length > 0
      ? issues
      : [{ field: 'form', message: `The server rejected the request (error ${error.status}). Please try again.` }];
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
        quantity: amountKeyFor(form.requestKind || 'goods'),
        notes: 'specification',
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
