import type { ApiError, LoginResponse, StaffDto } from '@cafe/contracts';

export class ApiFailure extends Error {
  constructor(
    public status: number,
    public error: ApiError,
  ) {
    super(`${error.message} (${error.code})`);
  }
}
const persistentStorage = () =>
  typeof localStorage === 'undefined' ? undefined : localStorage;
const staffStorage = () =>
  sessionStorage.getItem('cafe:staff-token')
    ? sessionStorage
    : persistentStorage()?.getItem('cafe:staff-token')
      ? persistentStorage()
      : undefined;
export const getToken = () =>
  staffStorage()?.getItem('cafe:staff-token') || '';
export const hasExpiredSession = () =>
  sessionStorage.getItem('cafe:staff-expired') === 'true';
export function getStaff(): StaffDto | null {
  try {
    return JSON.parse(staffStorage()?.getItem('cafe:staff') || 'null') as StaffDto | null;
  } catch {
    return null;
  }
}
export function saveLogin(value: LoginResponse, keepSignedIn = false) {
  for (const storage of [sessionStorage, persistentStorage()]) {
    storage?.removeItem('cafe:staff-token');
    storage?.removeItem('cafe:staff');
  }
  const storage = keepSignedIn
    ? (persistentStorage() ?? sessionStorage)
    : sessionStorage;
  storage.setItem('cafe:staff-token', value.accessToken);
  storage.setItem('cafe:staff', JSON.stringify(value.user));
  sessionStorage.removeItem('cafe:staff-expired');
  window.dispatchEvent(new Event('cafe:auth'));
}
export function syncStaff(user: StaffDto, expectedToken: string) {
  if (!expectedToken || getToken() !== expectedToken) return false;
  staffStorage()?.setItem('cafe:staff', JSON.stringify(user));
  return true;
}
export function clearLogin(expectedToken = getToken(), expired = false) {
  if (getToken() !== expectedToken) return;
  clearCredentialIntents();
  for (const storage of [sessionStorage, persistentStorage()]) {
    storage?.removeItem('cafe:staff-token');
    storage?.removeItem('cafe:staff');
  }
  if (expired) sessionStorage.setItem('cafe:staff-expired', 'true');
  else sessionStorage.removeItem('cafe:staff-expired');
  window.dispatchEvent(new Event('cafe:auth'));
}

export function expireLogin(token: string) {
  if (token) clearLogin(token, true);
}

// Remove entries written by older clients that used credential request bodies as storage keys.
function clearCredentialIntents() {
  for (let index = sessionStorage.length - 1; index >= 0; index--) {
    const key = sessionStorage.key(index);
    if (
      key?.startsWith('cafe:intent:/api/auth/') ||
      key?.startsWith('cafe:intent:/api/admin/accounts')
    )
      sessionStorage.removeItem(key);
  }
}

function createRequestKey() {
  return (
    crypto.randomUUID?.() ??
    Array.from(crypto.getRandomValues(new Uint8Array(16)), (value) =>
      value.toString(16).padStart(2, '0'),
    ).join('')
  );
}
type ApiOptions = RequestInit & {
  customer?: boolean;
  sessionToken?: string;
  pendingToken?: string;
};

function intentStorageKey(
  path: string,
  body: RequestInit['body'],
  owner: string,
) {
  return `cafe:intent:${path}:${owner}:${body || ''}`;
}

export function clearStaffIntent(path: string, body: string) {
  sessionStorage.removeItem(
    intentStorageKey(path, body, getStaff()?.id || 'staff'),
  );
}

export async function apiRequest<T>(
  path: string,
  options: ApiOptions = {},
): Promise<T> {
  const origin = 'http://cafe.local';
  const url = new URL(path, origin);
  if (!path.startsWith('/api/') || url.origin !== origin || !url.pathname.startsWith('/api/'))
    throw new Error('Đường dẫn API không hợp lệ.');
  const { customer, sessionToken, pendingToken, ...init } = options;
  clearCredentialIntents();
  const headers = new Headers(init.headers);
  headers.set('Content-Type', 'application/json');
  const token = !customer && url.pathname !== '/api/auth/login' ? getToken() : '';
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (sessionToken) headers.set('x-session-token', sessionToken);
  if (pendingToken) headers.set('x-pending-token', pendingToken);
  const keepIntent =
    init.method?.toUpperCase() === 'POST' &&
    /^\/api\/(?:invoices(?:\/[^/]+\/(?:confirm|cancel))?|orders(?:\/[^/]+\/(?:items|approve|invoices))?)$/.test(path) &&
    !headers.has('Idempotency-Key');
  // Retain the same key after transport/5xx errors, including reloads; clear after a definitive response.
  const intent = intentStorageKey(
    path,
    init.body,
    customer ? sessionToken || pendingToken || 'guest' : getStaff()?.id || 'staff',
  );
  if (keepIntent) {
    const key = sessionStorage.getItem(intent) || createRequestKey();
    sessionStorage.setItem(intent, key);
    headers.set('Idempotency-Key', key);
  }
  const response = await fetch(path, { ...init, headers });
  if (!response.ok) {
    const error = (await response.json().catch(() => ({
      code: 'HTTP_ERROR',
      message: 'Không thể xử lý yêu cầu.',
    }))) as ApiError;
    if (
      keepIntent &&
      response.status < 500 &&
      !(response.status === 401 && token) &&
      !(response.status === 409 && error.code === 'IDEMPOTENCY_CONFLICT')
    )
      sessionStorage.removeItem(intent);
    if (response.status === 401) expireLogin(token);
    throw new ApiFailure(response.status, error);
  }
  const result =
    response.status === 204 ? (undefined as T) : ((await response.json()) as T);
  if (keepIntent) sessionStorage.removeItem(intent);
  return result;
}
export const money = (value: number) =>
  new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(value);
export const timeAgo = (value: string, now = Date.now()) => {
  const mins = Math.max(0, Math.floor((now - Date.parse(value)) / 60000));
  if (mins < 1) return 'Vừa xong';
  if (mins < 60) return `${mins} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    return `${days} ngày trước`;
  }
  const rem = mins % 60;
  return rem ? `${hours}g ${rem}p trước` : `${hours} giờ trước`;
};
export const errorMessage = (error: unknown) =>
  error instanceof ApiFailure
    ? error.error.message
    : error instanceof Error
      ? error.message
      : 'Không thể kết nối. Vui lòng thử lại.';
