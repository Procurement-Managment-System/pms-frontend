import { getPreviewUserId } from '../access/previewIdentity.ts';
import { readFieldErrors, readableErrorDetail } from './errorMessages.ts';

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

export const SESSION_EXPIRED_EVENT = 'greenhill:session-expired';
export const SESSION_EXPIRED_MESSAGE = 'Your session ended. Sign in again.';

let sessionCsrfToken = '';

/** The workspace the person is working in, sent so the backend applies that workspace's rules. */
let activeWorkspace = '';

export function setActiveWorkspace(workspaceId: string) {
  activeWorkspace = workspaceId;
}

function withWorkspace(headers: Headers) {
  if (activeWorkspace) headers.set('X-PMS-Workspace', activeWorkspace);
  else headers.delete('X-PMS-Workspace');
  return headers;
}

export function clearSessionCsrfToken() {
  sessionCsrfToken = '';
}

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
  public readonly fieldErrors: Record<string, string[]>;

  constructor(message: string, status?: number, body?: unknown) {
    super(message);
    this.status = status;
    this.body = body;
    this.fieldErrors = readFieldErrors(body);
    this.name = 'ApiError';
  }
}

async function responseError(response: Response) {
  const body: unknown = await response.clone().json().catch(() => undefined);
  const rawDetail = body && typeof body === 'object' && 'detail' in body ? body.detail : body;
  const csrfFailure = response.status === 403 && (
    typeof rawDetail === 'string'
      ? /^csrf (?:failed|verification failed)/i.test(rawDetail.trim())
      : /csrf verification failed/i.test(await response.text())
  );
  const detail = readableErrorDetail(rawDetail);
  const authenticationError = response.status === 401 ||
    (response.status === 403 && /authentication (failed|credentials were not provided)/i.test(detail));
  return { body, detail, csrfFailure, authenticationError };
}

function expireSession() {
  clearSessionCsrfToken();
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
}

function humanizeApiError(status: number, detail: string, authenticatedError: boolean) {
  if (detail) return detail;
  if (authenticatedError) return SESSION_EXPIRED_MESSAGE;
  if (status === 403) return 'You do not have permission to do this.';
  if (status === 404) return 'We could not find this.';
  if (status === 409) return 'This was already done or has changed. Refresh the page and try again.';
  if (status === 429) return 'Too many attempts. Wait a moment and try again.';
  if (status >= 500) return 'Something went wrong on our side. Try again in a moment.';
  return "We couldn't complete that request. Please try again.";
}

// Keep older authentication callers working while Django uses /api/auth/ URLs.
function normalizeApiPath(path: string) {
  return path.startsWith('/auth/') ? `/api${path}` : path;
}

export function apiUrl(path: string) {
  return `${configuredBaseUrl.replace(/\/$/, '')}${normalizeApiPath(path)}`;
}

// Database credentials stay on the server. Calls can opt out of browser sessions for public workspaces.
export function request<T>(
  path: string,
  options: RequestInit = {},
  withoutAuth = false,
  responseType: 'json' | 'blob' = 'json',
): Promise<T> {
  return sendRequest(path, options, withoutAuth, responseType, true);
}

async function sendRequest<T>(
  path: string,
  options: RequestInit,
  withoutAuth: boolean,
  responseType: 'json' | 'blob',
  canRetryCsrf: boolean,
): Promise<T> {
  if (!configuredBaseUrl) {
    throw new ApiError(
      "GreenHill PMS isn't connected to the data service yet. Please contact your administrator.",
    );
  }

  const apiPath = normalizeApiPath(path);
  const method = (options.method ?? 'GET').toUpperCase();
  const unsafe = !['GET', 'HEAD', 'OPTIONS', 'TRACE'].includes(method);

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

  headers.delete('X-PMS-Preview-User');
  if (previewUserId) {
    headers.set('X-PMS-Preview-User', previewUserId);
  }

  if (
    !skipAuth &&
    !isSessionRequest &&
    unsafe &&
    !csrfToken()
  ) {
    await request<{ csrfToken: string }>('/api/auth/session/');
  }

  if (!skipAuth) withWorkspace(headers);

  const csrf = skipAuth ? '' : csrfToken();

  if (unsafe && csrf) {
    headers.set('X-CSRFToken', csrf);
  }

  let response: Response;

  try {
    response = await fetch(
      apiUrl(apiPath),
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
    const { body: errorBody, detail, csrfFailure, authenticationError } = await responseError(response);
    if (canRetryCsrf && unsafe && !skipAuth && !isSessionRequest && csrfFailure &&
        !(typeof ReadableStream !== 'undefined' && options.body instanceof ReadableStream)) {
      const session = await request<{ csrfToken?: string }>('/api/auth/session/', {
        cache: 'no-store',
        signal: options.signal,
      });
      if (session.csrfToken) {
        return sendRequest(path, options, withoutAuth, responseType, false);
      }
    }

    if (authenticationError && !isLoginRequest && !skipAuth) expireSession();

    const message = isLoginRequest
      ? detail || (response.status === 401 ? 'Invalid username/email or password.' : humanizeApiError(response.status, '', false))
      : humanizeApiError(response.status, detail, authenticationError);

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
        headers: skipAuth
          ? previewUserId
            ? { 'X-PMS-Preview-User': previewUserId }
            : undefined
          : withWorkspace(new Headers()),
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
    const { body, detail, authenticationError } = await responseError(response);
    if (authenticationError && !skipAuth) expireSession();
    throw new ApiError(humanizeApiError(response.status, detail, authenticationError), response.status, body);
  }

  return response.blob();
}
