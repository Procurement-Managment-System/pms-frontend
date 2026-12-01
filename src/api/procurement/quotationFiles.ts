import { request, download } from '../client.ts';

export interface QuotationItem {
  id: number;
  requisition_id: number;
  reference: string;
  name: string;
  category: string;
  details: string;
  unit: string;
  quantity: number;
  school: string;
  department: string;
  required_date: string | null;
}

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
  };
}

const base = '/api/requisitions/quotation-files/';
export const quotationFilesApi = {
  items: (signal?: AbortSignal) => request<QuotationItem[]>(`${base}items/`, { signal }),
  list: (signal?: AbortSignal) => request<QuotationFile[]>(base, { signal }),
  create: (data: { title: string; items: number[]; required_delivery_date: string | null; instructions: string; kind?: 'RFQ' | 'RFP' }) =>
    request<QuotationFile>(base, { method: 'POST', body: JSON.stringify(data) }),
  remove: (id: number) => request<void>(`${base}${id}/`, { method: 'DELETE' }),
  download: (file: QuotationFile, format: 'xlsx' | 'docx' | 'pdf') =>
    download(`${base}${file.id}/download/?file_format=${format}`, `${file.content.kind || 'RFQ'}-${String(file.id).padStart(6, '0')}.${format}`),
};
