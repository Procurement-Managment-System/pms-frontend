export type DelegationStatus = 'Awaiting specifications' | 'Completed';

export interface DelegatedSpecificationRequest {
  id: string;
  requestTitle: string;
  requester: string;
  department: string;
  itemDescription: string;
  quantity: number;
  estimatedTotal: number;
  delegate: string;
  note: string;
  status: DelegationStatus;
  specifications: string;
  createdAt: string;
  completedAt?: string;
}
