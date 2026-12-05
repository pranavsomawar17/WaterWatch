import { getOfflineCache, setOfflineCache } from './offlineDb';

const TOKEN_STORAGE_KEY = 'waterwatch_auth_token';
const USER_STORAGE_KEY = 'waterwatch_cached_user';

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setAuthToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export function getCachedUserRaw<T>(): T | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function setCachedUserRaw(user: unknown | null) {
  if (user) {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(USER_STORAGE_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(status: number, message: string, code?: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface FetchOptions extends RequestInit {
  cacheKey?: string;
  skipAuth?: boolean;
}

export async function apiRequest<T>(
  url: string,
  options: FetchOptions = {}
): Promise<T & { _fromOfflineCache?: boolean }> {
  if (import.meta.env.VITE_DEMO_MODE === 'true') {
    const { handleDemoRequest } = await import('./demoApi');
    return handleDemoRequest<T & { _fromOfflineCache?: boolean }>(url, options);
  }

  const { cacheKey, skipAuth, headers, ...rest } = options;
  const token = getAuthToken();

  const mergedHeaders = new Headers(headers);
  if (!skipAuth && token) {
    mergedHeaders.set('Authorization', `Bearer ${token}`);
  }
  if (
    rest.body &&
    !(rest.body instanceof FormData) &&
    !mergedHeaders.has('Content-Type')
  ) {
    mergedHeaders.set('Content-Type', 'application/json');
  }

  try {
    const res = await fetch(url, { ...rest, headers: mergedHeaders });
    const contentType = res.headers.get('content-type') || '';
    const payload = contentType.includes('application/json')
      ? await res.json()
      : null;

    if (!res.ok) {
      throw new ApiError(
        res.status,
        payload?.error || `Request failed (${res.status})`,
        payload?.code,
        payload
      );
    }

    if ((rest.method === undefined || rest.method === 'GET') && cacheKey && payload) {
      await setOfflineCache(cacheKey, payload);
    }

    return payload as T & { _fromOfflineCache?: boolean };
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }

    // Network offline fallback for cached GET requests
    if ((rest.method === undefined || rest.method === 'GET') && cacheKey) {
      const cached = await getOfflineCache<T>(cacheKey);
      if (cached) {
        return { ...cached, _fromOfflineCache: true };
      }
    }

    throw new ApiError(0, 'Network unavailable', 'NETWORK_OFFLINE');
  }
}

export async function downloadAuthenticatedFile(url: string, filename: string) {
  let blob: Blob;
  if (import.meta.env.VITE_DEMO_MODE === 'true') {
    const { getDemoDownloadBlob } = await import('./demoApi');
    blob = getDemoDownloadBlob(url);
  } else {
    const token = getAuthToken();
    const res = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      throw new Error('Download failed');
    }
    blob = await res.blob();
  }
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objUrl);
}
