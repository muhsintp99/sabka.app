'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  LifeBuoy,
  MessageSquareText,
  Send,
  X,
} from 'lucide-react';
import { API_BASE, authFetch, getStoredToken, getStoredUser } from '@/lib/api';

const QUICK_TOPICS = ['Account / OTP Help', 'Job Application Query', 'AI CV Builder', 'Employer Verification'];

export function FloatingActions() {
  const [scrolledDown, setScrolledDown] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [hasToken, setHasToken] = useState(false);
  const [senderName, setSenderName] = useState('');
  const [senderMobile, setSenderMobile] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [topic, setTopic] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    function syncAuth() {
      const tokenExists = Boolean(getStoredToken());
      setHasToken(tokenExists);
      const u = getStoredUser();
      if (u?.name) setSenderName((prev) => prev || u.name || '');
      if (u?.mobile) setSenderMobile((prev) => prev || u.mobile || '');
      if (u?.email) setSenderEmail((prev) => prev || u.email || '');
    }
    syncAuth();
    window.addEventListener('sabka-auth-change', syncAuth);
    window.addEventListener('storage', syncAuth);
    return () => {
      window.removeEventListener('sabka-auth-change', syncAuth);
      window.removeEventListener('storage', syncAuth);
    };
  }, []);

  useEffect(() => {
    function onScroll() {
      setScrolledDown(window.scrollY > 180);
    }
    function onEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') setSupportOpen(false);
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSupportSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setFeedback('');

    const cleanTopic = topic.trim() || 'General Support Inquiry';
    const cleanMsg = message.trim();
    if (cleanMsg.length < 5) {
      setError('Please enter at least 5 characters in your message.');
      return;
    }

    setBusy(true);
    try {
      const payload = {
        name: senderName.trim(),
        mobile: senderMobile.trim(),
        email: senderEmail.trim(),
        topic: cleanTopic,
        query: cleanMsg,
        source: 'support',
      };

      if (hasToken) {
        const res = await authFetch<{ id?: number }>('/candidates/support', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setFeedback(`Message sent to SABKA Support${res?.id ? ` (Ticket #${res.id})` : ''}!`);
      } else {
        const r = await fetch(`${API_BASE}/candidates/support/public`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(data?.message || 'Unable to send support message right now.');
        setFeedback(`Message sent to SABKA Support${data?.id ? ` (Ticket #${data.id})` : ''}!`);
      }
      setTopic('');
      setMessage('');
    } catch (err: any) {
      setError(err?.message || 'Unable to send support message right now.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="floating-dock-root no-print" aria-label="Quick page and support actions">
      {supportOpen && (
        <section className="floating-support-panel" role="dialog" aria-label="Company Support Message">
          <div className="floating-support-head">
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 2,
                  background: '#4A277C',
                  color: '#ffffff',
                  border: '2px solid #09090d',
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                }}
              >
                <LifeBuoy size={16} />
              </div>
              <div>
                <strong style={{ fontSize: 14, display: 'block', lineHeight: 1.15 }}>SABKA Company Support</strong>
                <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                  EMFORX Solutions Pvt Ltd · support@sabkaworld.com
                </span>
              </div>
            </div>
            <button
              type="button"
              className="floating-close-btn"
              onClick={() => setSupportOpen(false)}
              aria-label="Close support message box"
            >
              <X size={15} />
            </button>
          </div>

          <div className="floating-support-body">
            {error && (
              <div
                style={{
                  background: '#fee2e2',
                  color: '#991b1b',
                  border: '1.5px solid #ef4444',
                  borderRadius: 2,
                  padding: '8px 10px',
                  fontSize: 12.5,
                  fontWeight: 600,
                }}
              >
                {error}
              </div>
            )}
            {feedback && (
              <div
                style={{
                  background: '#dcfce7',
                  color: '#166534',
                  border: '1.5px solid #22c55e',
                  borderRadius: 2,
                  padding: '8px 10px',
                  fontSize: 12.5,
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <CheckCircle2 size={14} /> <span>{feedback}</span>
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {QUICK_TOPICS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTopic(t)}
                  className={`floating-topic-chip ${topic === t ? 'active' : ''}`}
                >
                  {t}
                </button>
              ))}
            </div>

            <form onSubmit={handleSupportSubmit} style={{ display: 'grid', gap: 9 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <input
                  className="input"
                  style={{ padding: '8px 10px', fontSize: 13 }}
                  placeholder="Contact Number"
                  value={senderMobile}
                  onChange={(e) => setSenderMobile(e.target.value)}
                  required={!hasToken && !senderEmail}
                />
                <input
                  className="input"
                  type="email"
                  style={{ padding: '8px 10px', fontSize: 13 }}
                  placeholder="Email Address"
                  value={senderEmail}
                  onChange={(e) => setSenderEmail(e.target.value)}
                  required={!hasToken && !senderMobile}
                />
              </div>

              {!hasToken && (
                <input
                  className="input"
                  style={{ padding: '8px 10px', fontSize: 13 }}
                  placeholder="Your Name"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                />
              )}

              <input
                className="input"
                style={{ padding: '8px 10px', fontSize: 13 }}
                placeholder="Topic / Subject"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                required
              />

              <textarea
                className="textarea"
                rows={3}
                style={{ padding: '8px 10px', fontSize: 13 }}
                placeholder="Write your message for SABKA support team..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
              />

              <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={busy}>
                <Send size={14} />
                {busy ? 'Sending...' : 'Send Support Message'}
              </button>
            </form>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                paddingTop: 6,
                borderTop: '1.5px solid var(--border)',
                fontSize: 12,
              }}
            >
              <Link href="/support" onClick={() => setSupportOpen(false)} style={{ color: 'var(--primary)', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                Support Desk <ArrowRight size={12} />
              </Link>
              <Link href="/contact" onClick={() => setSupportOpen(false)} style={{ color: 'var(--muted)', fontWeight: 600 }}>
                Full Contact Page
              </Link>
            </div>
          </div>
        </section>
      )}

      <div className="floating-btn-stack">
        <button
          type="button"
          className={`floating-action-btn floating-top-btn ${scrolledDown ? 'visible' : ''}`}
          onClick={scrollToTop}
          title="Back to top"
          aria-label="Back to top"
        >
          <ArrowUp size={19} />
        </button>

        <button
          type="button"
          className={`floating-action-btn floating-support-btn ${supportOpen ? 'active' : ''}`}
          onClick={() => {
            setSupportOpen((prev) => !prev);
            setError('');
          }}
          title="Message Company Support"
          aria-label="Message Company Support"
          aria-expanded={supportOpen}
        >
          {supportOpen ? <X size={19} /> : <MessageSquareText size={19} />}
        </button>
      </div>
    </div>
  );
}
