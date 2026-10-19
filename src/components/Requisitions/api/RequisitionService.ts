import type { RequisitionPayload } from '../../../types';
import type { RequisitionRecord } from '../../../api/requisitions';
import { ApiClient } from './ApiClient';
import { RequisitionMapper } from './RequisitionMapper';

export interface SavedRequisition {
  id: number;
  status: 'DRAFT' | 'RETURNED' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'DELIVERED';
}

const BASE_PATH = '/api/requisitions/';

export class RequisitionService {
  private readonly client: ApiClient;

  constructor(client: ApiClient = new ApiClient()) {
    this.client = client;
  }

  getDraft(draftId: number): Promise<RequisitionRecord> {
    return this.client.get<RequisitionRecord>(`${BASE_PATH}${draftId}/`);
  }

  /** Creates the draft, or updates it when it was already saved once. */
  async saveDraft(form: RequisitionPayload, draftId?: number): Promise<SavedRequisition> {
    const body = RequisitionMapper.toRequest(form);
    const saved = await (draftId === undefined
      ? this.client.post<SavedRequisition>(BASE_PATH, body)
      : this.client.patch<SavedRequisition>(`${BASE_PATH}${draftId}/`, body));
    if (saved.status !== 'DRAFT' && saved.status !== 'RETURNED') {
      throw new Error('The server did not save this requisition as a draft or returned request.');
    }
    return saved;
  }

  submit(draftId: number): Promise<SavedRequisition> {
    return this.client.post<SavedRequisition>(`${BASE_PATH}${draftId}/submit/`);
  }
}

export const requisitionService = new RequisitionService();
