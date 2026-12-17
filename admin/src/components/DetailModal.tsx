import { useEffect, useState } from 'react';
import {
  Ban,
  Briefcase,
  Building2,
  CheckCircle2,
  ExternalLink,
  FileText,
  PauseCircle,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../api';
import { ConfirmActionModal, ConfirmState } from './ConfirmActionModal';

interface DetailModalProps {
  type: 'employer' | 'job' | 'candidate';
  item: any;
  onClose: () => void;
  onUpdateStatus: (status: string, reason?: string) => Promise<void>;
}

function formatStatus(s?: string | null) {
  if (!s) return 'Unknown';
  return String(s).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function badgeCls(status?: string | null) {
  const s = String(status || '').toLowerCase();
  if (s === 'active') return 'badge badge-active';
  if (s.includes('pending') || s === 'suspended') return 'badge badge-pending';
  if (s === 'blocked' || s === 'rejected' || s === 'cancelled') return 'badge badge-danger';
  return 'badge badge-neutral';
}

function entityInitials(text?: string) {
  return (text || 'SB')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function formatDate(d?: string | null) {
  if (!d) return '—';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return String(d);
  return dt.toLocaleDateString([], { year: 'numeric', month: 'short', day: '2-digit' });
}

function formatCurrency(val?: any) {
  if (val === null || val === undefined || val === '') return '—';
  const num = Number(val);
  return Number.isNaN(num) ? String(val) : `₹ ${num.toLocaleString()}`;
}

export function DetailModal({ type, item, onClose, onUpdateStatus }: DetailModalProps) {
  const [detail, setDetail] = useState<any>(item);
  const [loadingDetail, setLoadingDetail] = useState(true);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState('');

  async function loadFullDetail() {
    setLoadingDetail(true);
    try {
      const path =
        type === 'employer'
          ? `/admin/employers/${item.id}`
          : type === 'job'
            ? `/admin/jobs/${item.id}`
            : `/admin/candidates/${item.id}`;
      const full = await apiFetch(path);
      setDetail(full);
    } catch {
      setDetail(item);
    } finally {
      setLoadingDetail(false);
    }
  }

  useEffect(() => {
    setDetail(item);
    loadFullDetail();
  }, [type, item.id, item.status]);

  useEffect(() => {
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (confirmState && !confirmBusy) {
          setConfirmState(null);
        } else if (!confirmBusy) {
          onClose();
        }
      }
    }
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [confirmState, confirmBusy, onClose]);

  const docs =
    type === 'employer'
      ? [detail.docuement_1, detail.docuement_2, detail.docuement_3, detail.docuement_4].filter(Boolean)
      : [];

  const title =
    type === 'employer'
      ? detail.company_name || detail.contact_name || `Employer #${detail.id}`
      : type === 'job'
        ? detail.job_role || `Job #${detail.id}`
        : detail.name || `Candidate #${detail.id}`;

  const status = String(detail.status || '').toLowerCase();
  const isPending = status.includes('pending') || status === 'employer_not_verified';
  const approveLabel =
    type === 'candidate'
      ? 'Activate'
      : status === 'blocked' || status === 'rejected' || status === 'suspended'
        ? 'Restore'
        : 'Approve';

  const Icon = type === 'employer' ? Building2 : type === 'job' ? Briefcase : Users;

  const contactPrefs = [
    detail.preferred_contact_is_whatsapp ? 'WhatsApp' : null,
    detail.preferred_contact_is_call ? 'Phone Call' : null,
    detail.preferred_contact_is_in_app_chat ? 'In-App Chat' : null,
  ].filter(Boolean);

  function askConfirm(nextStatus: string) {
    setConfirmError('');
    const labelMap: Record<
      string,
      { badge: string; title: string; desc: string; btn: string; tone: ConfirmState['tone']; withReason: boolean }
    > = {
      active: {
        badge: `${approveLabel.toUpperCase()} ${type.toUpperCase()}`,
        title: `${approveLabel} "${title}"?`,
        desc: `Set ${type} #${detail.id} ("${title}") to Active status so it is live and accessible on the platform.`,
        btn: `Confirm ${approveLabel}`,
        tone: 'success',
        withReason: false,
      },
      suspended: {
        badge: `SUSPEND ${type.toUpperCase()}`,
        title: `Suspend "${title}"?`,
        desc: `Suspending temporarily pauses "${title}" until an administrator reactivates it.`,
        btn: 'Confirm Suspend',
        tone: 'warn',
        withReason: true,
      },
      blocked: {
        badge: `BLOCK ${type.toUpperCase()}`,
        title: `Block "${title}"?`,
        desc: `Blocking immediately restricts platform visibility and access for "${title}".`,
        btn: 'Confirm Block',
        tone: 'danger',
        withReason: true,
      },
      rejected: {
        badge: `REJECT ${type.toUpperCase()}`,
        title: `Reject "${title}"?`,
        desc: `Rejecting declines this ${type} review submission and logs the moderation note in the audit trail.`,
        btn: 'Confirm Reject',
        tone: 'danger',
        withReason: true,
      },
    };

    const cfg = labelMap[nextStatus];
    if (!cfg) return;

    setConfirmState({
      badge: cfg.badge,
      title: cfg.title,
      description: cfg.desc,
      confirmLabel: cfg.btn,
      tone: cfg.tone,
      withReason: cfg.withReason,
      initialReason: detail.blocked_reason || '',
      reasonPlaceholder: `Optional reason for ${nextStatus}...`,
      onConfirm: async (reason) => {
        await onUpdateStatus(nextStatus, reason);
        await loadFullDetail();
      },
    });
  }

  async function runConfirmed(reason?: string) {
    if (!confirmState) return;
    setConfirmBusy(true);
    setConfirmError('');
    try {
      await confirmState.onConfirm(reason);
      setConfirmState(null);
    } catch (err: any) {
      setConfirmError(err?.message || 'Action failed');
    } finally {
      setConfirmBusy(false);
    }
  }

  return (
    <>
      <div className="drawer-backdrop" onClick={() => !confirmBusy && onClose()}>
        <aside className="drawer-panel" onClick={(e) => e.stopPropagation()} aria-label={`${type} details drawer`}>
          <div className="drawer-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div className="modern-list-avatar">
                {type === 'job' ? <Icon size={18} /> : entityInitials(title)}
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, flexWrap: 'wrap' }}>
                  <span className="badge badge-indigo">
                    {type.toUpperCase()} #{detail.id}
                  </span>
                  {detail.unique_id && <span className="badge badge-neutral">UID: {detail.unique_id}</span>}
                  <span className={badgeCls(detail.status)}>
                    <span className="status-dot-sm" />
                    {formatStatus(detail.status)}
                  </span>
                </div>
                <h3 style={{ margin: 0 }}>{title}</h3>
              </div>
            </div>
            <button className="btn btn-outline btn-sm" onClick={onClose} aria-label="Close drawer">
              <X size={15} />
            </button>
          </div>

          <div className="drawer-body">
            {loadingDetail && (
              <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>Loading complete profile details...</div>
            )}

            {/* EMPLOYER FULL DETAILS */}
            {type === 'employer' && (
              <>
                <div className="detail-item">
                  <small>Business &amp; Verification Overview</small>
                  <div className="detail-grid" style={{ marginTop: 10, marginBottom: 0 }}>
                    <div><small style={{ color: 'var(--muted)' }}>Company Name</small><div><strong>{detail.company_name || '—'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Industry</small><div><strong>{detail.industry_name || '—'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Contact Person</small><div><strong>{detail.contact_name || '—'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Contact Mobile</small><div><strong>{detail.country_code ? `+${detail.country_code} ` : ''}{detail.contact_mobile || '—'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Company Email</small><div><strong>{detail.company_email || '—'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Account Email</small><div><strong>{detail.contact_email || '—'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Empaneled</small><div><strong>{detail.is_empaneled ? 'Yes' : 'No'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Recruitment Agency</small><div><strong>{detail.is_recruitment_agency ? 'Yes' : 'No'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Approved By / Date</small><div><strong>{detail.approved_by_name ? `${detail.approved_by_name} · ` : ''}{formatDate(detail.approved_date)}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>User Account Status</small><div><strong>{formatStatus(detail.user_status)}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Profile Visibility</small><div><strong>{detail.hide_profile ? 'Hidden' : 'Visible'} · Subscription: {detail.enable_subscription ? 'Enabled' : 'Disabled'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Created / Updated</small><div><strong>{formatDate(detail.created_at)} / {formatDate(detail.updated_at)}</strong></div></div>
                  </div>
                </div>

                <div className="detail-item">
                  <small>Full Address &amp; Contact Preferences</small>
                  <div className="detail-grid" style={{ marginTop: 10, marginBottom: 0 }}>
                    <div><small style={{ color: 'var(--muted)' }}>Location</small><div><strong>{detail.location_name || [detail.district, detail.state].filter(Boolean).join(', ') || '—'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Street / Landmark</small><div><strong>{[detail.street, detail.land_mark].filter(Boolean).join(', ') || '—'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Post / District / PIN</small><div><strong>{[detail.post, detail.district, detail.pin].filter(Boolean).join(', ') || '—'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Preferred Contact</small><div><strong>{contactPrefs.length > 0 ? contactPrefs.join(', ') : '—'}{detail.dnd_enable ? ' (DND On)' : ''}</strong></div></div>
                  </div>
                  {detail.location_info && (
                    <div style={{ marginTop: 8, fontSize: 12.5, color: 'var(--muted)' }}>{detail.location_info}</div>
                  )}
                </div>

                {detail.activePlan && (
                  <div className="detail-item">
                    <small>Subscription Plan</small>
                    <div className="detail-grid" style={{ marginTop: 8, marginBottom: 0 }}>
                      <div><small style={{ color: 'var(--muted)' }}>Plan</small><div><strong>{detail.activePlan.plan_name || 'Plan'} ({formatCurrency(detail.activePlan.amount)})</strong></div></div>
                      <div><small style={{ color: 'var(--muted)' }}>Validity / Expiry</small><div><strong>{detail.activePlan.plan_validity || '—'} · Exp: {formatDate(detail.activePlan.expiry_date)}</strong></div></div>
                    </div>
                  </div>
                )}

                <div className="detail-item">
                  <small>Verification Documents ({docs.length + (detail.documents?.length || 0)})</small>
                  {docs.length === 0 && (!detail.documents || detail.documents.length === 0) ? (
                    <p style={{ fontSize: 13, color: 'var(--muted)', margin: '8px 0 0' }}>
                      No verification documents uploaded for this employer.
                    </p>
                  ) : (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                      {docs.map((doc: string, idx: number) => (
                        <span key={`doc-${idx}`} className="badge badge-indigo">
                          <FileText size={12} /> Document {idx + 1}: {doc}
                        </span>
                      ))}
                      {(detail.documents || []).map((ud: any) =>
                        ud.s3_url ? (
                          <a
                            key={`ud-${ud.id}`}
                            href={ud.s3_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="badge badge-indigo"
                            style={{ textDecoration: 'none' }}
                          >
                            <FileText size={12} /> {ud.document || `File #${ud.id}`} <ExternalLink size={11} />
                          </a>
                        ) : (
                          <span key={`ud-${ud.id}`} className="badge badge-neutral">
                            <FileText size={12} /> {ud.document || ud.path || `File #${ud.id}`}
                          </span>
                        ),
                      )}
                    </div>
                  )}
                </div>

                {detail.recentJobs && detail.recentJobs.length > 0 && (
                  <div className="detail-item">
                    <small>Posted Jobs ({detail.totalJobs ?? detail.recentJobs.length})</small>
                    <div style={{ display: 'grid', gap: 6, marginTop: 8 }}>
                      {detail.recentJobs.map((j: any) => (
                        <div key={j.id} className="plan-row" style={{ padding: '8px 10px' }}>
                          <div>
                            <strong style={{ fontSize: 12.5 }}>{j.job_role}</strong>
                            <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                              #{j.id} · {j.vacancy_location_name || '—'} · {formatCurrency(j.annual_salary)}
                            </div>
                          </div>
                          <span className={badgeCls(j.status)}>{formatStatus(j.status)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {(detail.blocked_reason || (detail.remarks && detail.remarks.length > 0)) && (
                  <div className="detail-item">
                    <small>Moderation Reason &amp; Remarks</small>
                    {detail.blocked_reason && (
                      <p style={{ margin: '6px 0 0', fontSize: 13 }}>
                        <strong>Reason:</strong> {detail.blocked_reason}
                      </p>
                    )}
                    {(detail.remarks || []).map((rm: any) => (
                      <div key={rm.id} style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 6 }}>
                        • {rm.remark} ({rm.created_by_name || 'Admin'}, {formatDate(rm.created_at)})
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {/* JOB FULL DETAILS */}
            {type === 'job' && (
              <>
                <div className="detail-item">
                  <small>Job &amp; Compensation Overview</small>
                  <div className="detail-grid" style={{ marginTop: 10, marginBottom: 0 }}>
                    <div><small style={{ color: 'var(--muted)' }}>Company</small><div><strong>{detail.company_name || '—'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Industry</small><div><strong>{detail.industry_name || '—'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Employer Contact</small><div><strong>{detail.contact_name || '—'} {detail.contact_mobile ? `(${detail.contact_mobile})` : ''}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Employer Status</small><div><strong>{formatStatus(detail.employer_status)} {detail.is_empaneled ? '· Empaneled' : ''}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Annual Salary</small><div><strong>{formatCurrency(detail.annual_salary)} {detail.salary_options ? `(${detail.salary_options})` : ''}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Monthly Incentive</small><div><strong>{formatCurrency(detail.monthly_incentive)}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Job Type</small><div><strong>{detail.job_type || '—'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Vacancies</small><div><strong>{detail.no_of_vacancy || 1} openings</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Visibility &amp; Type</small><div><strong>{detail.hide_job ? 'Visible' : 'Hidden'} · {detail.is_paid_job ? 'Paid Job' : 'Free Listing'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Expires On / Approved</small><div><strong>{formatDate(detail.expire_on)} / {formatDate(detail.approved_date)}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Posted / Updated</small><div><strong>{formatDate(detail.created_at)} / {formatDate(detail.updated_at)}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Last Reviewed By</small><div><strong>{detail.updated_by_name || '—'}</strong></div></div>
                  </div>
                </div>

                {detail.pipeline && (
                  <div className="detail-item">
                    <small>Applicant Pipeline Stats</small>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                      <span className="badge badge-indigo">Applied: {detail.pipeline.applied}</span>
                      <span className="badge badge-pending">Shortlisted: {detail.pipeline.shortlisted}</span>
                      <span className="badge badge-active">Selected: {detail.pipeline.selected}</span>
                      {detail.candidate_selected_status && (
                        <span className="badge badge-neutral">Status: {detail.candidate_selected_status}</span>
                      )}
                    </div>
                  </div>
                )}

                {detail.appliedCandidates && detail.appliedCandidates.length > 0 && (
                  <div className="detail-item">
                    <small>Applied Candidates ({detail.appliedCandidates.length})</small>
                    <div style={{ display: 'grid', gap: 6, marginTop: 8 }}>
                      {detail.appliedCandidates.map((cand: any) => (
                        <div key={cand.id} className="plan-row" style={{ padding: '8px 10px' }}>
                          <div>
                            <strong style={{ fontSize: 12.5 }}>{cand.name}</strong>
                            <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                              {cand.mobile || '—'} · {cand.location_name || '—'} · {[cand.education_name, cand.experience_name].filter(Boolean).join(' · ') || 'Profile'}
                            </div>
                          </div>
                          <div style={{ display: 'grid', justifyItems: 'end', gap: 3 }}>
                            <span className={cand.application_stage === 'Selected' ? 'badge badge-active' : cand.application_stage === 'Shortlisted' ? 'badge badge-pending' : 'badge badge-indigo'}>
                              {cand.application_stage}
                            </span>
                            <small style={{ fontSize: 10.5, color: 'var(--muted)' }}>{formatDate(cand.applied_at)}</small>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="detail-item">
                  <small>Location &amp; Candidate Criteria</small>
                  <div className="detail-grid" style={{ marginTop: 10, marginBottom: 0 }}>
                    <div><small style={{ color: 'var(--muted)' }}>Vacancy Location</small><div><strong>{detail.vacancy_location_name || [detail.district, detail.state].filter(Boolean).join(', ') || '—'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Education Required</small><div><strong>{detail.education_name || 'Any'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Preferred Age</small><div><strong>{detail.preferred_age_from || detail.preferred_age_to ? `${detail.preferred_age_from || '18'} – ${detail.preferred_age_to || '60'} yrs` : 'Any'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Marital Status Pref</small><div><strong>{detail.marital_status_name || 'Any'}</strong></div></div>
                  </div>
                  {detail.vacancy_location_info && (
                    <div style={{ marginTop: 8, fontSize: 12.5, color: 'var(--muted)' }}>{detail.vacancy_location_info}</div>
                  )}
                </div>

                <div className="detail-item">
                  <small>Required Skills, Languages &amp; Licenses</small>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                    {(detail.requiredSkills || []).map((s: string) => (
                      <span key={`sk-${s}`} className="badge badge-indigo">{s}</span>
                    ))}
                    {(detail.requiredLanguages || []).map((l: string) => (
                      <span key={`lg-${l}`} className="badge badge-neutral">Lang: {l}</span>
                    ))}
                    {(detail.requiredLicenses || []).map((dl: string) => (
                      <span key={`dl-${dl}`} className="badge badge-active">License: {dl}</span>
                    ))}
                    {!(detail.requiredSkills?.length || detail.requiredLanguages?.length || detail.requiredLicenses?.length) && (
                      <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>No specific skill/language tags attached.</span>
                    )}
                  </div>
                </div>

                {(detail.job_description || detail.companies_description) && (
                  <div className="detail-item">
                    <small>Descriptions</small>
                    {detail.job_description && (
                      <p style={{ margin: '8px 0 0', fontSize: 13, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>
                        <strong>Job Role:</strong> {detail.job_description}
                      </p>
                    )}
                    {detail.companies_description && (
                      <p style={{ margin: '8px 0 0', fontSize: 12.5, lineHeight: 1.5, color: 'var(--muted)', whiteSpace: 'pre-wrap' }}>
                        <strong>About Company:</strong> {detail.companies_description}
                      </p>
                    )}
                  </div>
                )}

                {detail.remarks && detail.remarks.length > 0 && (
                  <div className="detail-item">
                    <small>Job Moderation Remarks ({detail.remarks.length})</small>
                    {detail.remarks.map((rm: any) => (
                      <div key={rm.id} style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 6 }}>
                        • {rm.remark} ({rm.created_by_name || 'Admin'}, {formatDate(rm.created_at)})
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {/* CANDIDATE FULL DETAILS */}
            {type === 'candidate' && (
              <>
                <div className="detail-item">
                  <small>Personal &amp; Contact Profile</small>
                  <div className="detail-grid" style={{ marginTop: 10, marginBottom: 0 }}>
                    <div><small style={{ color: 'var(--muted)' }}>Full Name</small><div><strong>{detail.name || '—'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Mobile</small><div><strong>{detail.country_code ? `+${detail.country_code} ` : ''}{detail.mobile || '—'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Email Address</small><div><strong>{detail.email || '—'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Gender / Age</small><div><strong>{[detail.gender_name, detail.age ? `${detail.age} yrs` : null].filter(Boolean).join(' · ') || '—'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Date of Birth</small><div><strong>{formatDate(detail.dob)}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Marital Status</small><div><strong>{detail.marital_status_name || '—'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Location</small><div><strong>{detail.location_name || '—'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Preferred Contact</small><div><strong>{contactPrefs.length > 0 ? contactPrefs.join(', ') : '—'}{detail.dnd_enable ? ' (DND On)' : ''}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Membership &amp; Visibility</small><div><strong>{detail.is_pro ? 'Pro Member' : 'Standard'} · {detail.hide_profile ? 'Hidden' : 'Visible'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Registered / Approved</small><div><strong>{formatDate(detail.created_at)} / {formatDate(detail.approved_date)}</strong></div></div>
                  </div>
                  {detail.location_info && (
                    <div style={{ marginTop: 8, fontSize: 12.5, color: 'var(--muted)' }}>{detail.location_info}</div>
                  )}
                </div>

                <div className="detail-item">
                  <small>Career, Education &amp; Compensation</small>
                  <div className="detail-grid" style={{ marginTop: 10, marginBottom: 0 }}>
                    <div><small style={{ color: 'var(--muted)' }}>Present Job Role</small><div><strong>{detail.present_job_role || '—'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Preferred Job Role</small><div><strong>{detail.preferred_job_role || '—'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Education</small><div><strong>{detail.education_name || '—'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Total Experience</small><div><strong>{detail.experience_name || '—'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Present Company</small><div><strong>{detail.present_companies_name || '—'} {detail.present_company_experience_name ? `(${detail.present_company_experience_name})` : ''}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Preferred Job Type</small><div><strong>{detail.job_type || '—'}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Present Salary</small><div><strong>{formatCurrency(detail.annual_present_salary)}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Expected Salary</small><div><strong>{formatCurrency(detail.expected_salary)} {detail.expected_salary_options ? `(${detail.expected_salary_options})` : ''}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Monthly Incentive</small><div><strong>{formatCurrency(detail.monthly_incentive)}</strong></div></div>
                    <div><small style={{ color: 'var(--muted)' }}>Availability / Notice</small><div><strong>{detail.join_within_name || '—'}</strong></div></div>
                  </div>
                </div>

                <div className="detail-item">
                  <small>Skills, Languages &amp; Licenses</small>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                    {(detail.skills || []).map((s: string) => (
                      <span key={`sk-${s}`} className="badge badge-indigo">{s}</span>
                    ))}
                    {(detail.languages || []).map((l: string) => (
                      <span key={`lg-${l}`} className="badge badge-neutral">Lang: {l}</span>
                    ))}
                    {(detail.licenses || []).map((dl: string) => (
                      <span key={`dl-${dl}`} className="badge badge-active">License: {dl}</span>
                    ))}
                    {!(detail.skills?.length || detail.languages?.length || detail.licenses?.length) && (
                      <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>No skills or language tags listed.</span>
                    )}
                  </div>
                </div>

                {detail.pipeline && (
                  <div className="detail-item">
                    <small>Applications &amp; Hiring Activity</small>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                      <span className="badge badge-indigo">Applied Jobs: {detail.pipeline.applied}</span>
                      <span className="badge badge-pending">Shortlisted: {detail.pipeline.shortlisted}</span>
                      <span className="badge badge-active">Selected / Offers: {detail.pipeline.selected}</span>
                    </div>
                  </div>
                )}

                {detail.appliedJobs && detail.appliedJobs.length > 0 && (
                  <div className="detail-item">
                    <small>Applied Jobs History ({detail.appliedJobs.length})</small>
                    <div style={{ display: 'grid', gap: 6, marginTop: 8 }}>
                      {detail.appliedJobs.map((aj: any) => (
                        <div key={aj.id} className="plan-row" style={{ padding: '8px 10px' }}>
                          <div>
                            <strong style={{ fontSize: 12.5 }}>{aj.job_role || `Job #${aj.job_id}`}</strong>
                            <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                              #{aj.job_id} · {aj.company_name || 'Employer'} · {aj.vacancy_location_name || '—'} · {formatCurrency(aj.annual_salary)}
                            </div>
                          </div>
                          <div style={{ display: 'grid', justifyItems: 'end', gap: 3 }}>
                            <span className={aj.application_stage === 'Selected' ? 'badge badge-active' : aj.application_stage === 'Shortlisted' ? 'badge badge-pending' : 'badge badge-indigo'}>
                              {aj.application_stage}
                            </span>
                            <small style={{ fontSize: 10.5, color: 'var(--muted)' }}>{formatDate(aj.applied_at)}</small>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {((detail.generatedCvs && detail.generatedCvs.length > 0) ||
                  (detail.documents && detail.documents.length > 0) ||
                  detail.id_proof) && (
                  <div className="detail-item">
                    <small>
                      CV / Resume &amp; Documents (
                      {(detail.generatedCvs?.length || 0) + (detail.documents?.length || 0) + (detail.id_proof ? 1 : 0)})
                    </small>

                    {detail.generatedCvs && detail.generatedCvs.length > 0 && (
                      <div style={{ display: 'grid', gap: 6, marginTop: 8 }}>
                        {detail.generatedCvs.map((cv: any) => (
                          <div key={`cv-${cv.id}`} className="plan-row" style={{ padding: '8px 10px' }}>
                            <div>
                              <strong style={{ fontSize: 12.5 }}>
                                {cv.title || `Generated CV v${cv.version}`}
                              </strong>
                              <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                                Template: {cv.template_key} · Version {cv.version} · {formatDate(cv.created_at)}
                              </div>
                              {cv.summary_text && (
                                <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 3 }}>
                                  {String(cv.summary_text).slice(0, 120)}
                                </div>
                              )}
                            </div>
                            <span className={cv.is_active ? 'badge badge-active' : 'badge badge-neutral'}>
                              {cv.is_active ? 'Active CV' : 'Archived'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {(detail.id_proof || (detail.documents && detail.documents.length > 0)) && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                        {detail.id_proof && (
                          <span className="badge badge-indigo">
                            <FileText size={12} /> ID Proof: {detail.id_proof}
                          </span>
                        )}
                        {(detail.documents || []).map((ud: any) =>
                          ud.s3_url ? (
                            <a
                              key={`doc-${ud.id}`}
                              href={ud.s3_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="badge badge-indigo"
                              style={{ textDecoration: 'none' }}
                            >
                              <FileText size={12} /> {ud.document || `Resume / Document #${ud.id}`} <ExternalLink size={11} />
                            </a>
                          ) : (
                            <span key={`doc-${ud.id}`} className="badge badge-neutral">
                              <FileText size={12} /> {ud.document || ud.path || `Document #${ud.id}`}
                            </span>
                          ),
                        )}
                      </div>
                    )}
                  </div>
                )}

                {detail.activePlan && (
                  <div className="detail-item">
                    <small>Subscription Plan</small>
                    <div className="detail-grid" style={{ marginTop: 8, marginBottom: 0 }}>
                      <div><small style={{ color: 'var(--muted)' }}>Plan</small><div><strong>{detail.activePlan.plan_name || 'Plan'} ({formatCurrency(detail.activePlan.amount)})</strong></div></div>
                      <div><small style={{ color: 'var(--muted)' }}>Validity / Expiry</small><div><strong>{detail.activePlan.plan_validity || '—'} · Exp: {formatDate(detail.activePlan.expiry_date)}</strong></div></div>
                    </div>
                  </div>
                )}

                {(detail.blocked_reason || (detail.remarks && detail.remarks.length > 0)) && (
                  <div className="detail-item">
                    <small>Moderation Reason &amp; Remarks</small>
                    {detail.blocked_reason && (
                      <p style={{ margin: '6px 0 0', fontSize: 13 }}>
                        <strong>Reason:</strong> {detail.blocked_reason}
                      </p>
                    )}
                    {(detail.remarks || []).map((rm: any) => (
                      <div key={rm.id} style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 6 }}>
                        • {rm.remark} ({rm.created_by_name || 'Admin'}, {formatDate(rm.created_at)})
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="drawer-footer">
            <button className="btn btn-outline btn-sm" onClick={onClose}>Close</button>
            {status !== 'active' && (
              <button className="btn btn-success btn-sm" onClick={() => askConfirm('active')}>
                <CheckCircle2 size={13} /> {approveLabel}
              </button>
            )}
            {isPending && (
              <button className="btn btn-danger btn-sm" onClick={() => askConfirm('rejected')}>
                <XCircle size={13} /> Reject
              </button>
            )}
            {status === 'active' && (
              <>
                <button className="btn btn-warn btn-sm" onClick={() => askConfirm('suspended')}>
                  <PauseCircle size={13} /> Suspend
                </button>
                <button className="btn btn-danger btn-sm" onClick={() => askConfirm('blocked')}>
                  <Ban size={13} /> Block
                </button>
              </>
            )}
          </div>
        </aside>
      </div>

      <ConfirmActionModal
        state={confirmState}
        busy={confirmBusy}
        error={confirmError}
        onClose={() => !confirmBusy && setConfirmState(null)}
        onRun={runConfirmed}
      />
    </>
  );
}
