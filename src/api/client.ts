const configuredBaseUrl =
  (import.meta.env?.VITE_API_BASE_URL ?? import.meta.env?.VITE_API_URL)?.trim() || '/backend';

let sessionCsrfToken = '';

function csrfToken() {
  if (sessionCsrfToken) return sessionCsrfToken;
  if (typeof document === 'undefined') return '';

  const prefix = 'greenhill_pms_csrftoken=';
  const cookie = document.cookie
    .split('; ')
    .find((item) => item.startsWith(prefix));

  return cookie ? decodeURIComponent(cookie.slice(prefix.length)) : '';
}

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

// Database credentials stay on the server. Calls can opt out of browser sessions for public workspaces.
export async function request<T>(path: string, options: RequestInit = {}, withoutAuth = false): Promise<T> {
  if (!configuredBaseUrl) {
    throw new ApiError('Set VITE_API_URL or VITE_API_BASE_URL to connect the data service.');
  }
  const method = (options.method ?? 'GET').toUpperCase();
  const headers = new Headers({ Accept: 'application/json' });
  if (typeof options.body === 'string') headers.set('Content-Type', 'application/json');
  new Headers(options.headers).forEach((value, key) => headers.set(key, value));
  if (!withoutAuth && !['GET', 'HEAD', 'OPTIONS', 'TRACE'].includes(method) && !csrfToken()) {
    await request<{ csrfToken: string }>('/auth/session/');
  }
  const csrf = withoutAuth ? '' : csrfToken();
  if (!['GET', 'HEAD', 'OPTIONS', 'TRACE'].includes(method) && csrf)
    headers.set('X-CSRFToken', csrf);
  const response = await fetch(`${configuredBaseUrl.replace(/\/$/, '')}${path}`, {
    ...options,
    credentials: withoutAuth ? 'omit' : 'include',
    headers,
  });
  if (!response.ok) {
    let detail = '';
    let errorBody: unknown;
    try {
      errorBody = await response.clone().json();
      const body =
        errorBody && typeof errorBody === 'object'
          ? (errorBody as { detail?: string; [key: string]: unknown })
          : undefined;
      detail =
        body?.detail ??
        (body
          ? Object.entries(body)
              .map(
                ([field, value]) =>
                  `${field}: ${Array.isArray(value) ? value.join(', ') : String(value)}`,
              )
              .join(' ')
          : '');
    } catch {
      // Use the standard status-specific message when the server response is not JSON.
    }
        if (
      response.status === 401 ||
      (response.status === 403 &&
        detail.includes('Authentication failed '))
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
    throw new ApiError(message, response.status, errorBody);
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

/** Request a backend endpoint without cookies, sessions, or CSRF bootstrap. */
export function requestWithoutAuth<T>(path: string, options: RequestInit = {}) {
  return request<T>(path, options, true);
}

export async function download(path: string, filename: string, withoutAuth = false) {
  const response = await fetch(`${configuredBaseUrl.replace(/\/$/, '')}${path}`, {
    credentials: withoutAuth ? 'omit' : 'include',
  });
  if (!response.ok) throw new ApiError('Unable to download this document.', response.status);
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
