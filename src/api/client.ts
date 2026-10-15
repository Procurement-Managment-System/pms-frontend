const configuredBaseUrl =
  (import.meta.env.VITE_API_BASE_URL ?? import.meta.env.VITE_API_URL)?.trim() || '/backend';

let sessionCsrfToken = '';

function csrfToken() {
  if (sessionCsrfToken) return sessionCsrfToken;
  if (typeof document === 'undefined') return '';
  const cookie = document.cookie.split('; ').find((item) => item.startsWith('csrftoken='));
  return cookie ? decodeURIComponent(cookie.slice('csrftoken='.length)) : '';
}

export class ApiError extends Error {
  public readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
    this.name = 'ApiError';
  }
}

// Database credentials belong on the server. The browser only calls authenticated APIs.
export async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  if (!configuredBaseUrl) {
    throw new ApiError('Set VITE_API_URL or VITE_API_BASE_URL to connect the data service.');
  }
  const method = (options.method ?? 'GET').toUpperCase();
  const headers = new Headers({ Accept: 'application/json' });
  if (typeof options.body === 'string') headers.set('Content-Type', 'application/json');
  new Headers(options.headers).forEach((value, key) => headers.set(key, value));
  if (!['GET', 'HEAD', 'OPTIONS', 'TRACE'].includes(method) && !csrfToken()) {
    await request<{ csrfToken: string }>('/api/frontend/session/');
  }
  const csrf = csrfToken();
  if (!['GET', 'HEAD', 'OPTIONS', 'TRACE'].includes(method) && csrf)
    headers.set('X-CSRFToken', csrf);
  const response = await fetch(`${configuredBaseUrl.replace(/\/$/, '')}${path}`, {
    ...options,
    credentials: 'include',
    headers,
  });
  if (!response.ok) {
    let detail = '';
    try {
      const body = (await response.clone().json()) as { detail?: string; [key: string]: unknown };
      detail =
        body.detail ??
        Object.entries(body)
          .map(
            ([field, value]) =>
              `${field}: ${Array.isArray(value) ? value.join(', ') : String(value)}`,
          )
          .join(' ');
    } catch {
      // Use the standard status-specific message when the server response is not JSON.
    }
    if (
      response.status === 401 ||
      (response.status === 403 &&
        (detail.includes('Authentication credentials were not provided') ||
          detail.includes('System administrator access is required')))
    ) {
      window.dispatchEvent(new Event('greenhill:session-expired'));
    }
    const message =
      detail ||
      (response.status === 401
        ? 'Please sign in to view your workspace.'
        : response.status === 403
          ? 'You do not have permission to access this data.'
          : 'The data service could not complete this request. Please try again.');
    throw new ApiError(message, response.status);
  }
  if (response.status === 204) return undefined as T;
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new ApiError('The data service returned an unexpected response.');
  }
  const data: unknown = await response.json();
  if (data && typeof data === 'object' && 'csrfToken' in data && typeof data.csrfToken === 'string')
    sessionCsrfToken = data.csrfToken;
  return data as T;
}

export async function download(path: string, filename: string) {
  const response = await fetch(`${configuredBaseUrl.replace(/\/$/, '')}${path}`, {
    credentials: 'include',
  });
  if (!response.ok) throw new ApiError('Unable to download this document.', response.status);
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
