import type { LineKind } from '../../types';
import { ApiClient } from './ApiClient.ts';
import type { CatalogueRoutingFields } from '../../utils/catalogueRouting.ts';

export interface LookupOption extends CatalogueRoutingFields {
  id: number;
  name: string;
  category?: string;
  categories?: string[];
  description?: string;
  unit?: string;
  /** The catalogue item's price per unit (UGX), when the catalogue sets one. */
  unit_price?: string | number | null;
  code?: string;
  campus?: string;
  department_id?: number;
  is_active?: boolean;
  type?: string;
  /** Set by the form: which catalogue (goods or services) the option was loaded from. */
  kind?: LineKind;
}

export interface LookupCategory {
  id: string;
  name: string;
  type: 'Goods' | 'Services';
  status: 'Active' | 'Inactive';
}

type Listing<T> = T[] | { results: T[]; next: string | null };

export interface RequesterAssignment {
  routing_mode?: 'catalogue';
  physical_campus_name?: string;
  school?: number;
  campus: string;
  department: string;
  department_name: string;
  shop?: number;
  shop_name?: string;
  section?: number;
  section_name?: string;
}

export interface RequesterOrganisation extends RequesterAssignment {
  message: string;
  assignments?: RequesterAssignment[];
}

/** The school or shop a request is for; the catalogue then lists only what it may order. */
export interface RequestDestination {
  school?: number | null;
  shop?: number | null;
}

function destinationQuery({ school, shop }: RequestDestination): string {
  if (shop) return `shop=${shop}`;
  if (school) return `school=${school}`;
  return '';
}

/** Reads organisation records and approved catalogue items for the requisition form. */
export class LookupService {
  private readonly client: ApiClient;

  constructor(client: ApiClient = new ApiClient()) {
    this.client = client;
  }

  private async all<T>(path: string): Promise<T[]> {
    const records: T[] = [];
    for (let page = 1; ; page += 1) {
      const query = new URLSearchParams({ page: String(page), page_size: '100' });
      const response = await this.client.get<Listing<T>>(`${path}${path.includes('?') ? '&' : '?'}${query}`);
      if (Array.isArray(response)) return [...records, ...response];
      records.push(...response.results);
      if (!response.next) return records;
    }
  }

  async campuses(): Promise<LookupOption[]> {
    const records = await this.all<LookupOption>('/api/requisition-lookups/schools/');
    return records.filter((campus) => campus.is_active !== false);
  }

  requester(workflow: 'legacy' | 'catalogue' = 'catalogue'): Promise<RequesterOrganisation> {
    return this.client.get<RequesterOrganisation>(`/api/requisition-lookups/requester/${workflow === 'catalogue' ? '?workflow=catalogue' : ''}`);
  }

  async departments(): Promise<LookupOption[]> {
    const records = await this.all<LookupOption>('/api/requisition-lookups/departments/');
    return records.filter((department) => department.is_active !== false);
  }

  async costCenters(): Promise<LookupOption[]> {
    const records = await this.all<LookupOption>('/api/requisition-lookups/cost-centers/');
    return records.filter((costCenter) => costCenter.is_active !== false);
  }

  async categories(destination: RequestDestination = {}): Promise<LookupCategory[]> {
    const query = destinationQuery(destination);
    return this.all<LookupCategory>(`/api/frontend/categories/?for_request=true${query ? `&${query}` : ''}`);
  }

  async catalogue(kind: LineKind, category = '', destination: RequestDestination = {}): Promise<LookupOption[]> {
    const query = new URLSearchParams({
      type: kind,
      is_active: 'true',
      for_request: 'true',
      page_size: '100',
    });
    if (category && category !== 'Other') query.set('category', category);
    new URLSearchParams(destinationQuery(destination)).forEach((value, key) => query.set(key, value));
    const options: LookupOption[] = [];
    for (let page = 1; ; page += 1) {
      const result = await this.client.get<Listing<LookupOption>>(
        `/api/catalogue/items/?${query}&page=${page}`,
      );
      if (Array.isArray(result)) return [...options, ...result];
      options.push(...result.results);
      if (!result.next) return options;
    }
  }
}

export const lookupService = new LookupService();
