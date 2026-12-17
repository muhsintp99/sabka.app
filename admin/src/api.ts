export const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4040/api';
export const BACKEND_ORIGIN = API_BASE.replace(/\/api\/?$/, '');

export function resolveBackendUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const s = String(raw).trim();
  if (!s) return null;
  if (/^https?:\/\//i.test(s) || s.startsWith('data:')) return s;
  if (s.startsWith('/uploads/')) return `${BACKEND_ORIGIN}${s}`;
  if (s.startsWith('/')) return s;
  return `https://sabkadataprod.s3.ap-south-1.amazonaws.com/${s.replace(/^\/+/, '')}`;
}

export function getToken(): string | null {
  return localStorage.getItem('sabka_admin_token');
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem('sabka_admin_token', token);
  else localStorage.removeItem('sabka_admin_token');
}

export async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function uploadReelMedia(file: File): Promise<{
  url: string;
  mediaKind: 'image' | 'video';
  originalName: string;
  size: number;
}> {
  const token = getToken();
  const fd = new FormData();
  fd.append('file', file);

  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}/admin/reels/upload`, {
    method: 'POST',
    headers,
    body: fd,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || `Upload failed (${res.status})`);
  }
  return data;
}
