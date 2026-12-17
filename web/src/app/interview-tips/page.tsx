import type { Metadata } from 'next';
import Link from 'next/link';
import { Award, CheckCircle2, Clock, FileText, MessageSquare, Sparkles } from 'lucide-react';
import { InfoPageShell } from '@/components/InfoPageShell';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Interview Tips & Hiring Readiness Guide',
  description:
    'Practical interview preparation tips for job seekers applying on SABKA—resume alignment, clarity, and salary readiness.',
  path: '/interview-tips',
  keywords: ['interview tips India', 'job interview preparation', 'resume tips'],
});

const TIPS = [
  {
    icon: FileText,
    title: 'Align Your Resume Before Applying',
    points: [
      'Review missing skills shown in SABKA job compatibility cards.',
      'Use crisp action verbs and verified qualifications in your 6-Step AI CV.',
      'Double-check mobile number, location, and availability.',
    ],
  },
  {
    icon: Sparkles,
    title: 'Research the Employer & Job Role',
    points: [
      'Look for the Verified Employer badge and read job responsibilities carefully.',
      'Prepare 2 concrete examples demonstrating relevant work or internship experience.',
      'Prepare smart questions about team workflows and growth.',
    ],
  },
  {
    icon: MessageSquare,
    title: 'Answer Structured Questions Clearly',
    points: [
      'Use STAR (Situation, Task, Action, Result) for experience-based questions.',
      'Be honest about notice period, shift flexibility, and salary expectations.',
      'Keep answers concise (60–90 seconds) and highlight measurable results.',
    ],
  },
  {
    icon: Clock,
    title: 'Punctuality & Professional Etiquette',
    points: [
      'Join video interviews 10 minutes early with a quiet background and stable network.',
      'Arrive at least 15 minutes early for in-person interviews with printed CV copies.',
      'Follow up politely if an interviewer requests extra documents.',
    ],
  },
];

export default function InterviewTipsPage() {
  return (
    <InfoPageShell
      badge="Career Preparation"
      title="Interview Tips & Preparation Guide"
      subtitle="Practical, field-tested guidance to help candidates stand out from shortlist to offer letter."
    >
      <div className="grid">
        {TIPS.map((section) => {
          const Icon = section.icon;
          return (
            <article key={section.title} className="card card-hover" style={{ display: 'grid', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="stat-icon" style={{ width: 40, height: 40, background: 'var(--primary-soft)', color: 'var(--primary-dark)' }}>
                  <Icon size={18} />
                </div>
                <h2 style={{ margin: 0, fontSize: 18 }}>{section.title}</h2>
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 8, color: 'var(--muted)', fontSize: 13.8, lineHeight: 1.55 }}>
                {section.points.map((pt) => (
                  <li key={pt}>{pt}</li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>

      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="stat-icon" style={{ background: '#ccfbf1', color: '#0f766e' }}><Award size={20} /></div>
          <div>
            <strong style={{ fontSize: 15.5, display: 'block' }}>Refresh Your CV Before Your Next Interview</strong>
            <span style={{ fontSize: 13, color: 'var(--muted)' }}>
              Download an ATS-ready PDF across 4 templates using the 6-Step AI CV Builder.
            </span>
          </div>
        </div>
        <Link href="/cv-builder" className="btn btn-primary">
          <CheckCircle2 size={15} /> Open AI Resume Studio
        </Link>
      </div>
    </InfoPageShell>
  );
}
