const API_BASE = import.meta.env.VITE_API_URL || '/api';

function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[2]) : null;
}

let refreshPromise: Promise<boolean> | null = null;

async function tryRefreshToken(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
      .then((r) => r.ok)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export class ApiError extends Error {
  status: number;
  details?: Array<{ path: string; message: string }>;
  fieldErrors?: Record<string, string>;
  constructor(
    message: string,
    status: number,
    details?: Array<{ path: string; message: string }>,
    fieldErrors?: Record<string, string>
  ) {
    super(message);
    this.status = status;
    this.details = details;
    this.fieldErrors = fieldErrors;
  }
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit & { skipAuthRefresh?: boolean } = {}
): Promise<T> {
  const { skipAuthRefresh, headers, body, ...rest } = options;
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  const csrfToken = getCookie('ft_csrf');
  const finalHeaders: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
    ...(headers as Record<string, string> | undefined),
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...rest,
    body,
    credentials: 'include',
    headers: finalHeaders,
  });

  if (response.status === 401 && !skipAuthRefresh && !path.startsWith('/auth/login')) {
    const refreshed = await tryRefreshToken();
    if (refreshed) {
      return apiFetch<T>(path, { ...options, skipAuthRefresh: true });
    }
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const msg =
      typeof data === 'object' && data && 'error' in data
        ? String((data as any).error)
        : `Request failed (${response.status})`;
    const details =
      typeof data === 'object' && data && Array.isArray((data as any).details)
        ? (data as any).details
        : undefined;
    const fieldErrors =
      typeof data === 'object' && data && typeof (data as any).fieldErrors === 'object'
        ? (data as any).fieldErrors
        : undefined;
    throw new ApiError(msg, response.status, details, fieldErrors);
  }

  return data as T;
}
