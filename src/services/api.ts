// Calls to the HASSADA backend (hassada-backend). Address: EXPO_PUBLIC_API_URL, e.g. http://192.168.1.20:3000/api
import { API_BASE_URL } from '../config';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

let token: string | null = null;
export const setApiToken = (t: string | null) => {
  token = t;
};
export const hasApiToken = () => !!token;

/** JSON request with a 10 s timeout (weak connections). Throws ApiError; status 0 = offline / unreachable. */
export async function api<T = unknown>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  if (!API_BASE_URL) throw new ApiError(0, 'no_server', 'No server configured');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL.replace(/\/$/, '')}${path}`, {
      method: opts.method ?? 'GET',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(0, 'offline', 'The server could not be reached');
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 204) return null as T;
  const data = (await res.json().catch(() => ({}))) as { error?: { code?: string; message?: string; details?: unknown } };
  if (!res.ok) {
    throw new ApiError(res.status, data.error?.code ?? 'error', data.error?.message ?? `HTTP ${res.status}`, data.error?.details);
  }
  return data as T;
}

/** Backend governorate keys differ from the app's region ids for two names. */
export const governorateKey = (regionId: string | undefined) =>
  regionId === 'benarous' ? 'ben arous' : regionId === 'sidibouzid' ? 'sidi bouzid' : regionId;
