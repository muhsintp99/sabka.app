'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Bell, CheckCheck, CheckCircle2, RefreshCw } from 'lucide-react';
import { authFetch, getStoredToken } from '@/lib/api';

function notifyNavbarSync() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('sabka-auth-change'));
  }
}

export default function NotificationsPage() {
  const [tokenReady, setTokenReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [error, setError] = useState('');

  async function loadNotifications() {
    setLoading(true);
    setError('');
    try {
      const res = await authFetch<{ items: any[]; unreadCount: number }>('/candidates/notifications');
      setItems(res.items || []);
      setUnreadCount(Number(res.unreadCount || 0));
    } catch (err: any) {
      setError(err?.message || 'Unable to load notifications');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const hasToken = Boolean(getStoredToken());
    setTokenReady(hasToken);
    if (hasToken) {
      loadNotifications();
    } else {
      setLoading(false);
    }
  }, []);

  async function markOneRead(id: number) {
    try {
      await authFetch(`/candidates/notifications/${id}/read`, { method: 'PATCH' });
      setItems((prev) => prev.map((it) => (it.id === id ? { ...it, is_viewed: 1 } : it)));
      setUnreadCount((c) => Math.max(0, c - 1));
      notifyNavbarSync();
    } catch {
      // Ignore transient errors
    }
  }

  async function markAllRead() {
    try {
      await authFetch('/candidates/notifications/read-all', { method: 'PATCH' });
      setItems((prev) => prev.map((it) => ({ ...it, is_viewed: 1 })));
      setUnreadCount(0);
      notifyNavbarSync();
    } catch (err: any) {
      setError(err?.message || 'Unable to mark notifications read');
    }
  }

  if (!tokenReady) {
    return (
      <main className="container" style={{ paddingTop: 48, maxWidth: 640 }}>
        <div className="card" style={{ padding: 32, textAlign: 'center' }}>
          <h1 style={{ marginTop: 0 }}>Account Notifications</h1>
          <p style={{ color: 'var(--muted)' }}>
            Sign in with your mobile OTP to view application alerts, employer verification updates, and hiring activity.
          </p>
          <Link href="/login" className="btn btn-primary">
            Sign In With OTP <ArrowRight size={15} />
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="container" style={{ paddingTop: 32, maxWidth: 920, display: 'grid', gap: 18 }}>
      <section className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
            <span className="badge"><Bell size={13} /> Notifications</span>
            {unreadCount > 0 ? (
              <span className="salary-pill">{unreadCount} unread</span>
            ) : (
              <span className="badge" style={{ background: 'var(--teal-soft)', color: '#0f766e' }}>All caught up</span>
            )}
          </div>
          <h1 style={{ margin: 0, fontSize: 25 }}>Activity &amp; Job Alerts</h1>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {unreadCount > 0 && (
            <button type="button" className="btn btn-outline" onClick={markAllRead}>
              <CheckCheck size={14} /> Mark All Read
            </button>
          )}
          <button type="button" className="btn btn-outline" onClick={loadNotifications} disabled={loading}>
            <RefreshCw size={14} /> {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </section>

      {error && (
        <div style={{ background: '#fee2e2', color: '#b91c1c', padding: 12, borderRadius: 12, fontSize: 13.5 }}>{error}</div>
      )}

      <section className="card" style={{ display: 'grid', gap: 10 }}>
        {loading ? (
          <p style={{ margin: 0, color: 'var(--muted)' }}>Loading notifications...</p>
        ) : items.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 28 }}>
            <h3 style={{ margin: '0 0 6px' }}>No notifications yet</h3>
            <p style={{ margin: '0 0 14px', color: 'var(--muted)', fontSize: 14 }}>
              Updates about your job applications, CV listing, and verification appear here.
            </p>
            <Link href="/jobs" className="btn btn-primary">Browse Active Jobs</Link>
          </div>
        ) : (
          items.map((n) => {
            const isUnread = !Number(n.is_viewed);
            return (
              <div
                key={n.id}
                style={{
                  border: `2px solid ${isUnread ? 'var(--border-strong)' : 'var(--border)'}`,
                  background: isUnread ? 'var(--surface-muted)' : 'var(--surface)',
                  borderRadius: 13,
                  padding: '14px 16px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 14,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: '1 1 420px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                    <span className="badge">{n.type || 'update'}</span>
                    {isUnread && <span className="salary-pill">Unread</span>}
                  </div>
                  <strong style={{ fontSize: 14.5, display: 'block' }}>{n.title}</strong>
                  {n.description && n.description !== n.title && (
                    <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--muted)' }}>{n.description}</p>
                  )}
                  <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 6 }}>
                    {n.created_at ? new Date(n.created_at).toLocaleString('en-IN') : ''}
                  </div>
                </div>

                {isUnread ? (
                  <button type="button" className="btn btn-outline" style={{ padding: '6px 12px', fontSize: 12.5 }} onClick={() => markOneRead(n.id)}>
                    <CheckCircle2 size={13} /> Mark Read
                  </button>
                ) : (
                  <span style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 600 }}>Viewed</span>
                )}
              </div>
            );
          })
        )}
      </section>
    </main>
  );
}
