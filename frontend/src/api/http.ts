import { useAuthStore } from '@/stores/auth';

export interface ApiError extends Error {
  status: number;
}

function makeError(status: number, body: string): ApiError {
  const err = new Error(`HTTP ${status}${body ? ': ' + body : ''}`) as ApiError;
  err.status = status;
  return err;
}

function authHeaders(): Record<string, string> {
  const auth = useAuthStore();
  return auth.token ? { Authorization: `Bearer ${auth.token}` } : {};
}

async function request<T = unknown>(path: string, opts: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    ...authHeaders(),
    ...((opts.headers as Record<string, string>) || {}),
  };
  const res = await fetch('/api' + path, {
    ...opts,
    headers,
    credentials: 'same-origin',
  });
  if (res.status === 401) {
    const auth = useAuthStore();
    auth.ok = false;
    throw makeError(401, 'unauthorized');
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw makeError(res.status, text);
  }
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) return (await res.json()) as T;
  return (await res.text()) as unknown as T;
}

export function apiGet<T = unknown>(path: string): Promise<T> {
  return request<T>(path);
}

export function apiPost<T = unknown>(path: string, body?: unknown): Promise<T> {
  return request<T>(path, {
    method: 'POST',
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

export function apiPatch<T = unknown>(path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}
