export type RequestStatus = 'Approved' | 'Pending' | 'Rejected';
export type StageStatus = 'completed' | 'in_progress' | 'rejected' | 'not_reached' | 'pending' | 'returned' | 'not_required';

export interface Draft {
  id: string;
  title: string;
  lastUpdated: string; // ISO date
  itemCount: number;
}

export interface WorkflowStage {
  name: string;
  status: StageStatus;
  role?: string;
  date?: string;
}

export interface RequestDocument { id: string; fileName: string; url?: string }
export interface RequestComment { id: string; author: string; text: string; createdAt: string }

export interface ProcurementRequest {
  id: string;
  reference: string;
  title: string;
  submittedBy: string;
  campus: string;
  department: string;
  submittedAt: string;
  status: RequestStatus;
  category: 'Goods' | 'Services';
  totalAmountUGX: number;
  stages: WorkflowStage[];
  rejection?: { by: string; role: string; at: string; reason: string };
  summary: { purpose: string; description: string; items: { name: string; quantity: number }[]; notes?: string };
  documents: RequestDocument[];
  comments: RequestComment[];
}
