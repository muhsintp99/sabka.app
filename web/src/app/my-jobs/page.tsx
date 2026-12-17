'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Briefcase,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  ClipboardCheck,
  MapPin,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { EntityAvatar } from '@/components/EntityAvatar';
import { API_BASE, authFetch, formatNum, getStoredToken, getStoredUser } from '@/lib/api';

type ActivityTab = 'interviews' | 'shortlisted' | 'applied' | 'saved';

interface ActivityPayload {
  roleMode: 'candidate' | 'employer' | 'guest';
  interviews: any[];
  shortlisted: any[];
  appliedJobs: any[];
  savedJobs: any[];
  counts: {
    interviews: number;
    shortlisted: number;
    applied: number;
    saved: number;
  };
}

function normalizeTab(raw: string | null): ActivityTab {
  if (raw === 'interviews' || raw === 'shortlisted' || raw === 'applied' || raw === 'saved') {
    return raw;
  }
  return 'interviews';
}

function initials(name?: string) {
  return (name || 'SB')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function MyJobsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeTab = normalizeTab(searchParams.get('tab'));

  const [hasToken, setHasToken] = useState(false);
  const [userName, setUserName] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyJobId, setBusyJobId] = useState<number | null>(null);
  const [data, setData] = useState<ActivityPayload>({
    roleMode: 'candidate',
    interviews: [],
    shortlisted: [],
    appliedJobs: [],
    savedJobs: [],
    counts: { interviews: 0, shortlisted: 0, applied: 0, saved: 0 },
  });

  async function loadActivity() {
    setLoading(true);
    setError('');
    try {
      const res = await authFetch<ActivityPayload>('/candidates/activity');
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Unable to load your job activity right now.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    function sync() {
      const tok = Boolean(getStoredToken());
      setHasToken(tok);
      const u = getStoredUser();
      setUserName(u?.name || (u?.mobile ? `+91 ${u.mobile}` : 'Member'));
      if (tok) {
        loadActivity();
      } else {
        setLoading(false);
      }
    }
    sync();
    window.addEventListener('sabka-auth-change', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('sabka-auth-change', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  async function handleUnsave(jobId: number) {
    const token = getStoredToken();
    if (!token) return;
    setBusyJobId(jobId);
    try {
      const res = await fetch(`${API_BASE}/jobs/${jobId}/save`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        await loadActivity();
      }
    } finally {
      setBusyJobId(null);
    }
  }

  const tabs: { key: ActivityTab; label: string; count: number; icon: typeof CalendarCheck2; desc: string }[] = [
    {
      key: 'interviews',
      label: 'Interviews',
      count: data.counts.interviews,
      icon: CalendarCheck2,
      desc:
        data.roleMode === 'employer'
          ? 'Candidates moved to final selection and interview coordination.'
          : 'Selected openings & interview-stage invitations from verified employers.',
    },
    {
      key: 'shortlisted',
      label: 'Shortlisted',
      count: data.counts.shortlisted,
      icon: ClipboardCheck,
      desc:
        data.roleMode === 'employer'
          ? 'Candidates you or your hiring team have shortlisted.'
          : 'Applications where employers have shortlisted your profile.',
    },
    {
      key: 'applied',
      label: 'Applied Jobs',
      count: data.counts.applied,
      icon: Briefcase,
      desc:
        data.roleMode === 'employer'
          ? 'Incoming candidate applications across your posted jobs.'
          : 'Every verified job opening you have applied to with live stage tracking.',
    },
    {
      key: 'saved',
      label: 'Saved Jobs',
      count: data.counts.saved,
      icon: Bookmark,
      desc: 'Jobs bookmarked to review requirements, salary, and apply later.',
    },
  ];

  const activeMeta = tabs.find((t) => t.key === activeTab) || tabs[0];

  const activeRows =
    activeTab === 'interviews'
      ? data.interviews
      : activeTab === 'shortlisted'
        ? data.shortlisted
        : activeTab === 'applied'
          ? data.appliedJobs
          : data.savedJobs;

  return (
    <main>
      <section className="jobs-hero-strip">
        <div className="container">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16 }}>
            <div>
              <span className="hero-pill" style={{ marginBottom: 10 }}>
                <Sparkles size={13} /> Quick Menu · Job Activity Hub
              </span>
              <h1 style={{ margin: 0, fontSize: 32 }}>
                {activeMeta.label} {hasToken ? `(${activeMeta.count})` : ''}
              </h1>
              <p style={{ margin: '6px 0 0', color: '#d4cce9', fontSize: 14.5 }}>
                {activeMeta.desc}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {hasToken && (
                <button
                  type="button"
                  className="btn"
                  style={{ background: 'rgba(255,255,255,0.14)', color: '#fff' }}
                  onClick={loadActivity}
                  disabled={loading}
                >
                  <RefreshCw size={14} /> Refresh
                </button>
              )}
              <Link href="/jobs" className="btn btn-primary">
                Browse Verified Jobs <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="container" style={{ paddingTop: 26, display: 'grid', gap: 20 }}>
        {/* 4-Card Quick Menu Switcher */}
        <div className="quick-menu-tab-grid" role="tablist" aria-label="Quick Menu job categories">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`quick-menu-tab-card ${isActive ? 'active' : ''}`}
                onClick={() => router.push(`/my-jobs?tab=${tab.key}`)}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span className="quick-menu-tab-icon">
                    <Icon size={16} />
                  </span>
                  <span className="quick-menu-tab-count">{hasToken ? tab.count : '—'}</span>
                </div>
                <strong style={{ fontSize: 15, display: 'block', marginTop: 10 }}>{tab.label}</strong>
              </button>
            );
          })}
        </div>

        {!hasToken ? (
          <div className="card" style={{ padding: 34, textAlign: 'center', display: 'grid', gap: 14, justifyItems: 'center' }}>
            <span className="badge">
              <BookmarkCheck size={13} /> Sign In Required
            </span>
            <h2 style={{ margin: 0, fontSize: 24 }}>Access Your {activeMeta.label}</h2>
            <p style={{ margin: 0, color: 'var(--muted)', maxWidth: 540 }}>
              Sign in with your mobile OTP to view your live interviews, shortlisted statuses, applied job pipeline, and saved vacancies synced with SABKA.
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
              <Link href="/login" className="btn btn-primary">
                Sign In / Sign Up <ArrowRight size={14} />
              </Link>
              <Link href="/interview-tips" className="btn btn-outline">
                Read Interview Tips
              </Link>
            </div>
          </div>
        ) : error ? (
          <div className="card" style={{ borderColor: '#dc2626', color: 'var(--danger-ink)' }}>
            {error}
          </div>
        ) : loading ? (
          <div className="card" style={{ padding: 28 }}>
            Loading your {activeMeta.label.toLowerCase()} for {userName}...
          </div>
        ) : activeRows.length === 0 ? (
          <div className="card" style={{ padding: 34, textAlign: 'center', display: 'grid', gap: 12, justifyItems: 'center' }}>
            <h2 style={{ margin: 0, fontSize: 22 }}>No {activeMeta.label} Yet</h2>
            <p style={{ margin: 0, color: 'var(--muted)', maxWidth: 520 }}>
              {activeTab === 'saved'
                ? 'Open any job listing and click Save Job to bookmark openings here for quick access.'
                : activeTab === 'applied'
                  ? 'Explore active openings across verified employers and apply directly with one click.'
                  : activeTab === 'shortlisted'
                    ? 'Once an employer shortlists your profile for a job opening, it will appear here.'
                    : 'Your interview invitations and selected job stages will appear here as soon as employers confirm.'}
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link href="/jobs" className="btn btn-primary">
                Explore Active Jobs <ArrowRight size={14} />
              </Link>
              {activeTab === 'interviews' && (
                <Link href="/interview-tips" className="btn btn-outline">
                  Interview Preparation Guide
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className="jobs-modern-list">
            {activeRows.map((row: any) => {
              const title = row.job_role || 'Job Opportunity';
              const sub =
                row.candidate_name
                  ? `Candidate: ${row.candidate_name} (${row.candidate_location || 'India'})`
                  : row.company_name || 'Verified Employer';
              const dateVal = row.updated_at || row.shortlisted_at || row.applied_at || row.saved_at;
              const stageLabel =
                row.interview_stage ||
                row.application_stage ||
                (activeTab === 'shortlisted'
                  ? 'Shortlisted'
                  : activeTab === 'saved'
                    ? 'Saved Job'
                    : 'Active');

              return (
                <article key={`${activeTab}-${row.id || row.bookmark_id}-${row.job_id}`} className="job-list-card">
                  <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', minWidth: 0 }}>
                    <EntityAvatar
                      src={row.company_logo}
                      alt={sub}
                      initials={initials(sub)}
                      variant="company"
                      size={48}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 6 }}>
                        <span className="salary-pill">
                          <CheckCircle2 size={12} /> {stageLabel}
                        </span>
                        {row.job_type ? (
                          <span className="badge" style={{ background: 'var(--surface-muted)' }}>{row.job_type}</span>
                        ) : null}
                      </div>
                      <h3 style={{ margin: '0 0 4px', fontSize: 18 }}>{title}</h3>
                      <div style={{ fontSize: 13.5, color: 'var(--muted)', fontWeight: 500, marginBottom: 8 }}>
                        <Building2 size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                        {sub}
                      </div>
                      <div className="meta-row">
                        <span className="meta-item">
                          <MapPin size={13} /> {row.vacancy_location_name || 'India'}
                        </span>
                        {row.annual_salary ? (
                          <span className="meta-item">₹ {formatNum(row.annual_salary)} / yr</span>
                        ) : null}
                        {dateVal ? (
                          <span className="meta-item">Updated: {String(dateVal).slice(0, 10)}</span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8, flexShrink: 0 }}>
                    <Link href={`/jobs/${row.job_id}`} className="btn btn-primary" style={{ padding: '8px 14px' }}>
                      View Job <ArrowRight size={14} />
                    </Link>
                    {activeTab === 'saved' && (
                      <button
                        type="button"
                        className="btn btn-outline"
                        style={{ padding: '6px 12px', fontSize: 12, color: 'var(--danger-ink)' }}
                        disabled={busyJobId === Number(row.job_id)}
                        onClick={() => handleUnsave(Number(row.job_id))}
                      >
                        <Trash2 size={13} /> {busyJobId === Number(row.job_id) ? 'Removing...' : 'Remove Saved'}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

export default function MyJobsPage() {
  return (
    <Suspense fallback={<main className="container" style={{ paddingTop: 40 }}><div className="card">Loading Quick Menu workspace...</div></main>}>
      <MyJobsContent />
    </Suspense>
  );
}
