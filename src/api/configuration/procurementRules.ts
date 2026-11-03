import { listRecords } from '../../hooks/useApiCollection.ts';

export interface ProcurementRuleRecord {
  id: number;
  name: string;
  code: string;
  description: string;
  procurement_method: 'open_tender' | 'restricted_tender' | 'rfq' | 'single_source' | 'direct' | string;
  procurement_method_display: string;
  min_amount: string | number;
  max_amount: string | number | null;
  requires_rfq: boolean;
  minimum_quotes: number;
  requires_board_approval: boolean;
  currency: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/** Reads the existing procurement rules used to describe approved value bands. */
export const procurementRulesApi = {
  listActive(signal?: AbortSignal) {
    return listRecords<ProcurementRuleRecord>('/api/procurement-rules/?is_active=true&page_size=100', signal);
  },
};
