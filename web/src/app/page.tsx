import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Crown,
  Eye,
  FileText,
  GraduationCap,
  MapPin,
  MessageSquare,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { CategoryAutoSlider } from '@/components/CategoryAutoSlider';
import { EntityAvatar } from '@/components/EntityAvatar';
import { HeroQuickMenu } from '@/components/HeroQuickMenu';
import { ReelsAutoSlider } from '@/components/ReelsAutoSlider';
import { fetchFilters, fetchJobs, fetchPublicReels, fetchPublicStats, fetchVerifiedHighlights, formatNum } from '@/lib/api';
import { buildPageMetadata } from '@/lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'SABKA | Verified Jobs in India, 6-Step AI CV Builder & Hiring Platform',
  description:
    'Find verified jobs in Kerala & across India on SABKA (Sabkaworld.com) by EMFORX Solutions Private Limited. Build or check an ATS resume in 6 steps and explore 6-factor AI matching.',
  path: '/',
  keywords: ['Kerala Startup Mission jobs', 'DPIIT Startup India hiring', 'verify employer jobs', 'job portal India'],
});

function initials(name?: string) {
  return (name || 'SB')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function formatAgeYears(age?: number | null, dob?: string | null) {
  const num = Number(age);
  if (num > 14 && num < 100) return `${num} Years`;
  if (dob) {
    const d = new Date(dob);
    if (!Number.isNaN(d.getTime())) {
      const yrs = Math.floor((Date.now() - d.getTime()) / (365.25 * 24 * 3600 * 1000));
      if (yrs > 14 && yrs < 100) return `${yrs} Years`;
    }
  }
  return '—';
}

function formatPostedDate(iso?: string | null) {
  if (!iso) return 'Recent';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Recent';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default async function HomePage() {
  const [data, stats, filters, highlights, reels] = await Promise.all([
    fetchJobs({ limit: 8, verified: '1', sort: 'random' }),
    fetchPublicStats(),
    fetchFilters(),
    fetchVerifiedHighlights(),
    fetchPublicReels(),
  ]);
  const totalJobs = stats?.activeJobs
    ? formatNum(stats.activeJobs)
    : data.pagination?.total
      ? formatNum(data.pagination.total)
      : '—';
  const totalCandidates = stats?.activeCandidates ? formatNum(stats.activeCandidates) : '43,400+';
  const verifiedCandidatesList: any[] = highlights?.candidates || [];
  const verifiedVacanciesList: any[] = highlights?.vacancies || [];
  const w = stats?.weights || {
    skills: 35,
    experience: 20,
    qualifications: 15,
    location: 10,
    salary: 10,
    preferences: 10,
  };

  return (
    <main>
      {/* Premium Hero */}
      <section className="hero">
        <div className="container hero-inner">
          <div>
            <div className="hero-pill">
              <span className="hero-live-dot" />
              AI-Powered Employment &amp; Hiring Ecosystem · {totalJobs} Live Openings
            </div>
            <h1>
              Employment <span className="hero-gradient-text">Made Easier</span>
            </h1>
            <p className="hero-sub">
              One Stop Solution For All Your Job Requirements. Register free and start exploring the user friendly
              platform now
            </p>

            <form action="/jobs" method="GET" className="search-bar">
              <div className="search-field">
                <Search size={17} color="#632e75" />
                <input name="q" placeholder="Job title, skill, or company (e.g. Accountant, Flutter, Sales)" />
              </div>
              <div className="search-field">
                <MapPin size={17} color="#30829b" />
                <input name="location" placeholder="City, district, or state" />
              </div>
              <button type="submit" className="btn btn-primary" style={{ padding: '12px 24px', borderRadius: 11 }}>
                Search Jobs <ArrowRight size={16} />
              </button>
            </form>

            <div className="trending-row">
              <span>Trending roles:</span>
              {['Accountant', 'Sales', 'Flutter', 'Designer', 'Driver', 'HR'].map((term) => (
                <Link key={term} href={`/jobs?q=${encodeURIComponent(term)}`} className="trend-chip">
                  {term}
                </Link>
              ))}
            </div>

            <div className="powered-by-wrap">
              <span className="powered-by-label">Powered By:</span>
              <div className="powered-by-row">
                <div className="powered-by-badge">
                  <img
                    src="/powerd%20by/startup_india.svg"
                    alt="Startup India"
                    style={{ height: 26, width: 'auto', display: 'block' }}
                  />
                </div>
                <div className="powered-by-badge">
                  <img
                    src="/powerd%20by/startup_mission.svg"
                    alt="Kerala Startup Mission"
                    style={{ height: 34, width: 'auto', display: 'block' }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="hero-spotlight">
            <HeroQuickMenu />
          </div>
        </div>
      </section>

      {/* Full-Width Categories Auto-Slider */}
      <CategoryAutoSlider categories={filters?.categories || []} />

      {/* Candidates & Vacancies 2x3 Side-by-Side Directory */}
      <section className="container section">
        <div className="cv-board-split">
          {/* Left Column: Verified Candidates */}
          <div style={{ display: 'grid', gap: 16 }}>
            <div className="cv-board-col-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Users size={20} color="var(--primary)" />
                <h2 className="section-title" style={{ fontSize: 22 }}>Candidates</h2>
                <span className="salary-pill" style={{ fontSize: 11 }}>{totalCandidates} Verified</span>
              </div>
              <Link href="/candidate" style={{ fontSize: 13, fontWeight: 700, color: 'var(--primary)' }}>
                Portal →
              </Link>
            </div>

            {verifiedCandidatesList.length === 0 ? (
              <div className="card">Verified candidate highlights load automatically when the API is online.</div>
            ) : (
              <div className="cv-board-cards">
                {verifiedCandidatesList.slice(0, 6).map((cand: any) => (
                  <article key={cand.id} className="directory-mini-card card-hover">
                    <div className="directory-mini-top">
                      <EntityAvatar
                        src={cand.image}
                        alt={cand.name || 'Verified Candidate'}
                        initials={initials(cand.name)}
                        variant="candidate"
                        size={54}
                      />
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        {cand.is_pro ? (
                          <span className="pro-mini-pill">
                            <Crown size={11} /> PRO
                          </span>
                        ) : null}
                        <span className="verified-icon-pill" title="Verified Candidate">
                          <CheckCircle2 size={12} /> Verified
                        </span>
                      </div>
                    </div>

                    <strong className="directory-mini-name">{cand.name}</strong>

                    <div className="directory-mini-specs">
                      <span className="spec-k">Education</span>
                      <span className="spec-v">: {cand.education_name || 'Any'}</span>
                      <span className="spec-k">Exp</span>
                      <span className="spec-v">: {cand.experience_name || 'Freshers'}</span>
                      <span className="spec-k">Pres. Job</span>
                      <span className="spec-v">: {cand.present_job_role || '—'}</span>
                      <span className="spec-k">Pref. Job</span>
                      <span className="spec-v">: {cand.preferred_job_role || 'Open Role'}</span>
                      <span className="spec-k">Age</span>
                      <span className="spec-v">: {formatAgeYears(cand.age, cand.dob)}</span>
                    </div>

                    <div className="directory-mini-loc">
                      <MapPin size={13} color="var(--primary)" style={{ flexShrink: 0 }} />
                      <span>{cand.location_name || 'India'}</span>
                    </div>

                    <div className="directory-mini-actions">
                      <Link href="/candidate" className="btn btn-primary btn-mini">
                        <Eye size={13} /> View
                      </Link>
                      <Link href="/support" className="btn btn-outline btn-mini">
                        <MessageSquare size={13} /> Chat
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Verified Vacancies */}
          <div style={{ display: 'grid', gap: 16 }}>
            <div className="cv-board-col-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Briefcase size={20} color="var(--primary)" />
                <h2 className="section-title" style={{ fontSize: 22 }}>Vacancies</h2>
                <span className="salary-pill" style={{ fontSize: 11 }}>{totalJobs} Verified</span>
              </div>
              <Link href="/jobs" style={{ fontSize: 13, fontWeight: 700, color: 'var(--primary)' }}>
                Browse All →
              </Link>
            </div>

            {verifiedVacanciesList.length === 0 ? (
              <div className="card">Verified vacancy listings load automatically when the API is online.</div>
            ) : (
              <div className="cv-board-cards">
                {verifiedVacanciesList.slice(0, 6).map((vac: any) => (
                  <article key={vac.id} className="directory-mini-card card-hover">
                    <div className="directory-mini-top">
                      <EntityAvatar
                        src={vac.company_logo}
                        alt={vac.company_name || vac.job_role}
                        initials={initials(vac.company_name || vac.job_role)}
                        variant="company"
                        size={54}
                      />
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        {vac.is_paid_job ? (
                          <span className="pro-mini-pill">
                            <Crown size={11} /> PRO
                          </span>
                        ) : null}
                        <span className="verified-icon-pill" title="Verified Vacancy">
                          <CheckCircle2 size={12} /> Verified
                        </span>
                      </div>
                    </div>

                    <div>
                      <strong className="directory-mini-name">{vac.job_role}</strong>
                      <div className="directory-mini-sub">{vac.company_name || 'Verified Employer'}</div>
                    </div>

                    <div className="directory-mini-specs">
                      <span className="spec-k">Education</span>
                      <span className="spec-v">: {vac.education_name || 'Any'}</span>
                      <span className="spec-k">Salary (Annual)</span>
                      <span className="spec-v">
                        : {vac.annual_salary ? `₹ ${formatNum(vac.annual_salary)}` : vac.salary_options || 'Competitive'}
                      </span>
                      <span className="spec-k">Age</span>
                      <span className="spec-v">
                        : {vac.preferred_age_from && vac.preferred_age_to ? `${vac.preferred_age_from} to ${vac.preferred_age_to}` : '18 to 60'}
                      </span>
                      <span className="spec-k">Posted On</span>
                      <span className="spec-v">: {formatPostedDate(vac.created_at)}</span>
                    </div>

                    <div className="directory-mini-loc">
                      <MapPin size={13} color="var(--primary)" style={{ flexShrink: 0 }} />
                      <span>{vac.vacancy_location_name || vac.company_district || 'India'}</span>
                    </div>

                    <div className="directory-mini-actions">
                      <Link href={`/jobs/${vac.id}`} className="btn btn-primary btn-mini">
                        <Eye size={13} /> View
                      </Link>
                      <Link href="/login" className="btn btn-outline btn-mini">
                        <MessageSquare size={13} /> Chat
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Latest Verified Openings */}
      <section className="container section">
        <div className="section-header">
          <div>
            <h2 className="section-title">Latest Verified Openings</h2>
            <p className="section-sub">Real-time active vacancies synced directly with SABKA Employers</p>
          </div>
          <Link href="/jobs" className="btn btn-outline">
            Explore All Jobs <ArrowRight size={15} />
          </Link>
        </div>

        {data.offline ? (
          <div className="card">
            <strong>Backend API is offline.</strong> Start the NestJS API on port <code>4040</code> to load live vacancies.
          </div>
        ) : data.items.length === 0 ? (
          <div className="card">No active jobs found right now.</div>
        ) : (
          <div className="grid">
            {data.items.map((job: any) => (
              <Link key={job.id} href={`/jobs/${job.id}`} className="job-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <EntityAvatar
                      src={job.company_logo}
                      alt={job.company_name || job.job_role}
                      initials={initials(job.company_name || job.job_role)}
                      variant="company"
                      size={44}
                    />
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <span className="badge">{job.industry_name || 'Hiring'}</span>
                      {job.is_empaneled ? (
                        <span className="salary-pill"><CheckCircle2 size={12} /> Verified</span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div>
                  <h3 style={{ margin: '0 0 6px', fontSize: 18, lineHeight: 1.3 }}>{job.job_role}</h3>
                  <div style={{ color: 'var(--muted)', fontSize: 14, fontWeight: 500 }}>
                    {job.company_name || 'Verified Employer'}
                  </div>
                </div>

                <div className="meta-row" style={{ marginTop: 'auto', paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                  <span className="meta-item">
                    <MapPin size={14} /> {job.vacancy_location_name || job.company_district || 'India'}
                  </span>
                  <span className="meta-item">
                    <GraduationCap size={14} /> {job.education_name || 'Any'}
                  </span>
                  <span className="meta-item" style={{ marginLeft: 'auto', color: 'var(--primary)', fontWeight: 700 }}>
                    {job.no_of_vacancy || 1} open →
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Career & Hiring Reels Auto-Slider */}
      <ReelsAutoSlider reels={reels?.items || []} />

      {/* How It Works */}
      <section className="container section">
        <div className="section-header">
          <div>
            <h2 className="section-title">How SABKA Works</h2>
            <p className="section-sub">Four transparent steps from onboarding to verified hiring</p>
          </div>
        </div>
        <div className="workflow-grid">
          {[
            { num: '01', title: 'Quick OTP Onboarding', desc: 'Choose Job Seeker or Employer and sign in securely with mobile OTP and privacy consent.' },
            { num: '02', title: 'Upload or AI-Build CV', desc: 'Extract skills from an existing CV or create a formatted resume across 6 guided steps.' },
            { num: '03', title: '6-Factor AI Match', desc: 'Python FastAPI ranks jobs and candidates transparently with explicit strengths & gap notes.' },
            { num: '04', title: 'Track Until Hired', desc: 'Follow live stages from Applied and Shortlisted through Selected / Offer Issued.' },
          ].map((item) => (
            <div key={item.num} className="workflow-card card-hover">
              <div className="workflow-num">{item.num}</div>
              <h3 style={{ margin: '0 0 6px', fontSize: 16.5 }}>{item.title}</h3>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--muted)', lineHeight: 1.6 }}>{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Transparent AI Matchmaking Banner */}
      <section className="container section">
        <div className="ai-banner">
          <div>
            <span className="hero-pill" style={{ marginBottom: 12 }}>
              <Sparkles size={13} /> Transparent AI Matchmaking
            </span>
            <h2 style={{ margin: '0 0 12px', fontSize: 29 }}>Smart Scoring Without Black-Box Bias</h2>
            <p style={{ color: '#d4cce9', lineHeight: 1.65, fontSize: 15, margin: '0 0 22px' }}>
              Every recommendation on SABKA explains strengths, skill gaps, and verified qualifications across six
              weighted compatibility dimensions—keeping final hiring decisions strictly in human hands.
            </p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Link href="/cv-builder" className="btn btn-primary">Launch 6-Step AI CV Builder</Link>
              <Link href="/login" className="btn" style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', borderColor: 'rgba(255,255,255,0.2)' }}>
                OTP Sign In / Register
              </Link>
            </div>
          </div>

          <div className="hero-spotlight">
            <Link href="/cv-builder" className="hero-spot-item">
              <div className="hero-spot-icon"><FileText size={18} /></div>
              <div style={{ flex: 1 }}>
                <strong style={{ fontSize: 14, display: 'block' }}>6-Step AI CV Builder</strong>
                <span style={{ fontSize: 12.5, color: '#cbd5e1' }}>
                  4 ATS templates, AI intro draft &amp; PDF download
                </span>
              </div>
              <ArrowRight size={15} color="#cbd5e1" />
            </Link>

            <Link href="/candidate" className="hero-spot-item">
              <div className="hero-spot-icon"><Sparkles size={18} /></div>
              <div style={{ flex: 1 }}>
                <strong style={{ fontSize: 14, display: 'block' }}>Explainable AI Matching</strong>
                <span style={{ fontSize: 12.5, color: '#cbd5e1' }}>
                  Real-time compatibility across skills, salary &amp; location
                </span>
              </div>
              <ArrowRight size={15} color="#cbd5e1" />
            </Link>

            <Link href="/employer" className="hero-spot-item">
              <div className="hero-spot-icon"><ShieldCheck size={18} /></div>
              <div style={{ flex: 1 }}>
                <strong style={{ fontSize: 14, display: 'block' }}>Employer Recruitment Hub</strong>
                <span style={{ fontSize: 12.5, color: '#cbd5e1' }}>
                  Post vacancies &amp; review AI-ranked candidate shortlists
                </span>
              </div>
              <ArrowRight size={15} color="#cbd5e1" />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
