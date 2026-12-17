'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  FileText,
  MapPin,
  Save,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { authFetch, fetchFilters, getStoredToken } from '@/lib/api';

export default function CandidatePortalPage() {
  const [tokenReady, setTokenReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<any>(null);
  const [filters, setFilters] = useState<any>({ educations: [], experiences: [], skills: [], genders: [] });
  const [recs, setRecs] = useState<any[]>([]);
  const [recsLoading, setRecsLoading] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    dob: '',
    genderId: '',
    locationName: '',
    educationId: '',
    experienceId: '',
    expectedSalary: '',
    jobType: 'Full-time',
    skillIds: [] as number[],
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  async function loadDashboard() {
    setLoading(true);
    setError('');
    try {
      const [meRes, filterRes] = await Promise.all([authFetch('/candidates/me'), fetchFilters()]);
      setMe(meRes);
      setFilters(filterRes);
      setForm({
        name: meRes.profile?.name || meRes.user?.name || '',
        email: meRes.profile?.email || meRes.user?.email || '',
        dob: meRes.profile?.dob ? String(meRes.profile.dob).slice(0, 10) : '',
        genderId: meRes.profile?.gender_id ? String(meRes.profile.gender_id) : '',
        locationName: meRes.profile?.location_name || '',
        educationId: meRes.profile?.education_id ? String(meRes.profile.education_id) : '',
        experienceId: meRes.profile?.experience_id ? String(meRes.profile.experience_id) : '',
        expectedSalary: meRes.profile?.expected_salary ? String(meRes.profile.expected_salary) : '',
        jobType: meRes.profile?.job_type || 'Full-time',
        skillIds: (meRes.skills || []).map((s: any) => Number(s.id)),
      });

      if (meRes.profile) {
        setRecsLoading(true);
        authFetch('/candidates/recommended-jobs?limit=6')
          .then((r) => setRecs(r.recommendations || []))
          .catch(() => setRecs([]))
          .finally(() => setRecsLoading(false));
      }
    } catch (err: any) {
      setError(err.message || 'Unable to load candidate portal');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const hasToken = Boolean(getStoredToken());
    setTokenReady(hasToken);
    if (hasToken) {
      loadDashboard();
    } else {
      setLoading(false);
    }
  }, []);

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    setError('');
    try {
      await authFetch('/candidates/me', {
        method: 'PATCH',
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          dob: form.dob || undefined,
          genderId: form.genderId ? Number(form.genderId) : undefined,
          locationName: form.locationName,
          educationId: form.educationId ? Number(form.educationId) : undefined,
          experienceId: form.experienceId ? Number(form.experienceId) : undefined,
          expectedSalary: form.expectedSalary ? Number(form.expectedSalary) : undefined,
          jobType: form.jobType,
          skillIds: form.skillIds,
        }),
      });
      setMsg('Candidate profile updated! AI job recommendations refreshed.');
      await loadDashboard();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (!tokenReady) {
    return (
      <main className="container" style={{ paddingTop: 48, maxWidth: 640 }}>
        <div className="card" style={{ padding: 32, textAlign: 'center' }}>
          <h1 style={{ marginTop: 0 }}>Candidate Dashboard</h1>
          <p style={{ color: 'var(--muted)' }}>
            Sign in with your mobile OTP to complete your profile, get AI-recommended jobs, build your CV, and track applications.
          </p>
          <Link href="/login" className="btn btn-primary">
            Sign In With OTP <ArrowRight size={15} />
          </Link>
        </div>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="container" style={{ paddingTop: 40 }}>
        <div className="card" style={{ padding: 30 }}>Loading candidate workspace...</div>
      </main>
    );
  }

  return (
    <main className="container" style={{ paddingTop: 32, display: 'grid', gap: 22 }}>
      <section className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
        <div style={{ flex: '1 1 380px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
            <span className="badge"><UserCheck size={13} /> Candidate Workspace</span>
            <span className="badge" style={{ background: 'var(--teal-soft)', color: '#0f766e' }}>
              Profile {me?.profileCompleteness ?? 0}% Complete
            </span>
          </div>
          <h1 style={{ margin: '0 0 6px', fontSize: 26 }}>Welcome, {me?.user?.name || 'Job Seeker'}</h1>
          <div className="progress-track-light" style={{ maxWidth: 420 }}>
            <div className="progress-fill-light" style={{ width: `${me?.profileCompleteness ?? 0}%` }} />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link href="/cv-builder" className="btn btn-primary">
            <FileText size={15} /> 6-Step AI CV Builder
          </Link>
          <Link href="/jobs" className="btn btn-outline">
            <Briefcase size={15} /> Browse Jobs
          </Link>
        </div>
      </section>

      {error && (
        <div style={{ background: '#fee2e2', color: '#b91c1c', padding: 12, borderRadius: 12, fontSize: 13.5 }}>{error}</div>
      )}
      {msg && (
        <div style={{ background: '#dcfce7', color: '#166534', padding: 12, borderRadius: 12, fontSize: 13.5 }}>{msg}</div>
      )}

      <div className="portal-grid">
        {/* Profile Form (§3.2) */}
        <form id="profile" onSubmit={handleSaveProfile} className="card" style={{ display: 'grid', gap: 12, scrollMarginTop: 92 }}>
          <h2 style={{ margin: 0, fontSize: 19 }}>Personal &amp; Career Information</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <input className="input" placeholder="Full Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <input className="input" type="email" placeholder="Email Address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <input className="input" type="date" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} />
            <select className="select" value={form.genderId} onChange={(e) => setForm({ ...form, genderId: e.target.value })}>
              <option value="">Select Gender</option>
              {(filters.genders || []).map((g: any) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
            <input className="input" placeholder="City / District *" value={form.locationName} onChange={(e) => setForm({ ...form, locationName: e.target.value })} required />
            <input className="input" type="number" placeholder="Expected Annual Salary (₹)" value={form.expectedSalary} onChange={(e) => setForm({ ...form, expectedSalary: e.target.value })} />
            <select className="select" value={form.educationId} onChange={(e) => setForm({ ...form, educationId: e.target.value })}>
              <option value="">Highest Qualification</option>
              {(filters.educations || []).map((ed: any) => (
                <option key={ed.id} value={ed.id}>{ed.name}</option>
              ))}
            </select>
            <select className="select" value={form.experienceId} onChange={(e) => setForm({ ...form, experienceId: e.target.value })}>
              <option value="">Experience Level</option>
              {(filters.experiences || []).map((ex: any) => (
                <option key={ex.id} value={ex.id}>{ex.name}</option>
              ))}
            </select>
          </div>

          <select className="select" value={form.jobType} onChange={(e) => setForm({ ...form, jobType: e.target.value })}>
            <option value="Full-time">Full-time</option>
            <option value="Part-time">Part-time</option>
            <option value="Remote">Remote</option>
            <option value="Contract">Contract</option>
            <option value="Internship">Internship</option>
          </select>

          <div>
            <label style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--muted)', display: 'block', marginBottom: 6 }}>
              Key Skills (select matching skills for AI recommendations)
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, maxHeight: 130, overflowY: 'auto', padding: 8, border: '1px solid var(--border)', borderRadius: 10 }}>
              {(filters.skills || []).slice(0, 35).map((s: any) => {
                const active = form.skillIds.includes(Number(s.id));
                return (
                  <button
                    key={s.id}
                    type="button"
                    className="badge"
                    style={{
                      cursor: 'pointer',
                      border: 'none',
                      background: active ? '#632e75' : 'var(--surface-muted)',
                      color: active ? '#ffffff' : 'var(--primary)',
                    }}
                    onClick={() =>
                      setForm({
                        ...form,
                        skillIds: active
                          ? form.skillIds.filter((id) => id !== Number(s.id))
                          : [...form.skillIds, Number(s.id)],
                      })
                    }
                  >
                    {s.name}
                  </button>
                );
              })}
            </div>
          </div>

          <button className="btn btn-primary" type="submit" disabled={saving}>
            <Save size={15} /> {saving ? 'Saving Profile...' : 'Save & Refresh AI Matches'}
          </button>
        </form>

        {/* AI Recommended Jobs (§3.5) */}
        <div className="card" style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ margin: 0, fontSize: 19, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={17} color="#632e75" /> AI Recommended Jobs
            </h2>
            <Link href="/jobs" style={{ fontSize: 13, fontWeight: 600, color: '#30829b' }}>All Jobs →</Link>
          </div>

          {!me?.profile ? (
            <p style={{ margin: 0, color: 'var(--muted)', fontSize: 13.5 }}>
              Save your personal information on the left to unlock live 6-factor AI job recommendations.
            </p>
          ) : recsLoading ? (
            <p style={{ margin: 0, color: 'var(--muted)', fontSize: 13.5 }}>Scoring openings with Python AI service...</p>
          ) : recs.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--muted)', fontSize: 13.5 }}>No scored recommendations available right now.</p>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {recs.map((r: any) => (
                <Link
                  key={r.jobId}
                  href={`/jobs/${r.jobId}`}
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 12,
                    padding: '12px 14px',
                    display: 'grid',
                    gap: 4,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: 14.5 }}>{r.jobRole}</strong>
                    <span className="salary-pill">{r.totalScore}% ({r.band})</span>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                    {r.companyName} · <MapPin size={12} /> {r.location || 'India'}
                  </div>
                  {(r.strengths?.[0] || r.gaps?.[0]) && (
                    <div style={{ fontSize: 12, color: r.strengths?.[0] ? '#0f766e' : 'var(--muted)' }}>
                      {r.strengths?.[0] || r.gaps?.[0]}
                    </div>
                  )}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Saved CVs + Application Status Tracker (§3.4 & §3.6) */}
      <div className="portal-grid">
        <section id="applied-jobs" className="card" style={{ display: 'grid', gap: 12, scrollMarginTop: 92 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>My Application &amp; Recruitment History ({me?.applications?.length || 0})</h2>
          </div>
          {!me?.applications || me.applications.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--muted)', fontSize: 13.5 }}>
              You haven&apos;t applied to any jobs yet. <Link href="/jobs" style={{ color: 'var(--primary)', fontWeight: 600 }}>Explore jobs →</Link>
            </p>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {me.applications.map((app: any) => (
                <Link
                  key={app.id}
                  href={`/jobs/${app.job_id}`}
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 12,
                    padding: '12px 14px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <div>
                    <strong style={{ fontSize: 14.5 }}>{app.job_role}</strong>
                    <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                      {app.company_name || 'Verified Employer'} · {app.vacancy_location_name || 'India'}
                    </div>
                  </div>
                  <span className="badge" style={{ background: 'var(--teal-soft)', color: '#0f766e' }}>
                    <CheckCircle2 size={12} /> {app.application_stage}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section id="my-cvs" className="card" style={{ display: 'grid', gap: 12, scrollMarginTop: 92 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>My Generated CVs ({me?.generatedCvs?.length || 0})</h2>
            <Link href="/cv-builder" style={{ fontSize: 13, fontWeight: 600, color: 'var(--primary)' }}>+ Create New CV</Link>
          </div>
          {!me?.generatedCvs || me.generatedCvs.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--muted)', fontSize: 13.5 }}>
              No AI CVs saved yet. Launch the 6-Step AI CV Builder to generate and export one!
            </p>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {me.generatedCvs.map((cv: any) => (
                <div key={cv.id} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: '12px 14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>{cv.title || `CV v${cv.version}`}</strong>
                    <span className="badge">{cv.is_active ? 'Active' : `v${cv.version}`}</span>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 4 }}>
                    Template: {cv.template_key}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
