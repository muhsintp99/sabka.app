import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, Briefcase, Building2, Calendar, CheckCircle2, GraduationCap, MapPin, ShieldCheck, Users } from 'lucide-react';
import { JsonLd } from '@/components/JsonLd';
import { fetchJobDetail, formatNum } from '@/lib/api';
import { breadcrumbJsonLd, buildPageMetadata, jobPostingJsonLd } from '@/lib/seo';
import ApplyButton from './apply-button';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const job = await fetchJobDetail(id);
  if (!job) {
    return buildPageMetadata({
      title: 'Job Opening Not Found',
      description: 'Browse active verified openings across India on SABKA.',
      path: `/jobs/${id}`,
      noIndex: true,
    });
  }
  const company = job.company_name || 'Verified Employer';
  const loc =
    job.vacancy_location_name ||
    [job.company_district, job.company_state].filter(Boolean).join(', ') ||
    'India';
  return buildPageMetadata({
    title: `${job.job_role} at ${company} (${loc})`,
    description: `${job.job_type || 'Full-time'} ${job.job_role} opening at ${company} in ${loc}. Qualification: ${job.education_name || 'Any'}. Apply verified on SABKA.`,
    path: `/jobs/${id}`,
    keywords: [job.job_role, company, loc, job.industry_name, job.job_type].filter(Boolean),
  });
}

export default async function JobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const job = await fetchJobDetail(id);

  if (!job) {
    return (
      <main className="container" style={{ paddingTop: 48 }}>
        <div className="card" style={{ textAlign: 'center', padding: 40 }}>
          <h2>Job not found or backend offline</h2>
          <Link href="/jobs" className="btn btn-outline"><ArrowLeft size={15} /> Back to Jobs</Link>
        </div>
      </main>
    );
  }

  const isVerified = job.employer_status === 'active' || Boolean(job.is_empaneled);

  return (
    <main className="container" style={{ paddingTop: 32, maxWidth: 960 }}>
      <JsonLd data={jobPostingJsonLd(job)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Jobs', path: '/jobs' },
          { name: job.job_role || 'Job Detail', path: `/jobs/${job.id}` },
        ])}
      />
      <Link href="/jobs" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14, color: 'var(--primary)', fontWeight: 600 }}>
        <ArrowLeft size={15} /> Back to all jobs
      </Link>

      <div className="card" style={{ marginTop: 16, padding: 28 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 18, alignItems: 'flex-start' }}>
          <div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
              <span className="badge">{job.industry_name || 'Job Opening'}</span>
              {job.job_type ? <span className="badge" style={{ background: 'var(--surface-muted)' }}>{job.job_type}</span> : null}
              {isVerified ? (
                <span className="salary-pill"><CheckCircle2 size={13} /> Verified Employer</span>
              ) : null}
            </div>
            <h1 style={{ margin: '0 0 8px', fontSize: 28 }}>{job.job_role}</h1>
            <div className="meta-row">
              <span className="meta-item"><Building2 size={15} /> {job.company_name || 'Verified Employer'}</span>
              <span className="meta-item">
                <MapPin size={15} /> {job.vacancy_location_name || [job.company_district, job.company_state].filter(Boolean).join(', ') || 'India'}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 10 }}>
            {job.annual_salary ? (
              <div className="salary-pill" style={{ fontSize: 16, padding: '7px 14px' }}>
                ₹ {formatNum(job.annual_salary)} / year
              </div>
            ) : null}
            <ApplyButton jobId={job.id} />
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 12,
            margin: '24px 0',
            padding: 16,
            background: 'var(--bg)',
            borderRadius: 12,
            border: '1px solid var(--border)',
          }}
        >
          <div>
            <div style={{ fontSize: 11.5, color: 'var(--muted)', fontWeight: 600 }}>VACANCIES</div>
            <div className="meta-item" style={{ marginTop: 4, fontWeight: 700 }}><Users size={15} /> {job.no_of_vacancy || 1} Openings</div>
          </div>
          <div>
            <div style={{ fontSize: 11.5, color: 'var(--muted)', fontWeight: 600 }}>QUALIFICATION</div>
            <div className="meta-item" style={{ marginTop: 4, fontWeight: 700 }}><GraduationCap size={15} /> {job.education_name || 'Any'}</div>
          </div>
          <div>
            <div style={{ fontSize: 11.5, color: 'var(--muted)', fontWeight: 600 }}>EXPERIENCE</div>
            <div className="meta-item" style={{ marginTop: 4, fontWeight: 700 }}>
              <Briefcase size={15} /> {job.experiences?.[0]?.name || 'Any Experience'}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11.5, color: 'var(--muted)', fontWeight: 600 }}>DEADLINE</div>
            <div className="meta-item" style={{ marginTop: 4, fontWeight: 700 }}><Calendar size={15} /> {job.expire_on || 'Open'}</div>
          </div>
        </div>

        {(job.skills?.length > 0 || job.languages?.length > 0 || job.requiredLicenses?.length > 0) && (
          <div style={{ marginBottom: 24, display: 'grid', gap: 10 }}>
            <h3 style={{ margin: 0, fontSize: 16 }}>Required Skills, Languages &amp; Licenses</h3>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {(job.skills || []).map((s: any) => (
                <span key={`sk-${s.id}`} className="badge">{s.name}</span>
              ))}
              {(job.languages || []).map((l: any) => (
                <span key={`lg-${l.id}`} className="badge" style={{ background: 'var(--surface-muted)' }}>Language: {l.name}</span>
              ))}
              {(job.requiredLicenses || []).map((lic: any) => (
                <span key={`dl-${lic.id}`} className="salary-pill"><ShieldCheck size={12} /> License: {lic.name}</span>
              ))}
            </div>
          </div>
        )}

        <div>
          <h3 style={{ margin: '0 0 10px', fontSize: 16 }}>Job Description</h3>
          <p style={{ color: '#2b2f42', lineHeight: 1.75, whiteSpace: 'pre-wrap', margin: 0 }}>
            {job.job_description || 'No description provided.'}
          </p>
        </div>

        {job.companies_description && (
          <div style={{ marginTop: 24, paddingTop: 20, borderTop: '1px solid var(--border)' }}>
            <h3 style={{ margin: '0 0 8px', fontSize: 16 }}>About {job.company_name || 'the Company'}</h3>
            <p style={{ color: 'var(--muted)', lineHeight: 1.65, margin: 0 }}>{job.companies_description}</p>
          </div>
        )}
      </div>
    </main>
  );
}
