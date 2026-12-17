'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Briefcase,
  Building2,
  CheckCircle2,
  Plus,
  Save,
  Sparkles,
  Users,
} from 'lucide-react';
import { authFetch, fetchFilters, getStoredToken } from '@/lib/api';

export default function EmployerPortalPage() {
  const [tokenReady, setTokenReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<any>(null);
  const [filters, setFilters] = useState<any>({ industries: [], educations: [] });

  const [companyForm, setCompanyForm] = useState({
    companyName: '',
    companyEmail: '',
    locationName: '',
    district: '',
    state: '',
    industryId: '',
    contactName: '',
  });
  const [jobForm, setJobForm] = useState({
    jobRole: '',
    jobType: 'Full-time',
    annualSalary: '',
    noOfVacancy: '1',
    locationName: '',
    educationId: '',
    expireOn: '',
    description: '',
  });

  const [matchResult, setMatchResult] = useState<any>(null);
  const [matchLoading, setMatchLoading] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  async function loadOverview() {
    setLoading(true);
    setError('');
    try {
      const [ov, flt] = await Promise.all([authFetch('/jobs/employer/overview'), fetchFilters()]);
      setOverview(ov);
      setFilters(flt);
      if (ov.employer) {
        setCompanyForm({
          companyName: ov.employer.company_name || '',
          companyEmail: ov.employer.company_email || ov.user?.email || '',
          locationName: ov.employer.location_name || '',
          district: ov.employer.district || '',
          state: ov.employer.state || '',
          industryId: ov.employer.industry_id ? String(ov.employer.industry_id) : '',
          contactName: ov.user?.name || '',
        });
      } else {
        setCompanyForm((p) => ({
          ...p,
          contactName: ov.user?.name || '',
          companyEmail: ov.user?.email || '',
        }));
      }
    } catch (err: any) {
      setError(err.message || 'Unable to load employer portal');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const hasToken = Boolean(getStoredToken());
    setTokenReady(hasToken);
    if (hasToken) {
      loadOverview();
    } else {
      setLoading(false);
    }
  }, []);

  async function saveCompany(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    setError('');
    try {
      await authFetch('/jobs/employer/company', {
        method: 'POST',
        body: JSON.stringify({
          ...companyForm,
          industryId: companyForm.industryId ? Number(companyForm.industryId) : undefined,
        }),
      });
      setMsg('Company profile saved and queued for admin KYC verification.');
      await loadOverview();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function postJob(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    setError('');
    try {
      const created = await authFetch('/jobs/employer/create', {
        method: 'POST',
        body: JSON.stringify({
          ...jobForm,
          annualSalary: jobForm.annualSalary ? Number(jobForm.annualSalary) : undefined,
          noOfVacancy: Number(jobForm.noOfVacancy || 1),
          educationId: jobForm.educationId ? Number(jobForm.educationId) : undefined,
        }),
      });
      setMsg(`Vacancy "${created.jobRole}" created (${created.status}).`);
      setJobForm({
        jobRole: '',
        jobType: 'Full-time',
        annualSalary: '',
        noOfVacancy: '1',
        locationName: companyForm.locationName || '',
        educationId: '',
        expireOn: '',
        description: '',
      });
      await loadOverview();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function loadAiCandidates(jobId: number) {
    setMatchLoading(jobId);
    setError('');
    try {
      const res = await authFetch(`/matching/jobs/${jobId}/candidates?limit=8`);
      setMatchResult(res);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setMatchLoading(null);
    }
  }

  if (!tokenReady) {
    return (
      <main className="container" style={{ paddingTop: 48, maxWidth: 640 }}>
        <div className="card" style={{ padding: 32, textAlign: 'center' }}>
          <h1 style={{ marginTop: 0 }}>Employer Recruitment Hub</h1>
          <p style={{ color: 'var(--muted)' }}>
            Sign in with OTP as an Employer to register your company, post verified vacancies, and inspect AI-ranked candidates.
          </p>
          <Link href="/login" className="btn btn-primary">
            Sign In as Employer <ArrowRight size={15} />
          </Link>
        </div>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="container" style={{ paddingTop: 40 }}>
        <div className="card" style={{ padding: 30 }}>Loading employer portal...</div>
      </main>
    );
  }

  const emp = overview?.employer;
  const jobs: any[] = overview?.jobs || [];

  return (
    <main className="container" style={{ paddingTop: 32, display: 'grid', gap: 22 }}>
      <section className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
            <span className="badge"><Building2 size={13} /> Employer Hub</span>
            {emp ? (
              <span
                className="badge"
                style={{
                  background: emp.status === 'active' ? '#dcfce7' : '#fef3c7',
                  color: emp.status === 'active' ? '#166534' : '#92400e',
                }}
              >
                <CheckCircle2 size={12} /> {emp.status === 'active' ? 'Verified Employer' : `KYC: ${emp.status}`}
              </span>
            ) : (
              <span className="badge">Company Profile Needed</span>
            )}
          </div>
          <h1 style={{ margin: 0, fontSize: 26 }}>{emp?.company_name || overview?.user?.name || 'Employer Portal'}</h1>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--muted)' }}>
            {emp ? `${emp.location_name || ''} · ${jobs.length} posted vacancies` : 'Complete your company details below to publish job openings.'}
          </p>
        </div>
      </section>

      {error && (
        <div style={{ background: '#fee2e2', color: '#b91c1c', padding: 12, borderRadius: 12, fontSize: 13.5 }}>{error}</div>
      )}
      {msg && (
        <div style={{ background: '#dcfce7', color: '#166534', padding: 12, borderRadius: 12, fontSize: 13.5 }}>{msg}</div>
      )}

      <div className="portal-grid">
        {/* Company Verification Form (§4.1) */}
        <form onSubmit={saveCompany} className="card" style={{ display: 'grid', gap: 12 }}>
          <h2 style={{ margin: 0, fontSize: 19 }}>Company Profile &amp; Verification</h2>
          <input className="input" placeholder="Company Name *" value={companyForm.companyName} onChange={(e) => setCompanyForm({ ...companyForm, companyName: e.target.value })} required />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <input className="input" placeholder="Contact Person Name" value={companyForm.contactName} onChange={(e) => setCompanyForm({ ...companyForm, contactName: e.target.value })} />
            <input className="input" type="email" placeholder="Official Company Email" value={companyForm.companyEmail} onChange={(e) => setCompanyForm({ ...companyForm, companyEmail: e.target.value })} />
            <input className="input" placeholder="Primary Location *" value={companyForm.locationName} onChange={(e) => setCompanyForm({ ...companyForm, locationName: e.target.value })} required />
            <select className="select" value={companyForm.industryId} onChange={(e) => setCompanyForm({ ...companyForm, industryId: e.target.value })}>
              <option value="">Select Industry</option>
              {(filters.industries || []).map((ind: any) => (
                <option key={ind.id} value={ind.id}>{ind.name}</option>
              ))}
            </select>
            <input className="input" placeholder="District" value={companyForm.district} onChange={(e) => setCompanyForm({ ...companyForm, district: e.target.value })} />
            <input className="input" placeholder="State" value={companyForm.state} onChange={(e) => setCompanyForm({ ...companyForm, state: e.target.value })} />
          </div>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            <Save size={15} /> {saving ? 'Saving...' : 'Save Company Profile'}
          </button>
        </form>

        {/* Post Vacancy Form (§4.2) */}
        <form onSubmit={postJob} className="card" style={{ display: 'grid', gap: 12 }}>
          <h2 style={{ margin: 0, fontSize: 19 }}>Post a New Job Vacancy</h2>
          <input className="input" placeholder="Job Title / Role * (e.g. Senior Accountant)" value={jobForm.jobRole} onChange={(e) => setJobForm({ ...jobForm, jobRole: e.target.value })} required />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <select className="select" value={jobForm.jobType} onChange={(e) => setJobForm({ ...jobForm, jobType: e.target.value })}>
              <option value="Full-time">Full-time</option>
              <option value="Part-time">Part-time</option>
              <option value="Remote">Remote</option>
              <option value="Contract">Contract</option>
              <option value="Internship">Internship</option>
            </select>
            <input className="input" type="number" placeholder="Annual Salary (₹)" value={jobForm.annualSalary} onChange={(e) => setJobForm({ ...jobForm, annualSalary: e.target.value })} />
            <input className="input" placeholder="Vacancy Location *" value={jobForm.locationName} onChange={(e) => setJobForm({ ...jobForm, locationName: e.target.value })} required />
            <input className="input" type="number" min={1} placeholder="No. of Openings" value={jobForm.noOfVacancy} onChange={(e) => setJobForm({ ...jobForm, noOfVacancy: e.target.value })} />
            <select className="select" value={jobForm.educationId} onChange={(e) => setJobForm({ ...jobForm, educationId: e.target.value })}>
              <option value="">Minimum Qualification</option>
              {(filters.educations || []).map((ed: any) => (
                <option key={ed.id} value={ed.id}>{ed.name}</option>
              ))}
            </select>
            <input className="input" type="date" value={jobForm.expireOn} onChange={(e) => setJobForm({ ...jobForm, expireOn: e.target.value })} />
          </div>
          <textarea
            className="textarea"
            rows={3}
            placeholder="Job responsibilities, required skills & eligibility..."
            value={jobForm.description}
            onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })}
          />
          <button className="btn btn-primary" type="submit" disabled={saving || !emp}>
            <Plus size={15} /> {saving ? 'Publishing...' : emp ? 'Submit Vacancy' : 'Save Company Profile First'}
          </button>
        </form>
      </div>

      {/* Employer Vacancies & AI Candidate Discovery (§4.3) */}
      <section id="posted-jobs" className="card" style={{ display: 'grid', gap: 14, scrollMarginTop: 92 }}>
        <h2 style={{ margin: 0, fontSize: 19 }}>Your Job Postings ({jobs.length})</h2>
        {jobs.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--muted)', fontSize: 13.5 }}>No vacancies posted yet.</p>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {jobs.map((j) => (
              <div key={j.id} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 14, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong>{j.job_role}</strong>
                    <span className="badge">{j.status}</span>
                    {j.job_type && <span className="badge">{j.job_type}</span>}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 4 }}>
                    <Briefcase size={12} /> #{j.id} · {j.vacancy_location_name} · {j.applicant_count} applicants · {j.shortlisted_count} shortlisted · {j.selected_count} selected
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <Link href={`/jobs/${j.id}`} className="btn btn-outline" style={{ padding: '7px 12px', fontSize: 13 }}>
                    View Listing
                  </Link>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ padding: '7px 12px', fontSize: 13 }}
                    disabled={matchLoading === j.id}
                    onClick={() => loadAiCandidates(j.id)}
                  >
                    <Sparkles size={13} /> {matchLoading === j.id ? 'Scoring...' : 'AI Ranked Candidates'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {matchResult && (
        <section className="card" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <h2 style={{ margin: 0, fontSize: 19, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Users size={18} color="#632e75" /> AI-Ranked Candidates for {matchResult.jobRole}
            </h2>
            <span className="badge">Rule: {matchResult.ruleVersion}</span>
          </div>
          <div style={{ display: 'grid', gap: 10 }}>
            {(matchResult.matches || []).map((m: any, idx: number) => (
              <div key={m.candidateId} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 14, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                <div>
                  <strong>#{idx + 1} · {m.name}</strong>
                  <div style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 3 }}>
                    {m.location || 'Location flexible'} {m.strengths?.[0] ? `· ${m.strengths[0]}` : ''}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span className="salary-pill">{m.totalScore}% ({m.band})</span>
                  <span className="badge">{m.hardEligible ? 'Eligible' : 'Review Required'}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
