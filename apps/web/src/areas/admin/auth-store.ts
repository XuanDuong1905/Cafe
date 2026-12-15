import type {
  ApiError,
  AuthMeResponse,
  LoginRequest,
  LoginResponse,
  StaffAccountDto,
  StaffRole,
} from '@cafe/contracts';

const TOKEN_STORAGE_KEY = 'g18:staff:access-token';

export type ProtectedAreaPath = '/pos' | '/kds' | '/admin';
export type AreaPath = '/menu' | ProtectedAreaPath;

export const ROLE_LABELS: Record<StaffRole, string> = {
  MANAGER: 'Quản lý',
  SERVER: 'Phục vụ',
  BARISTA: 'Pha chế',
};

export const ROLE_HOME_PATH: Record<StaffRole, ProtectedAreaPath> = {
  MANAGER: '/admin',
  SERVER: '/pos',
  BARISTA: '/kds',
};

export const PATH_REQUIRED_ROLE: Record<ProtectedAreaPath, StaffRole> = {
  '/pos': 'SERVER',
  '/kds': 'BARISTA',
  '/admin': 'MANAGER',
};

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, unknown>;

  constructor(status: number, code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type SessionInvalidListener = (reason: string) => void;
const sessionInvalidListeners = new Set<SessionInvalidListener>();

export function onSessionInvalidated(listener: SessionInvalidListener): () => void {
  sessionInvalidListeners.add(listener);
  return () => {
    sessionInvalidListeners.delete(listener);
  };
}

function notifySessionInvalidated(reason: string): void {
  clearStoredToken();
  for (const listener of sessionInvalidListeners) {
    listener(reason);
  }
}

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string): void {
  try {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export function clearStoredToken(): void {
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function staffApiFetch<T>(
  url: string,
  init: RequestInit = {},
  options?: { skipSessionInvalidation?: boolean },
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(url, { ...init, headers });
  } catch {
    throw new ApiClientError(
      0,
      'NETWORK_ERROR',
      'Không thể kết nối tới máy chủ API. Hãy kiểm tra backend đang chạy.',
    );
  }

  let payload: unknown = null;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    payload = await response.json().catch(() => null);
  }

  if (!response.ok) {
    const apiErr = (payload ?? {}) as Partial<ApiError>;
    const code = typeof apiErr.code === 'string' ? apiErr.code : `HTTP_${response.status}`;
    const message =
      typeof apiErr.message === 'string' && apiErr.message
        ? apiErr.message
        : 'Yêu cầu không thể thực hiện lúc này.';

    const isSessionDead =
      response.status === 401 ||
      (response.status === 403 && code === 'ACCOUNT_DISABLED');

    if (isSessionDead && token && !options?.skipSessionInvalidation) {
      notifySessionInvalidated(message);
    }

    throw new ApiClientError(response.status, code, message, apiErr.details);
  }

  return payload as T;
}

export async function loginStaff(body: LoginRequest): Promise<LoginResponse> {
  const result = await staffApiFetch<LoginResponse>(
    '/api/auth/login',
    {
      method: 'POST',
      body: JSON.stringify(body),
    },
    { skipSessionInvalidation: true },
  );
  setStoredToken(result.accessToken);
  return result;
}

export async function fetchAuthMe(): Promise<AuthMeResponse> {
  return staffApiFetch<AuthMeResponse>('/api/auth/me', { method: 'GET' });
}

export async function logoutStaff(): Promise<{ message: string }> {
  if (!getStoredToken()) {
    return { message: 'Bạn đã đăng xuất khỏi hệ thống.' };
  }

  try {
    await staffApiFetch('/api/auth/logout', { method: 'POST' }, { skipSessionInvalidation: true });
    clearStoredToken();
    return { message: 'Bạn đã đăng xuất khỏi hệ thống.' };
  } catch (error: unknown) {
    // UC-A02 (4a): session already expired/revoked on server -> clear client state and inform user
    if (error instanceof ApiClientError && (error.status === 401 || error.code === 'ACCOUNT_DISABLED')) {
      clearStoredToken();
      return { message: 'Phiên đăng nhập đã hết hạn hoặc bị thu hồi. Đã xóa phiên khỏi thiết bị.' };
    }
    // UC-A02 exception: server unreachable -> do NOT falsely confirm server logout
    throw error;
  }
}

export function canAccessPath(user: StaffAccountDto | null, path: AreaPath): boolean {
  if (path === '/menu') {
    return true;
  }
  if (!user) {
    return false;
  }
  return user.role === PATH_REQUIRED_ROLE[path];
}
