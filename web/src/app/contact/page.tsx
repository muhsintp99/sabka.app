'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { Building2, Globe, Mail, MapPin, Phone, Send } from 'lucide-react';
import { API_BASE, authFetch, getStoredToken, getStoredUser } from '@/lib/api';

export default function ContactPage() {
  const [hasToken, setHasToken] = useState(false);
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [sentMsg, setSentMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const tokenExists = Boolean(getStoredToken());
    setHasToken(tokenExists);
    const u = getStoredUser();
    if (u?.name) setName((prev) => prev || u.name || '');
    if (u?.mobile) setMobile((prev) => prev || u.mobile || '');
    if (u?.email) setEmail((prev) => prev || u.email || '');
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSentMsg('');
    setBusy(true);

    try {
      const payload = {
        name: name.trim(),
        mobile: mobile.trim(),
        email: email.trim(),
        topic: topic.trim() || `Contact Inquiry${name.trim() ? ` (${name.trim()})` : ''}`,
        query: message.trim(),
        source: 'contact',
      };

      if (hasToken) {
        const res = await authFetch<{ id?: number }>('/candidates/support', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setSentMsg(`Your message has been submitted to SABKA Contact & Support Desk${res?.id ? ` (#${res.id})` : ''}.`);
      } else {
        const r = await fetch(`${API_BASE}/candidates/support/public`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(data?.message || 'Unable to send contact message');
        setSentMsg(`Thank you! Your inquiry${data?.id ? ` (#${data.id})` : ''} has been received by our support team.`);
      }

      setTopic('');
      setMessage('');
    } catch (err: any) {
      setError(err?.message || 'Unable to send message');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main>
      <section className="jobs-hero-strip">
        <div className="container">
          <span className="hero-pill" style={{ marginBottom: 12 }}>Contact Us</span>
          <h1 style={{ margin: '0 0 8px', fontSize: 34 }}>Connect With Sabka World</h1>
          <p style={{ margin: 0, color: '#d4cce9', fontSize: 15, maxWidth: 660 }}>
            Questions about employer onboarding, partnership opportunities, AI resume tools, or candidate support? Our team is ready to assist.
          </p>
        </div>
      </section>

      <section className="container" style={{ paddingTop: 32 }}>
        <div className="portal-grid">
          <form onSubmit={handleSubmit} className="card" style={{ display: 'grid', gap: 14 }}>
            <h2 style={{ margin: 0, fontSize: 20 }}>Send Us a Message</h2>
            {error && <div style={{ background: '#fee2e2', color: '#b91c1c', padding: 11, borderRadius: 2, border: '1.5px solid #ef4444', fontSize: 13 }}>{error}</div>}
            {sentMsg && <div style={{ background: '#dcfce7', color: '#166534', padding: 11, borderRadius: 2, border: '1.5px solid #22c55e', fontSize: 13 }}>{sentMsg}</div>}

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
              placeholder="Subject / Topic (e.g. Employer Verification, Account Support) *"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              maxLength={100}
              required
            />
            <textarea
              className="textarea"
              rows={5}
              placeholder="Write your message here..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
            />
            <button type="submit" className="btn btn-primary" disabled={busy}>
              <Send size={15} /> {busy ? 'Sending...' : 'Send Message'}
            </button>
          </form>

          <div style={{ display: 'grid', gap: 16 }}>
            <div className="card" style={{ display: 'grid', gap: 12 }}>
              <h2 style={{ margin: 0, fontSize: 20 }}>Company &amp; Support Details</h2>
              <div style={{ display: 'grid', gap: 10, fontSize: 14 }}>
                <div className="meta-item"><Building2 size={16} color="var(--primary)" /> <strong>EmforX Solutions Private Limited</strong></div>
                <div className="meta-item"><Globe size={16} color="var(--teal)" /> <a href="https://www.emforx.com" target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'underline' }}>https://www.emforx.com</a></div>
                <div className="meta-item"><Mail size={16} color="var(--primary)" /> support@sabkaworld.com</div>
                <div className="meta-item"><Phone size={16} color="var(--teal)" /> Helpline via In-App / Web Support Desk</div>
                <div className="meta-item"><MapPin size={16} color="var(--primary)" /> Kozhikode, Kerala, India</div>
              </div>
            </div>

            <div className="card" style={{ background: 'var(--surface-muted)', borderColor: 'var(--border-strong)' }}>
              <strong style={{ display: 'block', marginBottom: 6 }}>Signed-in Account Support</strong>
              <p style={{ margin: '0 0 12px', fontSize: 13.5, color: 'var(--muted)' }}>
                For faster tracking of job applications, employer KYC checks, or billing queries, use our dedicated ticket tracker.
              </p>
              <Link href="/support" className="btn btn-outline">Open Support &amp; Grievance Desk</Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
