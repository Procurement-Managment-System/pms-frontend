import { request, download } from '../client.ts';

export interface QuotationItem {
  id: number;
  requisition_id: number;
  reference: string;
  name: string;
  item_type?: 'goods' | 'services';
  category: string;
  details: string;
  unit: string;
  quantity: number;
  school: string;
  department: string;
  required_date: string | null;
}

/** Delivery requirement for the supplier. */
export interface RfqTerms {
  delivery_place: string;
  contact_name?: string;
  contact_details?: string;
}

/** What the one-page RFP holds (backend item B15). */
export interface RfpDetails {
  work_title: string;
  overview?: string;
  location: string;
  work_window: string;
  finish_by: string | null;
  deliverables: { id: string; name: string; acceptance?: string; target_date?: string }[];
  submission_items: { id: string; name: string; required: boolean; criterion_id: string | null }[];
  site_visit_at: string | null;
  questions_by: string | null;
  quality_weight: number;
  price_weight: number;
  pass_mark: number;
  criteria: { id: string; name: string; weight: number }[];
}

export type QuotationFileInput = {
  title: string;
  items: number[];
  required_delivery_date: string | null;
  instructions: string;
  kind?: 'RFQ' | 'RFP';
} & Partial<RfqTerms> & Partial<RfpDetails>;

export interface QuotationFile {
  id: number;
  reference: string;
  title: string;
  created_at: string;
  sourcing_id?: number | null;
  content: {
    kind?: 'RFQ' | 'RFP';
    schools: { name: string; address: string; phone: string }[];
    items: QuotationItem[];
    issued_on: string;
    required_delivery_date: string | null;
    instructions: string;
  } & Partial<RfqTerms> & Partial<RfpDetails>;
}

const base = '/api/requisitions/quotation-files/';
export const quotationFilesApi = {
  items: (signal?: AbortSignal) => request<QuotationItem[]>(`${base}items/`, { signal }),
  list: (signal?: AbortSignal) => request<QuotationFile[]>(base, { signal }),
  create: (data: QuotationFileInput) =>
    request<QuotationFile>(base, { method: 'POST', body: JSON.stringify(data) }),
  remove: (id: number) => request<void>(`${base}${id}/`, { method: 'DELETE' }),
  download: (file: QuotationFile, format: 'xlsx' | 'docx' | 'pdf') =>
    download(`${base}${file.id}/download/?file_format=${format}`, `${file.content.kind || 'RFQ'}-${String(file.id).padStart(6, '0')}.${format}`),
};
