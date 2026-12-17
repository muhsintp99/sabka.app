import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Briefcase, GraduationCap, MapPin, Search, SlidersHorizontal } from 'lucide-react';
import { EntityAvatar } from '@/components/EntityAvatar';
import { JsonLd } from '@/components/JsonLd';
import { fetchFilters, fetchJobs, formatNum } from '@/lib/api';
import { breadcrumbJsonLd, buildPageMetadata } from '@/lib/seo';

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; location?: string; jobType?: string }>;
}): Promise<Metadata> {
  const sp = await searchParams;
  const rolePart = sp.q ? `${sp.q} Jobs` : 'Browse Verified Jobs';
  const locPart = sp.location ? ` in ${sp.location}` : ' Across India';
  return buildPageMetadata({
    title: `${rolePart}${locPart}`,
    description: `Explore live verified ${sp.q || 'career'} openings${sp.location ? ` in ${sp.location}` : ' across Kerala and India'}. Filter by salary, qualification, work mode & apply directly on SABKA.`,
    path: '/jobs',
    keywords: [sp.q, sp.location, sp.jobType, 'job vacancies', 'apply online'].filter(Boolean) as string[],
  });
}

function initials(name?: string) {
  return (name || 'SB')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    location?: string;
    jobType?: string;
    industryId?: string;
    educationId?: string;
    experienceId?: string;
    minSalary?: string;
    page?: string;
  }>;
}) {
  const sp = await searchParams;
  const page = Number(sp.page || 1);
  const [data, filters] = await Promise.all([
    fetchJobs({
      q: sp.q,
      location: sp.location,
      jobType: sp.jobType,
      industryId: sp.industryId,
      educationId: sp.educationId,
      experienceId: sp.experienceId,
      minSalary: sp.minSalary,
      page,
      limit: 12,
    }),
    fetchFilters(),
  ]);

  const baseParams = new URLSearchParams();
  if (sp.q) baseParams.set('q', sp.q);
  if (sp.location) baseParams.set('location', sp.location);
  if (sp.jobType) baseParams.set('jobType', sp.jobType);
  if (sp.industryId) baseParams.set('industryId', sp.industryId);
  if (sp.educationId) baseParams.set('educationId', sp.educationId);
  if (sp.experienceId) baseParams.set('experienceId', sp.experienceId);
  if (sp.minSalary) baseParams.set('minSalary', sp.minSalary);

  const pageUrl = (targetPage: number) => {
    const p = new URLSearchParams(baseParams);
    p.set('page', String(targetPage));
    return `/jobs?${p.toString()}`;
  };

  const hasFilters = Boolean(
    sp.q || sp.location || sp.jobType || sp.industryId || sp.educationId || sp.experienceId || sp.minSalary,
  );

  return (
    <main>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Browse Jobs', path: '/jobs' },
        ])}
      />
      <section className="jobs-hero-strip">
        <div className="container">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16 }}>
            <div>
              <span className="hero-pill" style={{ marginBottom: 10 }}>
                <Briefcase size={13} /> Verified Job Directory
              </span>
              <h1 style={{ margin: 0, fontSize: 32 }}>Explore Active Openings</h1>
              <p style={{ margin: '6px 0 0', color: '#d4cce9', fontSize: 14.5 }}>
                {data.pagination?.total
                  ? `${formatNum(data.pagination.total)} verified opportunities matching your criteria`
                  : 'Search verified openings across industries'}
              </p>
            </div>
            {hasFilters && (
              <Link href="/jobs" className="btn" style={{ background: 'rgba(255,255,255,0.14)', color: '#fff' }}>
                Clear All Filters
              </Link>
            )}
          </div>
        </div>
      </section>

      <section className="container" style={{ paddingTop: 28 }}>
        <div className="jobs-board-layout">
          <aside className="jobs-filter-sidebar card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 15 }}>
                <SlidersHorizontal size={16} color="#632e75" /> Filter Jobs
              </strong>
              {hasFilters && (
                <Link href="/jobs" style={{ fontSize: 12.5, fontWeight: 600, color: '#30829b' }}>
                  Reset
                </Link>
              )}
            </div>

            <form method="GET" style={{ display: 'grid', gap: 12 }}>
              <div style={{ display: 'grid', gap: 5 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)' }}>Role / Skill / Company</label>
                <input className="input" name="q" defaultValue={sp.q || ''} placeholder="e.g. Accountant, Flutter" />
              </div>

              <div style={{ display: 'grid', gap: 5 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)' }}>Location</label>
                <input className="input" name="location" defaultValue={sp.location || ''} placeholder="City, district, state" />
              </div>

              <div style={{ display: 'grid', gap: 5 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)' }}>Work Mode / Job Type</label>
                <select className="select" name="jobType" defaultValue={sp.jobType || ''}>
                  <option value="">All Job Types</option>
                  {(filters.jobTypes || []).map((jt: string) => (
                    <option key={jt} value={jt}>{jt}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gap: 5 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)' }}>Industry</label>
                <select className="select" name="industryId" defaultValue={sp.industryId || ''}>
                  <option value="">All Industries</option>
                  {(filters.industries || []).map((ind: any) => (
                    <option key={ind.id} value={ind.id}>{ind.name}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gap: 5 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)' }}>Qualification</label>
                <select className="select" name="educationId" defaultValue={sp.educationId || ''}>
                  <option value="">Any Qualification</option>
                  {(filters.educations || []).map((ed: any) => (
                    <option key={ed.id} value={ed.id}>{ed.name}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gap: 5 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)' }}>Experience Level</label>
                <select className="select" name="experienceId" defaultValue={sp.experienceId || ''}>
                  <option value="">Any Experience</option>
                  {(filters.experiences || []).map((ex: any) => (
                    <option key={ex.id} value={ex.id}>{ex.name}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gap: 5 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)' }}>Min Annual Salary (₹)</label>
                <input className="input" name="minSalary" type="number" defaultValue={sp.minSalary || ''} placeholder="e.g. 240000" />
              </div>

              <button className="btn btn-primary" type="submit" style={{ width: '100%', marginTop: 4 }}>
                <Search size={15} /> Apply Filters
              </button>
            </form>
          </aside>

          <div>
            {data.offline ? (
              <div className="card">Start the NestJS backend on port <code>4040</code> to browse live jobs.</div>
            ) : data.items.length === 0 ? (
              <div className="card" style={{ textAlign: 'center', padding: 48 }}>
                <h3 style={{ marginTop: 0 }}>No matching jobs found</h3>
                <p style={{ color: 'var(--muted)' }}>Try broadening your keyword, location, or salary filter.</p>
                <Link href="/jobs" className="btn btn-outline">Reset Filters</Link>
              </div>
            ) : (
              <>
                <div className="jobs-modern-list">
                  {data.items.map((job: any) => (
                    <Link key={job.id} href={`/jobs/${job.id}`} className="job-list-card">
                      <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', minWidth: 0 }}>
                        <EntityAvatar
                          src={job.company_logo}
                          alt={job.company_name || job.job_role}
                          initials={initials(job.company_name || job.job_role)}
                          variant="company"
                          size={48}
                        />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 6 }}>
                            <span className="badge">{job.industry_name || 'General'}</span>
                            {job.job_type ? <span className="badge" style={{ background: 'var(--surface-muted)' }}>{job.job_type}</span> : null}
                            {job.is_empaneled ? <span className="badge" style={{ background: 'var(--teal-soft)', color: '#0f766e' }}>Verified</span> : null}
                          </div>
                          <h3 style={{ margin: '0 0 4px', fontSize: 18 }}>{job.job_role}</h3>
                          <div style={{ fontSize: 14, color: 'var(--muted)', fontWeight: 500, marginBottom: 10 }}>
                            {job.company_name || 'Verified Company'}
                          </div>
                          <div className="meta-row">
                            <span className="meta-item"><MapPin size={14} /> {job.vacancy_location_name || job.company_district || 'India'}</span>
                            <span className="meta-item"><GraduationCap size={14} /> {job.education_name || 'Any Education'}</span>
                            <span className="meta-item"><Briefcase size={14} /> {job.no_of_vacancy || 1} vacancies</span>
                          </div>
                        </div>
                      </div>

                      <div className="job-list-right">
                        {job.annual_salary ? (
                          <span className="salary-pill" style={{ fontSize: 13.5, padding: '6px 12px' }}>
                            ₹ {formatNum(job.annual_salary)} / yr
                          </span>
                        ) : (
                          <span className="badge">Competitive Pay</span>
                        )}
                        <span className="btn btn-outline" style={{ padding: '8px 14px', fontSize: 13 }}>
                          View &amp; Apply <ArrowRight size={14} />
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: 12, justifyContent: 'center', alignItems: 'center', marginTop: 28 }}>
                  {page > 1 && (
                    <Link href={pageUrl(page - 1)} className="btn btn-outline">
                      <ArrowLeft size={15} /> Previous
                    </Link>
                  )}
                  <span className="badge" style={{ padding: '8px 14px' }}>
                    Page {page} of {formatNum(Math.max(1, data.pagination?.totalPages || 1))}
                  </span>
                  {page < (data.pagination?.totalPages || 1) && (
                    <Link href={pageUrl(page + 1)} className="btn btn-outline">
                      Next <ArrowRight size={15} />
                    </Link>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
