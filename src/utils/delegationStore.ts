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

export const delegationStorageKey = 'greenhill.technical-specification-delegations';
const delegationChangeEvent = 'greenhill:delegations-changed';
export const delegationUsers = [
  'Alex Morgan · ICT',
  'Grace Nambasa · Procurement',
  'Daniel Okello · Facilities',
];

export function loadDelegations(): DelegatedSpecificationRequest[] {
  const value = window.localStorage.getItem(delegationStorageKey);
  if (!value) return [];
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed)) throw new Error('Delegation records are not in a readable format.');
  return parsed as DelegatedSpecificationRequest[];
}

export function saveDelegations(records: DelegatedSpecificationRequest[]) {
  window.localStorage.setItem(delegationStorageKey, JSON.stringify(records));
  window.dispatchEvent(new Event(delegationChangeEvent));
}

export function getDelegationStatus(id: string): DelegationStatus | null {
  if (!id) return null;
  try {
    return loadDelegations().find((request) => request.id === id)?.status ?? null;
  } catch {
    return null;
  }
}

export function subscribeToDelegations(onChange: () => void) {
  window.addEventListener(delegationChangeEvent, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(delegationChangeEvent, onChange);
    window.removeEventListener('storage', onChange);
  };
}
