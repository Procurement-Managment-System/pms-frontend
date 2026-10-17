export class ApiError extends Error {
  public readonly status: number;
  public readonly body: unknown;

  constructor(status: number, body: unknown) {
    super(`Request failed with status ${status}`);
    this.status = status;
    this.body = body;
  }
}

type Method = 'GET' | 'POST' | 'PATCH';

/** Thin fetch wrapper: session cookies, CSRF token, JSON in and out. */
export class ApiClient {
  private readonly baseUrl: string;

  constructor(baseUrl = '') {
    this.baseUrl = baseUrl;
  }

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
    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(method !== 'GET' && { 'X-CSRFToken': this.csrfToken() }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    const data: unknown = await response.json().catch(() => null);
    if (!response.ok) throw new ApiError(response.status, data);
    return data as T;
  }

  private csrfToken(): string {
    const cookie = document.cookie.split('; ').find((entry) => entry.startsWith('csrftoken='));
    return cookie?.split('=')[1] ?? '';
  }
}

export const apiClient = new ApiClient();
