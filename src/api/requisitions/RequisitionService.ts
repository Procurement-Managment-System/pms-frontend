import type { RequisitionPayload } from '../../types';
import { normalizeRequisition, type RawRequisition, type RequisitionRecord } from './requisitions.ts';
import { ApiClient } from './ApiClient.ts';
import { RequisitionMapper } from './RequisitionMapper.ts';

export interface SavedRequisition {
  id: number;
  status: 'DRAFT' | 'RETURNED_FOR_REVISION' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'RECEIVED' | 'DELIVERED' | 'VERIFIED' | 'DISPUTED';
  current_level_name?: string | null;
  workflow_route_name?: string | null;
}

export class RequisitionService {
  private readonly client: ApiClient;
  private readonly basePath: string;

  constructor(
    client: ApiClient = new ApiClient(),
    basePath = '/api/requisitions/',
  ) {
    this.client = client;
    this.basePath = basePath;
  }

  getDraft(draftId: number): Promise<RequisitionRecord> {
    return this.client
      .get<RawRequisition>(`${this.basePath}${draftId}/`)
      .then(normalizeRequisition);
  }

  /** Creates the draft, or updates it when it was already saved once. */
  async saveDraft(form: RequisitionPayload, draftId?: number): Promise<SavedRequisition> {
    const body = RequisitionMapper.toRequest(form);
    const saved = await (draftId === undefined
      ? this.client.post<SavedRequisition>(this.basePath, body)
      : this.client.patch<SavedRequisition>(`${this.basePath}${draftId}/`, body));
    if (!Number.isSafeInteger(saved.id) || saved.id < 1) {
      throw new Error('Invalid requisition ID.');
    }
    if (saved.status !== 'DRAFT' && saved.status !== 'RETURNED_FOR_REVISION') {
      throw new Error('The server did not save the requisition as a draft.');
    }
    return saved;
  }

  async submit(draftId: number): Promise<SavedRequisition> {
    const submitted = await this.client.post<SavedRequisition>(
      `${this.basePath}${draftId}/submit/`,
    );
    if (submitted.id !== draftId || submitted.status !== 'SUBMITTED') {
      throw new Error('The server did not confirm that the requisition was submitted.');
    }
    return submitted;
  }
}

export const requisitionService = new RequisitionService();
export const myRequisitionService = new RequisitionService(undefined, '/api/requisitions/my/');
