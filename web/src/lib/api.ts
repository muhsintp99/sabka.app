export const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:4040/api';

const IN_FORMATTER = new Intl.NumberFormat('en-IN');

export function formatNum(val: number | string | null | undefined): string {
  const num = Number(val);
  if (val === null || val === undefined || val === '' || Number.isNaN(num)) return '0';
  return IN_FORMATTER.format(num);
}

export interface WebSessionUser {
  sub: number;
  name: string;
  email: string | null;
  mobile: string | null;
  roleId: number;
  roleName: string;
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('sabka_user_token');
}

export function getStoredUser(): WebSessionUser | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem('sabka_user_profile');
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveSession(token: string, user: WebSessionUser) {
  if (typeof window === 'undefined') return;
  localStorage.setItem('sabka_user_token', token);
  localStorage.setItem('sabka_user_profile', JSON.stringify(user));
  window.dispatchEvent(new Event('sabka-auth-change'));
}

export function clearSession() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('sabka_user_token');
  localStorage.removeItem('sabka_user_profile');
  window.dispatchEvent(new Event('sabka-auth-change'));
}

export async function authFetch<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function fetchPublicStats() {
  try {
    const res = await fetch(`${API_BASE}/jobs/stats`, { cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchJobs(params: Record<string, string | number | undefined> = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '') qs.set(k, String(v));
  });
  try {
    const res = await fetch(`${API_BASE}/jobs?${qs.toString()}`, { cache: 'no-store' });
    if (!res.ok) return { items: [], pagination: { page: 1, limit: 12, total: 0, totalPages: 0 }, offline: true };
    return await res.json();
  } catch {
    return { items: [], pagination: { page: 1, limit: 12, total: 0, totalPages: 0 }, offline: true };
  }
}

export async function fetchFilters() {
  try {
    const res = await fetch(`${API_BASE}/jobs/filters`, { cache: 'no-store' });
    if (!res.ok) return { industries: [], educations: [], experiences: [], skills: [], jobTypes: [], genders: [], categories: [] };
    return await res.json();
  } catch {
    return { industries: [], educations: [], experiences: [], skills: [], jobTypes: [], genders: [], categories: [] };
  }
}

export async function fetchVerifiedHighlights() {
  try {
    const res = await fetch(`${API_BASE}/jobs/highlights`, { cache: 'no-store' });
    if (!res.ok) return { candidates: [], vacancies: [] };
    return await res.json();
  } catch {
    return { candidates: [], vacancies: [] };
  }
}

export async function fetchPublicReels() {
  try {
    const res = await fetch(`${API_BASE}/jobs/reels`, { cache: 'no-store' });
    if (!res.ok) return { items: [] };
    return await res.json();
  } catch {
    return { items: [] };
  }
}

export async function fetchJobDetail(id: string) {
  try {
    const res = await fetch(`${API_BASE}/jobs/${id}`, { cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}
