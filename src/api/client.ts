import { getPreviewUserId } from '../access/previewIdentity.ts';
import { readableErrorDetail } from './errorMessages.ts';

const configuredBaseUrl =
  (import.meta.env?.VITE_API_BASE_URL ?? import.meta.env?.VITE_API_URL)?.trim() || '/backend';

const previewIdentityEnabled = Boolean(import.meta.env?.DEV);

export function resolveApiIdentity(
  previewEnabled: boolean,
  selectedUserId: string,
  withoutAuth = false,
) {
  const previewUserId = previewEnabled ? selectedUserId.trim() : '';
  return {
    previewUserId,
    skipAuth: withoutAuth || Boolean(previewUserId),
  };
}

let sessionCsrfToken = '';

function csrfToken() {
  if (sessionCsrfToken) return sessionCsrfToken;
  if (typeof document === 'undefined') return '';

  const prefix = 'greenhill_pms_csrftoken=';
  const cookie = document.cookie.split('; ').find((item) => item.startsWith(prefix));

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

function humanizeApiError(
  status: number,
  detail: string,
  authenticatedError: boolean,
  withoutAuth: boolean,
) {
  if (authenticatedError) {
    return withoutAuth
      ? 'Please sign in to view this information.'
      : 'Please sign in to view your workspace.';
  }

  if (
    status === 403 &&
    (!detail ||
      /permission denied|not permitted|not authorized|do not have permission/i.test(detail))
  ) {
    return "You don't have access to this information. Contact your administrator if you think you should.";
  }

  if (status === 404 && (!detail || /not found|does not exist/i.test(detail))) {
    return detail || "We couldn't find that record. Refresh the page and try again.";
  }

  if (status >= 500) {
    return 'Something went wrong on our end. Please try again in a moment.';
  }

  return detail || "We couldn't complete that request. Please try again.";
}

// Keep older authentication callers working while Django uses /api/auth/ URLs.
function normalizeApiPath(path: string) {
  return path.startsWith('/auth/') ? `/api${path}` : path;
}

// Database credentials stay on the server. Calls can opt out of browser sessions for public workspaces.
export async function request<T>(
  path: string,
  options: RequestInit = {},
  withoutAuth = false,
  responseType: 'json' | 'blob' = 'json',
): Promise<T> {
  if (!configuredBaseUrl) {
    throw new ApiError(
      "GreenHill PMS isn't connected to the data service yet. Please contact your administrator.",
    );
  }

  const apiPath = normalizeApiPath(path);
  const method = (options.method ?? 'GET').toUpperCase();

  // Authentication endpoints must always use the real Django browser session.
  // Local role preview must never replace or bypass authentication.
  const isAuthRequest = apiPath.startsWith('/api/auth/');
  const isLoginRequest =
    method === 'POST' && apiPath.split('?')[0]?.replace(/\/$/, '') === '/api/auth/login';
  const isSessionRequest =
    apiPath.split('?')[0]?.replace(/\/$/, '') === '/api/auth/session';

  const identity = isAuthRequest
    ? { previewUserId: '', skipAuth: false }
    : resolveApiIdentity(previewIdentityEnabled, getPreviewUserId(), withoutAuth);

  const { previewUserId, skipAuth } = identity;

  const headers = new Headers({ Accept: 'application/json' });

  if (typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }

  new Headers(options.headers).forEach((value, key) => headers.set(key, value));

  if (previewUserId) {
    headers.set('X-PMS-Preview-User', previewUserId);
  }

  if (
    !skipAuth &&
    !isSessionRequest &&
    !['GET', 'HEAD', 'OPTIONS', 'TRACE'].includes(method) &&
    !csrfToken()
  ) {
    await request<{ csrfToken: string }>('/api/auth/session/');
  }

  const csrf = skipAuth ? '' : csrfToken();

  if (!['GET', 'HEAD', 'OPTIONS', 'TRACE'].includes(method) && csrf) {
    headers.set('X-CSRFToken', csrf);
  }

  let response: Response;

  try {
    response = await fetch(
      `${configuredBaseUrl.replace(/\/$/, '')}${apiPath}`,
      {
        ...options,
        credentials: skipAuth ? 'omit' : 'include',
        headers,
      },
    );
  } catch (reason) {
    if (reason instanceof DOMException && reason.name === 'AbortError') {
      throw reason;
    }

    throw new ApiError(
      "Couldn't connect. Check your connection and try again.",
    );
  }

  if (!response.ok) {
    let detail = '';
    let errorBody: unknown;

    try {
      errorBody = await response.clone().json();

      const body =
        errorBody && typeof errorBody === 'object'
          ? (errorBody as { detail?: string; [key: string]: unknown })
          : undefined;

      detail = readableErrorDetail(body?.detail ?? body);
    } catch {
      // Use the standard status-specific message when the server response is not JSON.
    }

    const authenticationError =
      response.status === 401 ||
      (response.status === 403 &&
        /authentication (failed|credentials were not provided)/i.test(detail));

    if (
      authenticationError &&
      !isLoginRequest &&
      !withoutAuth &&
      typeof window !== 'undefined'
    ) {
      window.dispatchEvent(new Event('greenhill:session-expired'));
    }

    const message = isLoginRequest
      ? detail || 'Invalid username/email or password.'
      : humanizeApiError(response.status, detail, authenticationError, withoutAuth);

    throw new ApiError(message, response.status, errorBody);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  if (responseType === 'blob') {
    return (await response.blob()) as T;
  }

  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new ApiError('We received an unexpected response. Please try again.');
  }

  const data: unknown = await response.json();

  if (
    data &&
    typeof data === 'object' &&
    'csrfToken' in data &&
    typeof data.csrfToken === 'string'
  ) {
    sessionCsrfToken = data.csrfToken;
  }

  return data as T;
}

/** Request a backend endpoint without cookies, sessions, or CSRF bootstrap. */
export function requestWithoutAuth<T>(path: string, options: RequestInit = {}) {
  return request<T>(path, options, true);
}

export async function download(path: string, filename: string, withoutAuth = false) {
  const url = URL.createObjectURL(await fetchFile(path, withoutAuth));
  const link = document.createElement('a');

  link.href = url;
  link.download = filename;
  link.click();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Fetches a private file from the API (with the session) as a Blob, e.g. for a preview. */
export async function fetchFile(path: string, withoutAuth = false, signal?: AbortSignal): Promise<Blob> {
  const { previewUserId, skipAuth } = resolveApiIdentity(
    previewIdentityEnabled,
    getPreviewUserId(),
    withoutAuth,
  );

  let response: Response;

  try {
    response = await fetch(
      `${configuredBaseUrl.replace(/\/$/, '')}${path}`,
      {
        credentials: skipAuth ? 'omit' : 'include',
        signal,
        headers: previewUserId
          ? { 'X-PMS-Preview-User': previewUserId }
          : undefined,
      },
    );
  } catch (reason) {
    if (reason instanceof DOMException && reason.name === 'AbortError') {
      throw reason;
    }

    throw new ApiError(
      "We couldn't connect to download this file. Check your connection and try again.",
    );
  }

  if (!response.ok) {
    const message = humanizeApiError(
      response.status,
      '',
      response.status === 401,
      withoutAuth,
    );

    throw new ApiError(message, response.status);
  }

  return response.blob();
}
