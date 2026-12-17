import type { Metadata } from 'next';
import Link from 'next/link';
import { Briefcase, FileText, HelpCircle, ShieldCheck, Smartphone } from 'lucide-react';
import { InfoPageShell } from '@/components/InfoPageShell';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Help Center & User Guide',
  description:
    'Step-by-step help for OTP login, uploading PDF/DOCX CVs in the AI CV Builder, applying to jobs, and employer KYC verification on SABKA.',
  path: '/help',
  keywords: ['SABKA help', 'OTP login help', 'AI resume help'],
});

const HELP_TOPICS = [
  {
    icon: Smartphone,
    title: 'OTP Sign In & Registration',
    items: [
      'Choose Job Seeker or Employer on the Sign In / Sign Up screen.',
      'Enter your 10-digit mobile number and grant consent to receive a 6-digit OTP.',
      'If your OTP expires, wait for the 30s timer and click Resend OTP.',
    ],
  },
  {
    icon: FileText,
    title: 'AI Resume & Upload Help',
    items: [
      'Upload PDF, DOC, DOCX, or TXT files in AI CV Builder -> Upload & Extract.',
      'Review any flagged missing fields (email, mobile, skills) before saving.',
      'Use Download / Print PDF on the CV Preview screen across 4 templates.',
    ],
  },
  {
    icon: Briefcase,
    title: 'Applying & Tracking Applications',
    items: [
      'Filter open jobs by keyword, city/state, work mode, industry, qualification, or salary.',
      'Complete your Candidate Profile first so employers see verified skills and experience.',
      'Track hiring progress cleanly under Account -> Applied Jobs.',
    ],
  },
  {
    icon: ShieldCheck,
    title: 'Employer KYC & Job Moderation',
    items: [
      'Submit company name, address, industry, and contact details in Employer Hub.',
      'Newly posted vacancies go through quick admin moderation before going public.',
      'Once active, run AI-Ranked Candidates on any vacancy to shortlist top fits.',
    ],
  },
];

export default function HelpPage() {
  return (
    <InfoPageShell
      badge="Help Center"
      title="How Can We Help You?"
      subtitle="Step-by-step documentation for job seekers, employers, AI CV tools, and account troubleshooting."
    >
      <div className="grid">
        {HELP_TOPICS.map((topic) => {
          const Icon = topic.icon;
          return (
            <article key={topic.title} className="card card-hover" style={{ display: 'grid', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="stat-icon" style={{ width: 40, height: 40, background: 'var(--primary-soft)', color: 'var(--primary-dark)' }}>
                  <Icon size={18} />
                </div>
                <h2 style={{ margin: 0, fontSize: 18 }}>{topic.title}</h2>
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 8, color: 'var(--muted)', fontSize: 13.8, lineHeight: 1.55 }}>
                {topic.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>

      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <HelpCircle size={20} color="#632e75" />
          <span>Still stuck? Submit a ticket directly to our support engineers.</span>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link href="/support" className="btn btn-primary">Support &amp; Grievance Desk</Link>
          <Link href="/contact" className="btn btn-outline">Contact Us</Link>
        </div>
      </div>
    </InfoPageShell>
  );
}
