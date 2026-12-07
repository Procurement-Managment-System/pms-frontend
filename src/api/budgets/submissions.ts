import { download, request } from '../client.ts';

export type BudgetUploadRow = {
  cost_center_code: string;
  name: string;
  amount: string;
  code?: string;
  gl_code?: string;
  department?: string;
  item_code?: string;
  category_code?: string;
  school_code?: string;
  section_id?: number;
  section_name?: string;
  shared_department?: boolean;
  start_date?: string;
  end_date?: string;
  unit?: string;
  unit_cost?: string;
  maximum_quantity?: string;
  source?: { sheet: string; row: number; monthly_amounts: Record<string, string> };
};
export type BudgetSubmission = {
  id: number;
  title: string;
  financial_year: number;
  financial_year_name: string;
  school?: number | null;
  school_name?: string;
  submitted_by: string;
  total: string;
  status: string;
  created_at: string;
  original_name: string;
  has_document: boolean;
  can_decide: boolean;
  rows: BudgetUploadRow[];
  decisions: { name: string; stage: string; decision: string; note: string; at: string }[];
};
export type SkippedBudgetRow = { row: number; school: string; department: string; cost_center: string; item: string; amount: string };
export type BudgetUploadOptions = {
  sections?: { id: number; name: string; school_id: number }[];
  schools?: { id: number; code: string; name: string }[];
  cost_centers: {
    id: number;
    code: string;
    name: string;
    department_id: number;
    department__name: string;
    schools?: string[];
  }[];
  financial_years: { id: number; name: string }[];
};
const endpoint = '/api/budget-submissions/';
export const budgetSubmissionsApi = {
  list: (signal?: AbortSignal) => request<BudgetSubmission[]>(endpoint, { signal }),
  options: (signal?: AbortSignal) =>
    request<BudgetUploadOptions>(`${endpoint}options/`, { signal }),
  template: () => download(`${endpoint}template/`, 'budget-upload-template.xlsx'),
  extract: (file: File, costCenterCode = '', school = '') => {
    const body = new FormData();
    body.append('file', file);
    if (costCenterCode) body.append('cost_center_code', costCenterCode);
    if (school) body.append('school', school);
    return request<{ rows: BudgetUploadRow[]; skipped?: SkippedBudgetRow[] }>(`${endpoint}extract/`, { method: 'POST', body });
  },
  submit: (title: string, year: string, rows: BudgetUploadRow[], file: File | null, school = '') => {
    const body = new FormData();
    body.append('title', title);
    body.append('financial_year', year);
    body.append('rows', JSON.stringify(rows));
    if (school) body.append('school', school);
    if (file) body.append('file', file);
    return request<BudgetSubmission>(endpoint, { method: 'POST', body });
  },
  review: (id: number, decision: 'approve' | 'reject', note: string) =>
    request<BudgetSubmission>(`${endpoint}${id}/review/`, {
      method: 'POST',
      body: JSON.stringify({ decision, note }),
    }),
  download: (item: BudgetSubmission) =>
    download(`${endpoint}${item.id}/download/`, item.original_name),
};
