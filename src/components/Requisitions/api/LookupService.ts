import type { RequestKind } from '../../../types';
import { ApiClient, apiClient } from './ApiClient';

export interface LookupOption {
  id: number;
  name: string;
}

type Listing = LookupOption[] | { results: LookupOption[] };

const unwrap = (data: Listing): LookupOption[] => (Array.isArray(data) ? data : data.results);

/** Reads the lists the form needs. TODO: confirm both paths with the teammates who own them. */
export class LookupService {
  private readonly client: ApiClient;

  constructor(client: ApiClient = apiClient) {
    this.client = client;
  }

  async departments(): Promise<LookupOption[]> {
    return unwrap(await this.client.get<Listing>('/api/departments/'));
  }

  async catalogue(kind: RequestKind): Promise<LookupOption[]> {
    return unwrap(await this.client.get<Listing>(`/api/catalogue/?type=${kind}`));
  }
}

export const lookupService = new LookupService();
