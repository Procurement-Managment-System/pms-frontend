const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();

export class ApiError extends Error {
  public readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
    this.name = "ApiError";
  }
}

// Database credentials belong on the server. The browser only calls authenticated APIs.
export async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  if (!configuredBaseUrl) {
    throw new ApiError('The data service is not connected yet.');
  }
  const response = await fetch(`${configuredBaseUrl.replace(/\/$/, '')}${path}`, {
    ...options,
    credentials: 'include',
    headers: { Accept: 'application/json', ...options.headers },
  });
  if (!response.ok) {
    const message =
      response.status === 401
        ? 'Please sign in to view your workspace.'
        : response.status === 403
          ? 'You do not have permission to access this data.'
          : 'The data service could not complete this request. Please try again.';
    throw new ApiError(message, response.status);
  }
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new ApiError('The data service returned an unexpected response.');
  }
  return response.json() as Promise<T>;
}
