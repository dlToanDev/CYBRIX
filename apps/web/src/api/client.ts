export const API_BASE = '/api/v1';
const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly requestId: string,
    public readonly details: unknown[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function readCookie(name: string): string | null {
  const m = document.cookie.split('; ').find((c) => c.startsWith(`${name}=`));
  return m ? decodeURIComponent(m.slice(name.length + 1)) : null;
}

export type ApiInit = Omit<RequestInit, 'body'> & { json?: unknown; idempotencyKey?: string };

/** Gọi API cùng origin: gửi cookie, tự gắn X-CSRF-Token cho method ghi, ném ApiError khi lỗi. */
export async function apiFetch<T>(path: string, init: ApiInit = {}): Promise<T> {
  const { json, idempotencyKey, headers: h, ...rest } = init;
  const method = (rest.method ?? 'GET').toUpperCase();
  const headers = new Headers(h);
  headers.set('Accept', 'application/json');
  if (json !== undefined) headers.set('Content-Type', 'application/json');
  if (WRITE_METHODS.has(method)) {
    const csrf = readCookie('cg_csrf');
    if (csrf) headers.set('X-CSRF-Token', csrf);
  }
  if (idempotencyKey) headers.set('Idempotency-Key', idempotencyKey);

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...rest,
      method,
      headers,
      credentials: 'include',
      body: json === undefined ? undefined : JSON.stringify(json),
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Không kết nối được máy chủ', '');
  }
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const e = body?.error ?? {};
    throw new ApiError(res.status, e.code ?? 'UNKNOWN', e.message ?? `Lỗi ${res.status}`, e.requestId ?? '', e.details ?? []);
  }
  return body as T;
}

/** Idempotency key mới cho mỗi thao tác tiền (giữ nguyên khi người dùng bấm lại cùng thao tác). */
export const newIdempotencyKey = (): string => crypto.randomUUID();
