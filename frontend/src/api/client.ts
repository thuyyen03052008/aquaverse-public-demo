import type { ApiErrorInfo } from '../types/domain';

const DEFAULT_API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '';

let runtimeApiBaseUrl = DEFAULT_API_BASE;
// CSRF token is kept strictly in memory — never written to localStorage.
let inMemoryCsrfToken: string | null = null;

export function getApiBaseUrl(): string {
  return runtimeApiBaseUrl;
}

export function setApiBaseUrl(url: string): void {
  runtimeApiBaseUrl = url.trim().replace(/\/+$/, '');
}

export function getCsrfToken(): string | null {
  return inMemoryCsrfToken;
}

export function setCsrfToken(token: string | null): void {
  inMemoryCsrfToken = token;
}

export class ApiClientError extends Error {
  public readonly info: ApiErrorInfo;

  constructor(info: ApiErrorInfo) {
    super(info.message);
    this.name = 'ApiClientError';
    this.info = info;
  }
}

export function mapStatusToErrorKey(status: number): string {
  if (status === 401) return 'error.401';
  if (status === 403) return 'error.403';
  if (status === 404) return 'error.404';
  if (status === 409) return 'error.409';
  if (status === 422) return 'error.422';
  if (status === 429) return 'error.429';
  if (status >= 500) return 'error.5xx';
  return 'error.network';
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  formData?: FormData;
  expectBlob?: boolean;
  signal?: AbortSignal;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { method = 'GET', body, formData, expectBlob = false, signal } = options;
  const headers: Record<string, string> = {};

  const isMutating = method !== 'GET';
  if (isMutating && inMemoryCsrfToken) {
    headers['X-AQUAVERSE-CSRF'] = inMemoryCsrfToken;
  }

  let fetchBody: BodyInit | undefined;
  if (formData) {
    fetchBody = formData;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    fetchBody = JSON.stringify(body);
  }

  const url = `${runtimeApiBaseUrl}${path}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      credentials: 'include',
      headers,
      body: fetchBody,
      signal,
    });
  } catch (err) {
    throw new ApiClientError({
      status: 0,
      code: 'error.network',
      message: err instanceof Error ? err.message : 'Network error',
    });
  }

  // Update in-memory CSRF token if backend refreshes it via header
  const refreshedCsrf = response.headers.get('X-AQUAVERSE-CSRF');
  if (refreshedCsrf) {
    inMemoryCsrfToken = refreshedCsrf;
  }

  if (!response.ok) {
    let details: string | undefined;
    try {
      const errJson = await response.json();
      if (typeof errJson?.detail === 'string') {
        details = errJson.detail;
      } else if (Array.isArray(errJson?.detail)) {
        details = errJson.detail.map((d: { msg?: string }) => d.msg).filter(Boolean).join('; ');
      }
    } catch {
      // Non-JSON error body
    }

    if (response.status === 401 && path !== '/api/auth/me' &&
        path !== '/api/auth/login') {
      inMemoryCsrfToken = null;
      window.dispatchEvent(new Event('aquaverse:session-expired'));
    }
    throw new ApiClientError({
      status: response.status,
      code: mapStatusToErrorKey(response.status),
      message: details || `HTTP ${response.status}`,
      details,
    });
  }

  if (response.status === 204) {
    return undefined as T;
  }

  if (expectBlob) {
    return (await response.blob()) as T;
  }

  const data = (await response.json()) as T;

  // Capture csrf_token from auth JSON payloads into memory
  if (
    data &&
    typeof data === 'object' &&
    'csrf_token' in data &&
    typeof (data as { csrf_token?: unknown }).csrf_token === 'string'
  ) {
    inMemoryCsrfToken = (data as { csrf_token: string }).csrf_token;
  }

  return data;
}
