import { request } from './client.ts';
import { listRecords } from '../hooks/useApiCollection.ts';

export type SupplierProfileSummary = {
  id: number;
  name: string;
  status: string;
  registration_number: string | null;
  tax_id: string;
  business_type: string;
  contact_person: string;
  email: string;
  phone: string;
  address: string;
};

export type SupplierDashboardDocument = {
  id: number;
  document_type: string;
  original_name: string;
  expiry_date: string | null;
  status: string;
  effective_status: string;
};

export type SupplierDashboardRFQ = {
  invitation_id: number;
  reference: string;
  title: string;
  kind: string;
  closing_at: string;
  effective_status: string;
  quote_status: string | null;
  items: unknown[];
};

export type SupplierDashboardQuotation = {
  id: number;
  reference: string;
  solicitation_title: string;
  amount: string | number;
  submitted_at: string;
  status: string;
};

export type SupplierDashboardAward = {
  id: number;
  reference: string;
  status: string;
  outcome?: string;
  finalized_at: string | null;
};

export type SupplierDashboardPurchaseOrder = {
  id: number;
  reference: string;
  status: string;
  receiving_status: string;
  lines: { description?: string; item_name?: string; quantity?: number }[];
  total: string | number;
  currency: string;
  expected_delivery_date: string | null;
};

export type SupplierDashboardData = {
  profile: SupplierProfileSummary;
  documents: SupplierDashboardDocument[];
  rfqs: SupplierDashboardRFQ[];
  quotations: SupplierDashboardQuotation[];
  awards: SupplierDashboardAward[];
  purchaseOrders: SupplierDashboardPurchaseOrder[];
};

function expectList<T>(value: unknown, label: string): T[] {
  if (!Array.isArray(value)) throw new Error(`Supplier ${label} data has an unexpected format.`);
  return value as T[];
}

export const supplierDashboardApi = {
  async load(signal: AbortSignal): Promise<SupplierDashboardData> {
    const [profileValue, documentsValue] = await Promise.all([
      request<unknown>('/api/suppliers/me/', { signal }),
      request<unknown>('/api/suppliers/me/documents/', { signal }),
    ]);

    if (!profileValue || typeof profileValue !== 'object' || !('id' in profileValue) || !('name' in profileValue)) {
      throw new Error('Supplier profile data has an unexpected format.');
    }
    const profile = profileValue as SupplierProfileSummary;
    const documents = expectList<SupplierDashboardDocument>(documentsValue, 'document');

    // The backend only shows RFQs, quotations, awards and purchase orders to approved (ACTIVE) suppliers.
    // A pending, rejected or suspended supplier would get 403s, so skip those requests and show empty lists.
    if (String(profile.status ?? '').toUpperCase() !== 'ACTIVE') {
      return { profile, documents, rfqs: [], quotations: [], awards: [], purchaseOrders: [] };
    }

    const [rfqsValue, quotationsValue, awardsValue, ordersValue] = await Promise.all([
      request<unknown>('/api/suppliers/me/rfqs/', { signal }),
      request<unknown>('/api/suppliers/me/quotations/', { signal }),
      request<unknown>('/api/suppliers/me/awards/', { signal }),
      listRecords<SupplierDashboardPurchaseOrder>('/api/suppliers/me/purchase-orders/', signal),
    ]);
    return {
      profile,
      documents,
      rfqs: expectList<SupplierDashboardRFQ>(rfqsValue, 'RFQ'),
      quotations: expectList<SupplierDashboardQuotation>(quotationsValue, 'quotation'),
      awards: expectList<SupplierDashboardAward>(awardsValue, 'award'),
      purchaseOrders: ordersValue,
    };
  },
};
