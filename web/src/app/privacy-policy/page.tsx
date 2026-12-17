import type { Metadata } from 'next';
import { InfoPageShell } from '@/components/InfoPageShell';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Privacy Policy',
  description: 'How SABKA World & EMFORX Solutions Private Limited protect candidate profiles, OTP sessions, and CV document privacy.',
  path: '/privacy-policy',
});

const POLICY_ITEMS = [
  {
    title: '1. Information We Collect',
    body: 'We collect mobile numbers for OTP authentication, personal/career profile fields (name, email, education, experience, skills, location), uploaded or AI-generated CV documents, and employer KYC business records.',
  },
  {
    title: '2. Explicit Consent & AI CV Privacy',
    body: 'AI CV parsing and generation require user confirmation before profile sync. Private Career Preferences (expected salary, preferred employment terms) are stored separately from exported CV PDFs unless you explicitly choose to include them.',
  },
  {
    title: '3. How Information Is Shared',
    body: 'Candidate profiles and CVs are surfaced to verified employers when you apply or enable profile visibility. Administrative staff audit actions are logged for security and compliance.',
  },
  {
    title: '4. Data Retention, Security & User Rights',
    body: 'Passwords and session tokens are protected with strong cryptographic hashing and JWT verification. Users may update profile details, deactivate visibility, or submit data support requests at any time through our Support & Grievance Desk.',
  },
];

export default function PrivacyPolicyPage() {
  return (
    <InfoPageShell
      badge="Privacy & Consent"
      title="Privacy Policy"
      subtitle="Effective 2026 · How Sabka World & EmforX Solutions Private Limited protect your identity, CV records, and career preferences."
    >
      <div className="card" style={{ display: 'grid', gap: 18 }}>
        {POLICY_ITEMS.map((item) => (
          <div key={item.title} style={{ paddingBottom: 14, borderBottom: '1px solid var(--border)' }}>
            <h2 style={{ margin: '0 0 6px', fontSize: 17 }}>{item.title}</h2>
            <p style={{ margin: 0, color: 'var(--muted)', fontSize: 14, lineHeight: 1.7 }}>{item.body}</p>
          </div>
        ))}
      </div>
    </InfoPageShell>
  );
}
