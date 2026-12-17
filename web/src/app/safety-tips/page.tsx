import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Lock, ShieldAlert, ShieldCheck } from 'lucide-react';
import { InfoPageShell } from '@/components/InfoPageShell';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Safety Tips & Fraud Prevention',
  description:
    'How to spot fake job offers, protect OTPs and banking details, and verify genuine employers on SABKA World.',
  path: '/safety-tips',
  keywords: ['job safety tips', 'verify job offer', 'SABKA anti-fraud'],
});

const RULES = [
  {
    icon: ShieldAlert,
    title: 'Never Pay Money for a Job or Interview',
    desc: 'Genuine employers on SABKA never charge registration deposits, training fees, laptop charges, or processing fees to schedule interviews or issue offer letters.',
  },
  {
    icon: Lock,
    title: 'Protect Your OTP, PIN & Banking Details',
    desc: 'Never share login OTPs, UPI PINs, bank passwords, or Aadhaar/PAN card photos over unofficial WhatsApp chats before confirming the employer identity.',
  },
  {
    icon: ShieldCheck,
    title: 'Check Verified Employer Badges',
    desc: 'Look for the Verified Employer status on job detail cards. SABKA administrators review company KYC registration details before activating accounts.',
  },
  {
    icon: AlertTriangle,
    title: 'Watch for Unrealistic Salary Promises',
    desc: 'Be cautious of offers guaranteeing huge pay for minimal work, requesting urgent transfers, or moving conversations away from verified company channels.',
  },
];

export default function SafetyTipsPage() {
  return (
    <InfoPageShell
      badge="Trust & Safety"
      title="Job Seeker Safety Tips & Fraud Prevention"
      subtitle="Stay protected while searching for jobs and attending interviews. Report suspicious employers or listings immediately."
    >
      <div className="grid">
        {RULES.map((rule) => {
          const Icon = rule.icon;
          return (
            <article key={rule.title} className="card card-hover" style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="stat-icon" style={{ width: 40, height: 40, background: '#ffe4e6', color: '#be123c' }}>
                  <Icon size={18} />
                </div>
                <h2 style={{ margin: 0, fontSize: 17.5 }}>{rule.title}</h2>
              </div>
              <p style={{ margin: 0, color: 'var(--muted)', fontSize: 14, lineHeight: 1.65 }}>{rule.desc}</p>
            </article>
          );
        })}
      </div>

      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="stat-icon" style={{ background: '#f3e8ff', color: '#632e75' }}><CheckCircle2 size={20} /></div>
          <div>
            <strong style={{ fontSize: 15.5, display: 'block' }}>Encountered a Suspicious Listing or Fake Recruiter?</strong>
            <span style={{ fontSize: 13, color: 'var(--muted)' }}>
              Report it immediately to our moderation team for urgent investigation and account blocking.
            </span>
          </div>
        </div>
        <Link href="/support" className="btn btn-primary">Report via Support Desk</Link>
      </div>
    </InfoPageShell>
  );
}
