import type { RequestKind } from '../../../types';
import { ApiClient, apiClient } from './ApiClient';

export interface LookupOption {
  id: number;
  name: string;
  category?: string;
  description?: string;
  code?: string;
  campus?: string;
  department_id?: number;
  is_active?: boolean;
}

type Listing<T> = T[] | { results: T[]; next: string | null };

/** Reads organisation records and approved catalogue items for the requisition form. */
export class LookupService {
  private readonly client: ApiClient;

  constructor(client: ApiClient = apiClient) {
    this.client = client;
  }

  private async all<T>(path: string): Promise<T[]> {
    const records: T[] = [];
    for (let page = 1; ; page += 1) {
      const query = new URLSearchParams({ page: String(page), page_size: '100' });
      const response = await this.client.get<Listing<T>>(`${path}?${query}`);
      if (Array.isArray(response)) return [...records, ...response];
      records.push(...response.results);
      if (!response.next) return records;
    }
  }

  async campuses(): Promise<LookupOption[]> {
    const records = await this.all<LookupOption>('/api/campuses/');
    return records.filter((campus) => campus.is_active !== false);
  }

  async departments(): Promise<LookupOption[]> {
    const records = await this.all<LookupOption>('/api/departments/');
    return records.filter((department) => department.is_active !== false);
  }

  async costCenters(): Promise<LookupOption[]> {
    const records = await this.all<LookupOption>('/api/cost-centers/');
    return records.filter((costCenter) => costCenter.is_active !== false);
  }

  async catalogue(kind: RequestKind): Promise<LookupOption[]> {
    const query = new URLSearchParams({
      type: kind,
      is_active: 'true',
      page_size: '100',
    });
    const options: LookupOption[] = [];
    for (let page = 1; ; page += 1) {
      const result = await this.client.get<Listing<LookupOption>>(`/api/catalogue/items/?${query}&page=${page}`);
      if (Array.isArray(result)) return [...options, ...result];
      options.push(...result.results);
      if (!result.next) return options;
    }
  }
}

export const lookupService = new LookupService();
