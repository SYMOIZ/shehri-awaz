/** Thin client for the Shehri Awaz API (see /api). Same origin on Vercel; set VITE_API_BASE for the Android build. */
import type { AiResult, Complaint, SessionUser } from './types';

const BASE = ((import.meta.env.VITE_API_BASE as string | undefined) ?? '').replace(/\/$/, '');
const TOKEN_KEY = 'shehri-awaz-token';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function getToken(): string {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? '';
  } catch {
    return '';
  }
}

export function setToken(token: string) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage blocked: the session lasts until the page closes */
  }
}

/** Photos the server stores come back as /api/photos/...; make them absolute for the Android build. */
export const withBase = (p: string): string => (p && p.startsWith('/api/') ? BASE + p : p);

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`${BASE}/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Network error');
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) throw new ApiError(res.status, data.error ?? `Request failed (${res.status})`);
  return data;
}

export interface AuthResult {
  token: string;
  user: SessionUser;
}

export const login = (username: string, password: string) => request<AuthResult>('/auth/login', 'POST', { username, password });
export const register = (input: { name: string; email: string; password: string }) => request<AuthResult>('/auth/register', 'POST', input);
export const me = () => request<{ user: SessionUser }>('/me').then((r) => r.user);
export const listComplaints = () => request<{ complaints: Complaint[] }>('/complaints').then((r) => r.complaints);
export const createComplaint = (input: { catIdx: number; anon: boolean; photo: string; lat: number; lng: number; area: string; ai?: AiResult | null }) =>
  request<{ complaint: Complaint }>('/complaints', 'POST', input).then((r) => r.complaint);
export const verify = (id: string, fixed: boolean) => request<{ complaint: Complaint }>(`/complaints/${id}/verify`, 'POST', { fixed }).then((r) => r.complaint);
export const support = (id: string) => request<{ complaint: Complaint }>(`/complaints/${id}/support`, 'POST', {}).then((r) => r.complaint);
export const analyze = (image: string, filename: string) => request<{ ai: AiResult }>('/ai/analyze', 'POST', { image, filename }).then((r) => r.ai);
