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

  constructor(baseUrl = '/backend') {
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
    const csrfToken = method === 'GET' ? '' : await this.getCsrfToken();
    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrfToken && { 'X-CSRFToken': csrfToken }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    const data: unknown = await response.json().catch(() => null);
    if (!response.ok) throw new ApiError(response.status, data);
    return data as T;
  }

  private readCsrfCookie(): string {
    const cookie = document.cookie
      .split('; ')
      .find((entry) => entry.startsWith('greenhill_pms_csrftoken='));
    return cookie ? decodeURIComponent(cookie.slice('greenhill_pms_csrftoken='.length)) : '';
  }

  private async getCsrfToken(): Promise<string> {
    const existing = this.readCsrfCookie();
    if (existing) return existing;

    const response = await fetch(`${this.baseUrl}/auth/session/`, { credentials: 'include' });
    const data = (await response.json().catch(() => null)) as { csrfToken?: string } | null;
    if (!response.ok || !data?.csrfToken) {
      throw new ApiError(response.status || 403, data);
    }
    return data.csrfToken;
  }
}

export const apiClient = new ApiClient();
