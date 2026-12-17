import type { Metadata } from 'next';
import Link from 'next/link';
import { CheckCircle2, FileText, Sparkles } from 'lucide-react';
import { InfoPageShell } from '@/components/InfoPageShell';
import { AndroidIcon, IosIcon } from '@/components/PlatformIcons';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Download SABKA App for Android & iOS',
  description:
    'Download the official SABKA mobile app for Android and iOS to apply for verified jobs, receive interview alerts, and export ATS resumes.',
  path: '/download',
  keywords: ['Sabka Android app', 'Sabka iOS app', 'Sabka mobile download'],
});

export default function DownloadAppPage() {
  return (
    <InfoPageShell
      badge="Mobile Apps"
      title="Download Sabka World Mobile Apps"
      subtitle="Carry your AI resume, real-time application notifications, and verified hiring workflow on Android & iOS."
    >
      <div className="portal-grid">
        <article className="card card-hover" style={{ display: 'grid', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="stat-icon" style={{ background: '#4A277C', color: '#ffffff' }}>
              <AndroidIcon size={22} />
            </div>
            <div>
              <span className="badge" style={{ marginBottom: 4 }}>Android · Google Play</span>
              <h2 style={{ margin: 0, fontSize: 20 }}>SABKA Android App</h2>
            </div>
          </div>
          <p style={{ margin: 0, color: 'var(--muted)', fontSize: 14, lineHeight: 1.65 }}>
            Optimized for fast OTP login, instant push job alerts, 6-Step AI CV creation, and offline-ready resume
            previews across Android smartphones.
          </p>
          <div style={{ display: 'grid', gap: 6, fontSize: 13.5 }}>
            <div className="meta-item"><CheckCircle2 size={14} color="#0f766e" /> Instant Push Notifications for Shortlists</div>
            <div className="meta-item"><CheckCircle2 size={14} color="#0f766e" /> Upload PDF/DOCX &amp; Apply in One Tap</div>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link href="/login" className="btn btn-primary">Continue on Web Portal</Link>
            <Link href="/cv-builder" className="btn btn-outline"><FileText size={14} /> Launch AI CV Studio</Link>
          </div>
        </article>

        <article className="card card-hover" style={{ display: 'grid', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="stat-icon" style={{ background: '#4A277C', color: '#ffffff' }}>
              <IosIcon size={22} />
            </div>
            <div>
              <span className="badge" style={{ marginBottom: 4 }}>iOS · Apple App Store</span>
              <h2 style={{ margin: 0, fontSize: 20 }}>SABKA iOS App</h2>
            </div>
          </div>
          <p style={{ margin: 0, color: 'var(--muted)', fontSize: 14, lineHeight: 1.65 }}>
            Built for both Job Seekers and Employers on iPhone &amp; iPad with seamless OTP sessions, real-time
            compatibility explanations, and verified hiring tools.
          </p>
          <div style={{ display: 'grid', gap: 6, fontSize: 13.5 }}>
            <div className="meta-item"><CheckCircle2 size={14} color="#632e75" /> Synchronized Account With Web Portal</div>
            <div className="meta-item"><CheckCircle2 size={14} color="#632e75" /> Employer Candidate Shortlisting &amp; Moderation</div>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link href="/jobs" className="btn btn-primary"><Sparkles size={14} /> Browse Live Jobs</Link>
            <Link href="/support" className="btn btn-outline">App Support</Link>
          </div>
        </article>
      </div>
    </InfoPageShell>
  );
}
