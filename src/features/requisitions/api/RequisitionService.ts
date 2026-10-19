import type { RequisitionPayload } from '../../../types';
import { ApiClient, apiClient } from './ApiClient';
import { RequisitionMapper } from './RequisitionMapper';

export interface SavedRequisition {
  id: number;
  status: string;
}

const BASE_PATH = '/api/requisitions/';

export class RequisitionService {
  private readonly client: ApiClient;

  constructor(client: ApiClient = apiClient) {
    this.client = client;
  }

  /** Creates the draft, or updates it when it was already saved once. */
  saveDraft(form: RequisitionPayload, draftId?: number): Promise<SavedRequisition> {
    const body = RequisitionMapper.toRequest(form);
    return draftId === undefined
      ? this.client.post<SavedRequisition>(BASE_PATH, body)
      : this.client.patch<SavedRequisition>(`${BASE_PATH}${draftId}/`, body);
  }

  submit(draftId: number): Promise<SavedRequisition> {
    return this.client.post<SavedRequisition>(`${BASE_PATH}${draftId}/submit/`);
  }
}

export const requisitionService = new RequisitionService();
