import {
  ApiError as SharedApiError,
  request as sharedRequest,
} from '../../../api/client.ts';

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
  private readonly baseUrl?: string;

  constructor(baseUrl?: string) {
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
    if (this.baseUrl === undefined) {
      try {
        return await sharedRequest<T>(path, {
          method,
          body: body === undefined ? undefined : JSON.stringify(body),
        });
      } catch (error) {
        if (error instanceof SharedApiError && error.status !== undefined) {
          throw new ApiError(error.status, error.body);
        }
        throw error;
      }
    }

    const csrfToken = method === 'GET' ? '' : this.csrfToken();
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

private csrfToken(): string {
  const cookieName = 'greenhill_pms_csrftoken';

  const cookie = document.cookie
    .split('; ')
    .find((entry) => entry.startsWith(`${cookieName}=`));

  return cookie
    ? decodeURIComponent(cookie.slice(cookieName.length + 1))
    : '';
}
}
