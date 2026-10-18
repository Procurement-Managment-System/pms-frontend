import type { RequestKind } from '../../../types';
import { ApiClient, apiClient } from './ApiClient';

export interface LookupOption {
  id: number;
  name: string;
  category?: string;
  description?: string;
}

type Listing = LookupOption[] | { results: LookupOption[]; next: string | null };

const unwrap = (data: Listing): LookupOption[] => (Array.isArray(data) ? data : data.results);

/** Reads active departments and approved catalogue items for the requisition form. */
export class LookupService {
  private readonly client: ApiClient;

  constructor(client: ApiClient = apiClient) {
    this.client = client;
  }

  async departments(): Promise<LookupOption[]> {
    return unwrap(await this.client.get<Listing>('/api/departments/'));
  }

  async catalogue(kind: RequestKind): Promise<LookupOption[]> {
    const query = new URLSearchParams({
      type: kind,
      is_active: 'true',
      page_size: '100',
    });
    const options: LookupOption[] = [];
    for (let page = 1; ; page += 1) {
      const result = await this.client.get<Listing>(`/api/catalogue/items/?${query}&page=${page}`);
      if (Array.isArray(result)) return [...options, ...result];
      options.push(...result.results);
      if (!result.next) return options;
    }
  }
}

export const lookupService = new LookupService();
