import {
  ApiError as SharedApiError,
  request as sharedRequest,
} from '../client.ts';

export class ApiError extends Error {
  public readonly status?: number;
  public readonly body: unknown;

  constructor(message: string, status?: number, body?: unknown) {
    super(message);
    this.status = status;
    this.body = body;
    this.name = 'ApiError';
  }
}

type Method = 'GET' | 'POST' | 'PATCH';

/** Adapts the shared authenticated API client for requisition services. */
export class ApiClient {
  get<T>(path: string): Promise<T> {
    return this.request<T>('GET', path);
  }

  post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>('POST', path, body);
  }

  patch<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>('PATCH', path, body);
  }

  private async request<T>(method: Method, path: string, body?: unknown): Promise<T> {
    try {
      return await sharedRequest<T>(path, {
        method,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (error) {
      if (error instanceof SharedApiError) {
        throw new ApiError(error.message, error.status, error.body);
      }
      throw error;
    }
  }
}
