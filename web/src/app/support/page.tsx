'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, HelpCircle, LifeBuoy, Send } from 'lucide-react';
import { API_BASE, authFetch, getStoredToken, getStoredUser } from '@/lib/api';

const FAQS = [
  {
    q: 'How does the 6-Step AI CV Builder work?',
    a: 'Complete your intro, education, experience, skills, projects, and preferences. The AI generates a summary strictly from details you entered without fabricating credentials, and lets you export PDF across 4 templates.',
  },
  {
    q: 'Are my Career Preferences visible to employers on my downloaded CV?',
    a: 'No by default. Expected salary and job preferences remain private for SABKA matching recommendations unless you check "Include career preferences inside exported CV".',
  },
  {
    q: 'How long does employer KYC verification take?',
    a: 'Newly submitted employer profiles enter admin verification review so candidates only apply to authentic verified businesses.',
  },
];

export default function SupportPage() {
  const [tokenReady, setTokenReady] = useState(false);
  const [tickets, setTickets] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  async function loadTickets() {
    try {
      const res = await authFetch<{ items: any[] }>('/candidates/support');
      setTickets(res.items || []);
    } catch {
      setTickets([]);
    }
  }

  useEffect(() => {
    const hasToken = Boolean(getStoredToken());
    setTokenReady(hasToken);
    const u = getStoredUser();
    if (u?.name) setName((prev) => prev || u.name || '');
    if (u?.mobile) setMobile((prev) => prev || u.mobile || '');
    if (u?.email) setEmail((prev) => prev || u.email || '');
    if (hasToken) {
      loadTickets();
    }
  }, []);

  async function submitTicket(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    setError('');
    try {
      const payload = {
        name: name.trim(),
        mobile: mobile.trim(),
        email: email.trim(),
        topic: topic.trim(),
        query: query.trim(),
        source: 'support',
      };

      if (tokenReady) {
        const res = await authFetch<{ id?: number }>('/candidates/support', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setMsg(`Support request #${res?.id || ''} submitted! Our operations team reviews tickets in the Admin Support & Contact Queue.`);
        await loadTickets();
      } else {
        const r = await fetch(`${API_BASE}/candidates/support/public`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(data?.message || 'Unable to submit support request');
        setMsg(`Support request #${data?.id || ''} submitted! Our team will reach out via your contact number or email.`);
      }

      setTopic('');
      setQuery('');
    } catch (err: any) {
      setError(err?.message || 'Unable to submit support request');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="container" style={{ paddingTop: 32, display: 'grid', gap: 22 }}>
      <section className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
        <div>
          <span className="badge" style={{ marginBottom: 8 }}><LifeBuoy size={13} /> Help &amp; Support Center</span>
          <h1 style={{ margin: 0, fontSize: 27 }}>SABKA Support &amp; Grievance Desk</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 14 }}>
            Need help with OTP verification, your AI CV, job applications, or company KYC? Reach our support team directly.
          </p>
        </div>
        <Link href="/jobs" className="btn btn-outline">Browse Jobs →</Link>
      </section>

      <div className="portal-grid">
        <section className="card" style={{ display: 'grid', gap: 14 }}>
          <h2 style={{ margin: 0, fontSize: 19 }}>Submit a Support Ticket</h2>
          <form onSubmit={submitTicket} style={{ display: 'grid', gap: 12 }}>
            {error && (
              <div style={{ background: '#fee2e2', color: '#b91c1c', padding: 11, borderRadius: 2, border: '1.5px solid #ef4444', fontSize: 13 }}>{error}</div>
            )}
            {msg && (
              <div style={{ background: '#dcfce7', color: '#166534', padding: 11, borderRadius: 2, border: '1.5px solid #22c55e', fontSize: 13 }}>{msg}</div>
            )}
            <input
              className="input"
              placeholder="Your Name *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
              <input
                className="input"
                type="tel"
                placeholder="Contact Number *"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                required
              />
              <input
                className="input"
                type="email"
                placeholder="Email Address *"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <input
              className="input"
              placeholder="Topic (e.g. Profile Verification, Applied Job Query, CV Issue) *"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              maxLength={100}
              required
            />
            <textarea
              className="textarea"
              rows={4}
              placeholder="Describe your question or issue in detail..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              required
            />
            <button type="submit" className="btn btn-primary" disabled={busy}>
              <Send size={14} /> {busy ? 'Submitting...' : 'Submit Ticket'}
            </button>
          </form>

          {!tokenReady && (
            <div style={{ background: 'var(--surface-muted)', padding: '12px 14px', borderRadius: 2, border: '1.5px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <span style={{ fontSize: 13, color: 'var(--muted)' }}>Want to track ticket updates in real time?</span>
              <Link href="/login" className="btn btn-outline" style={{ padding: '6px 12px', fontSize: 12.5 }}>
                Sign In With OTP <ArrowRight size={13} />
              </Link>
            </div>
          )}
        </section>

        <section className="card" style={{ display: 'grid', gap: 12 }}>
          <h2 style={{ margin: 0, fontSize: 19, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <HelpCircle size={18} color="var(--primary)" /> Frequently Asked Questions
          </h2>
          {FAQS.map((f) => (
            <div key={f.q} style={{ border: '1.5px solid var(--border)', borderRadius: 2, padding: '12px 14px', background: 'var(--surface-subtle)' }}>
              <strong style={{ fontSize: 14, display: 'block', marginBottom: 4 }}>{f.q}</strong>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--muted)', lineHeight: 1.55 }}>{f.a}</p>
            </div>
          ))}
        </section>
      </div>

      {tokenReady && (
        <section className="card" style={{ display: 'grid', gap: 12 }}>
          <h2 style={{ margin: 0, fontSize: 19 }}>Your Submitted Tickets ({tickets.length})</h2>
          {tickets.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--muted)', fontSize: 13.5 }}>No support tickets submitted yet.</p>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {tickets.map((t) => (
                <div key={t.id} style={{ border: '1.5px solid var(--border)', borderRadius: 2, padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <div>
                    <strong style={{ fontSize: 14.5 }}>#{t.id} · {t.topic}</strong>
                    <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 3 }}>{t.query}</div>
                  </div>
                  <span
                    className="badge"
                    style={{
                      background: t.status === 'resolved' ? '#dcfce7' : 'var(--surface-muted)',
                      color: t.status === 'resolved' ? '#166534' : 'var(--primary-dark)',
                    }}
                  >
                    <CheckCircle2 size={12} /> {t.status === 'resolved' ? 'Resolved' : 'Open'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
