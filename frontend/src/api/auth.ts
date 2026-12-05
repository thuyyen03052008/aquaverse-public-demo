import type {
  AppMode,
  AuthSessionResponse,
  AuthUser,
  CultureSystemRead,
  LoginData,
  SpeciesCatalogEntry,
  SpeciesCatalogSource,
} from '../types/api';
import { demoAdapter } from '../demo/demoAdapter';
import { apiRequest, setCsrfToken } from './client';

export async function checkBackendHealth(): Promise<{ status: string }> {
  return apiRequest<{ status: string }>('/api/health');
}

export async function getAuthMe(mode: AppMode): Promise<AuthSessionResponse> {
  if (mode === 'preview') {
    return {
      user: demoAdapter.getUser(),
      authenticated: true,
      csrf_token: null,
    };
  }
  return apiRequest<AuthSessionResponse>('/api/auth/me');
}

export async function loginUser(
  mode: AppMode,
  payload: LoginData
): Promise<AuthSessionResponse> {
  if (mode === 'preview') {
    return {
      user: demoAdapter.getUser(),
      authenticated: true,
      csrf_token: null,
    };
  }
  return apiRequest<AuthSessionResponse>('/api/auth/login', {
    method: 'POST',
    body: payload,
  });
}

export async function startBackendDemoSession(
  mode: AppMode
): Promise<AuthSessionResponse> {
  if (mode === 'preview') {
    return {
      user: demoAdapter.getUser(),
      authenticated: true,
      csrf_token: null,
    };
  }
  return apiRequest<AuthSessionResponse>('/api/auth/demo-session', {
    method: 'POST',
  });
}

export async function logoutUser(mode: AppMode): Promise<void> {
  if (mode === 'preview') {
    return;
  }
  await apiRequest('/api/auth/logout', { method: 'POST' });
  setCsrfToken(null);
}

export async function listSpeciesCatalog(
  mode: AppMode
): Promise<SpeciesCatalogEntry[]> {
  if (mode === 'preview') {
    return demoAdapter.listSpeciesCatalog();
  }
  return apiRequest<SpeciesCatalogEntry[]>('/api/species/catalog');
}

export async function listSpeciesCatalogSources(
  mode: AppMode
): Promise<Record<string, SpeciesCatalogSource>> {
  if (mode === 'preview') {
    return demoAdapter.listCatalogSources();
  }
  return apiRequest<Record<string, SpeciesCatalogSource>>(
    '/api/species/catalog/sources'
  );
}

export async function listCultureSystems(
  mode: AppMode
): Promise<CultureSystemRead[]> {
  if (mode === 'preview') {
    return demoAdapter.listCultureSystems();
  }
  return apiRequest<CultureSystemRead[]>('/api/culture-systems');
}

export function extractUserFromAuth(res: AuthSessionResponse | AuthUser | null): AuthUser | null {
  if (!res) return null;
  if ('user' in res) return res.user;
  if ('email' in res) return res;
  return null;
}
