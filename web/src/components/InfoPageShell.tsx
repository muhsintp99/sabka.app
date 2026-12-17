import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';

export function InfoPageShell({
  badge,
  title,
  subtitle,
  children,
}: {
  badge: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <main>
      <section className="jobs-hero-strip">
        <div className="container">
          <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#e9d5ff', fontSize: 13.5, fontWeight: 600, marginBottom: 14 }}>
            <ArrowLeft size={14} /> Back to Home
          </Link>
          <div>
            <span className="hero-pill" style={{ marginBottom: 12 }}>{badge}</span>
            <h1 style={{ margin: '0 0 8px', fontSize: 34 }}>{title}</h1>
            <p style={{ margin: 0, color: '#d4cce9', fontSize: 15, maxWidth: 680, lineHeight: 1.6 }}>
              {subtitle}
            </p>
          </div>
        </div>
      </section>

      <section className="container" style={{ paddingTop: 32, display: 'grid', gap: 22 }}>
        {children}

        <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, background: 'var(--surface-muted)', borderColor: 'var(--border-strong)' }}>
          <div>
            <strong style={{ fontSize: 16, display: 'block' }}>Need personalized assistance?</strong>
            <span style={{ fontSize: 13.5, color: 'var(--muted)' }}>
              Visit our Support &amp; Grievance Desk or explore verified job openings.
            </span>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link href="/support" className="btn btn-outline">Support &amp; Guideline</Link>
            <Link href="/jobs" className="btn btn-primary">
              Browse Jobs <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
