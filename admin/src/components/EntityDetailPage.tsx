import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Ban,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileText,
  IndianRupee,
  Layers,
  Mail,
  MapPin,
  PauseCircle,
  Phone,
  ShieldCheck,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../api';
import { ConfirmActionModal, ConfirmState } from './ConfirmActionModal';

export type EntityType = 'employer' | 'job' | 'candidate';

interface EntityDetailPageProps {
  type: EntityType;
  refreshKey: number;
  onUpdateStatus: (type: EntityType, id: number, status: string, reason?: string) => Promise<void>;
}

interface KpiItem {
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ReactNode;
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

function stageBadgeCls(stage?: string | null) {
  if (stage === 'Selected') return 'badge badge-active';
  if (stage === 'Shortlisted') return 'badge badge-pending';
  return 'badge badge-indigo';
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

function InfoField({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="inspect-kv-item">
      <small>{label}</small>
      <div className="inspect-kv-value">{value || '—'}</div>
    </div>
  );
}

function SectionHead({
  icon,
  title,
  right,
}: {
  icon: React.ReactNode;
  title: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="inspect-section-head">
      <div className="inspect-section-title">
        <span className="stepper-icon" style={{ width: 32, height: 32 }}>
          {icon}
        </span>
        <h3>{title}</h3>
      </div>
      {right ? <div>{right}</div> : null}
    </div>
  );
}

function SubscriptionCard({ activePlan }: { activePlan?: any }) {
  return (
    <section className="card">
      <SectionHead
        icon={<CreditCard size={15} />}
        title="Subscription Plan"
        right={
          activePlan ? (
            <span className="badge badge-active">Active Plan</span>
          ) : (
            <span className="badge badge-neutral">Free Tier</span>
          )
        }
      />
      {!activePlan ? (
        <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>
          No active paid subscription plan associated with this account.
        </p>
      ) : (
        <div className="inspect-kv-grid">
          <InfoField label="Plan Name" value={activePlan.plan_name || 'Plan'} />
          <InfoField label="Amount" value={formatCurrency(activePlan.amount)} />
          <InfoField label="Validity" value={activePlan.plan_validity || '—'} />
          <InfoField label="Expires On" value={formatDate(activePlan.expiry_date)} />
        </div>
      )}
    </section>
  );
}

function SkillsCriteriaCard({
  title,
  skills,
  languages,
  licenses,
  emptyText,
}: {
  title: string;
  skills?: string[];
  languages?: string[];
  licenses?: string[];
  emptyText: string;
}) {
  const totalCount = (skills?.length || 0) + (languages?.length || 0) + (licenses?.length || 0);
  return (
    <section className="card">
      <SectionHead
        icon={<Award size={15} />}
        title={title}
        right={<span className="badge badge-neutral">{totalCount} tags</span>}
      />
      {totalCount === 0 ? (
        <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>{emptyText}</p>
      ) : (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
          {(skills || []).map((s) => (
            <span key={`sk-${s}`} className="badge badge-indigo">
              {s}
            </span>
          ))}
          {(languages || []).map((l) => (
            <span key={`lg-${l}`} className="badge badge-neutral">
              Lang: {l}
            </span>
          ))}
          {(licenses || []).map((dl) => (
            <span key={`dl-${dl}`} className="badge badge-active">
              License: {dl}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

function RemarksSection({ blockedReason, remarks }: { blockedReason?: string | null; remarks?: any[] }) {
  if (!blockedReason && (!remarks || remarks.length === 0)) return null;
  return (
    <section className="card">
      <SectionHead
        icon={<ShieldCheck size={15} />}
        title="Moderation Reason & Audit Remarks"
        right={
          remarks && remarks.length > 0 ? (
            <span className="badge badge-neutral">{remarks.length} entries</span>
          ) : undefined
        }
      />
      <div style={{ display: 'grid', gap: 12 }}>
        {blockedReason && (
          <div className="inspect-prose-box">
            <strong style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>
              LATEST MODERATION / BLOCK / SUSPENSION REASON
            </strong>
            {blockedReason}
          </div>
        )}
        {remarks && remarks.length > 0 && (
          <div style={{ display: 'grid', gap: 8 }}>
            {remarks.map((rm: any) => (
              <div key={rm.id} className="plan-row" style={{ padding: '10px 14px' }}>
                <span style={{ fontSize: 13 }}>{rm.remark}</span>
                <small style={{ color: 'var(--muted)', whiteSpace: 'nowrap' }}>
                  {rm.created_by_name || 'Admin'} · {formatDate(rm.created_at)}
                </small>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function EntityDetailPage({ type, refreshKey, onUpdateStatus }: EntityDetailPageProps) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const numericId = Number(id);

  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState('');

  const listRoute = type === 'employer' ? '/employers' : type === 'job' ? '/jobs' : '/candidates';
  const listLabel = type === 'employer' ? 'Employers' : type === 'job' ? 'Jobs' : 'Candidates';

  async function loadFullDetail() {
    if (!numericId || Number.isNaN(numericId)) {
      setError(`Invalid ${type} ID.`);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const path =
        type === 'employer'
          ? `/admin/employers/${numericId}`
          : type === 'job'
            ? `/admin/jobs/${numericId}`
            : `/admin/candidates/${numericId}`;
      const full = await apiFetch(path);
      setDetail(full);
    } catch (err: any) {
      setError(err?.message || `Failed to load ${type} #${id}`);
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    loadFullDetail();
  }, [type, id, refreshKey]);

  const Icon = type === 'employer' ? Building2 : type === 'job' ? Briefcase : Users;

  if (loading && !detail) {
    return (
      <div className="inspect-page">
        <div className="inspect-nav-bar">
          <div className="inspect-nav-group">
            <button className="btn btn-outline btn-sm" onClick={() => navigate(listRoute)}>
              <ArrowLeft size={14} /> Back to {listLabel}
            </button>
          </div>
        </div>
        <div className="card" style={{ padding: 28, color: 'var(--muted)' }}>
          Loading {type} #{id} details, applications, and verification records...
        </div>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="inspect-page">
        <div className="inspect-nav-bar">
          <div className="inspect-nav-group">
            <button className="btn btn-outline btn-sm" onClick={() => navigate(listRoute)}>
              <ArrowLeft size={14} /> Back to {listLabel}
            </button>
          </div>
        </div>
        <div className="card" style={{ padding: 28, display: 'flex', alignItems: 'center', gap: 12 }}>
          <AlertCircle size={20} color="var(--danger)" />
          <div>
            <strong>Could not load {type} inspect page</strong>
            <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>{error || 'Record not found.'}</div>
          </div>
          <button className="btn btn-outline btn-sm" style={{ marginLeft: 'auto' }} onClick={loadFullDetail}>
            Retry
          </button>
        </div>
      </div>
    );
  }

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

  const contactPrefs = [
    detail.preferred_contact_is_whatsapp ? 'WhatsApp' : null,
    detail.preferred_contact_is_call ? 'Phone Call' : null,
    detail.preferred_contact_is_in_app_chat ? 'In-App Chat' : null,
  ].filter(Boolean);

  const heroChips: { icon: React.ReactNode; text: string }[] =
    type === 'employer'
      ? [
          ...(detail.industry_name ? [{ icon: <Briefcase size={12} />, text: detail.industry_name }] : []),
          ...(detail.company_email || detail.contact_email
            ? [{ icon: <Mail size={12} />, text: detail.company_email || detail.contact_email }]
            : []),
          ...(detail.contact_mobile
            ? [
                {
                  icon: <Phone size={12} />,
                  text: `${detail.country_code ? `+${detail.country_code} ` : ''}${detail.contact_mobile}`,
                },
              ]
            : []),
          ...(detail.location_name ? [{ icon: <MapPin size={12} />, text: detail.location_name }] : []),
        ]
      : type === 'job'
        ? [
            ...(detail.company_name ? [{ icon: <Building2 size={12} />, text: detail.company_name }] : []),
            ...(detail.vacancy_location_name
              ? [{ icon: <MapPin size={12} />, text: detail.vacancy_location_name }]
              : []),
            ...(detail.job_type ? [{ icon: <Briefcase size={12} />, text: detail.job_type }] : []),
            ...(detail.expire_on ? [{ icon: <Calendar size={12} />, text: `Exp: ${formatDate(detail.expire_on)}` }] : []),
          ]
        : [
            ...(detail.present_job_role || detail.preferred_job_role
              ? [{ icon: <Briefcase size={12} />, text: detail.present_job_role || detail.preferred_job_role }]
              : []),
            ...(detail.email ? [{ icon: <Mail size={12} />, text: detail.email }] : []),
            ...(detail.mobile
              ? [
                  {
                    icon: <Phone size={12} />,
                    text: `${detail.country_code ? `+${detail.country_code} ` : ''}${detail.mobile}`,
                  },
                ]
              : []),
            ...(detail.location_name ? [{ icon: <MapPin size={12} />, text: detail.location_name }] : []),
          ];

  const kpiItems: KpiItem[] =
    type === 'employer'
      ? [
          {
            label: 'Posted Jobs',
            value: detail.totalJobs ?? detail.recentJobs?.length ?? 0,
            sub: `${detail.recentJobs?.length || 0} recent shown below`,
            icon: <Briefcase size={16} />,
          },
          {
            label: 'Account Status',
            value: formatStatus(detail.user_status || detail.status),
            sub: `Approved: ${formatDate(detail.approved_date)}`,
            icon: <ShieldCheck size={16} />,
          },
          {
            label: 'Subscription Plan',
            value: detail.activePlan?.plan_name || 'Free / None',
            sub: detail.activePlan ? `Exp: ${formatDate(detail.activePlan.expiry_date)}` : 'Subscription not active',
            icon: <CreditCard size={16} />,
          },
          {
            label: 'Verification Docs',
            value: docs.length + (detail.documents?.length || 0),
            sub: detail.is_empaneled ? 'Empaneled Partner' : 'Standard Employer',
            icon: <FileText size={16} />,
          },
        ]
      : type === 'job'
        ? [
            {
              label: 'Total Applied',
              value: detail.pipeline?.applied ?? detail.appliedCandidates?.length ?? 0,
              sub: 'Total applicants received',
              icon: <Users size={16} />,
            },
            {
              label: 'Shortlisted / Selected',
              value: `${detail.pipeline?.shortlisted ?? 0} / ${detail.pipeline?.selected ?? 0}`,
              sub: detail.candidate_selected_status || 'Active hiring pipeline',
              icon: <UserCheck size={16} />,
            },
            {
              label: 'Openings',
              value: `${detail.no_of_vacancy || 1}`,
              sub: detail.job_type || 'Standard listing',
              icon: <Layers size={16} />,
            },
            {
              label: 'Annual Salary',
              value: formatCurrency(detail.annual_salary),
              sub: detail.monthly_incentive ? `Incentive: ${formatCurrency(detail.monthly_incentive)}` : 'Base package',
              icon: <IndianRupee size={16} />,
            },
          ]
        : [
            {
              label: 'Applied Jobs',
              value: detail.pipeline?.applied ?? detail.appliedJobs?.length ?? 0,
              sub: `${detail.pipeline?.shortlisted ?? 0} shortlisted · ${detail.pipeline?.selected ?? 0} selected`,
              icon: <Briefcase size={16} />,
            },
            {
              label: 'Expected Salary',
              value: formatCurrency(detail.expected_salary),
              sub: detail.experience_name || 'Experience not set',
              icon: <IndianRupee size={16} />,
            },
            {
              label: 'CV & Documents',
              value: (detail.generatedCvs?.length || 0) + (detail.documents?.length || 0) + (detail.id_proof ? 1 : 0),
              sub: `${detail.generatedCvs?.length || 0} generated CV · ${detail.documents?.length || 0} uploaded`,
              icon: <FileText size={16} />,
            },
            {
              label: 'Plan & Tier',
              value: detail.activePlan?.plan_name || (detail.is_pro ? 'Pro Member' : 'Standard'),
              sub: detail.activePlan ? `Exp: ${formatDate(detail.activePlan.expiry_date)}` : 'Profile visible',
              icon: <CreditCard size={16} />,
            },
          ];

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
        await onUpdateStatus(type, detail.id, nextStatus, reason);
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
    <div className="inspect-page">
      {/* Top Bar Navigation */}
      <div className="inspect-nav-bar">
        <div className="inspect-nav-group">
          <button
            className="btn btn-outline btn-sm"
            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate(listRoute))}
          >
            <ArrowLeft size={14} /> Back
          </button>
          <button className="btn btn-outline btn-sm" onClick={() => navigate(listRoute)}>
            All {listLabel}
          </button>
        </div>
        <div className="inspect-nav-group">
          <span className="list-chip">
            <Calendar size={12} /> Created {formatDate(detail.created_at)}
          </span>
          {detail.updated_at && (
            <span className="list-chip">Updated {formatDate(detail.updated_at)}</span>
          )}
        </div>
      </div>

      {/* Entity Hero Card */}
      <section className="inspect-hero-card">
        <div className="inspect-hero-main">
          <div className="inspect-avatar">
            {type === 'job' ? <Icon size={22} /> : entityInitials(title)}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
              <span className="badge badge-indigo">
                {type.toUpperCase()} #{detail.id}
              </span>
              {detail.unique_id && <span className="badge badge-neutral">UID: {detail.unique_id}</span>}
              <span className={badgeCls(detail.status)}>
                <span className="status-dot-sm" />
                {formatStatus(detail.status)}
              </span>
              {loading && <span style={{ fontSize: 12, color: 'var(--muted)' }}>Refreshing...</span>}
            </div>
            <h1 className="inspect-hero-title">{title}</h1>
            {heroChips.length > 0 && (
              <div className="list-meta-chips" style={{ marginTop: 10 }}>
                {heroChips.map((chip, idx) => (
                  <span key={`chip-${idx}`} className="list-chip">
                    {chip.icon}
                    {chip.text}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="inspect-actions">
          {status !== 'active' && (
            <button className="btn btn-success btn-sm" onClick={() => askConfirm('active')}>
              <CheckCircle2 size={14} /> {approveLabel}
            </button>
          )}
          {isPending && (
            <button className="btn btn-danger btn-sm" onClick={() => askConfirm('rejected')}>
              <XCircle size={14} /> Reject
            </button>
          )}
          {status === 'active' && (
            <>
              <button className="btn btn-warn btn-sm" onClick={() => askConfirm('suspended')}>
                <PauseCircle size={14} /> Suspend
              </button>
              <button className="btn btn-danger btn-sm" onClick={() => askConfirm('blocked')}>
                <Ban size={14} /> Block
              </button>
            </>
          )}
        </div>
      </section>

      {/* Summary KPI Strip */}
      <section className="inspect-kpi-grid">
        {kpiItems.map((k) => (
          <div key={k.label} className="inspect-kpi-card">
            <span className="stepper-icon">{k.icon}</span>
            <div className="inspect-kpi-body">
              <div className="inspect-kpi-label">{k.label}</div>
              <div className="inspect-kpi-val">{k.value}</div>
              {k.sub && <div className="inspect-kpi-sub">{k.sub}</div>}
            </div>
          </div>
        ))}
      </section>

      {/* EMPLOYER DETAILS */}
      {type === 'employer' && (
        <>
          <div className="inspect-columns">
            <div className="inspect-col-stack">
              <section className="card">
                <SectionHead icon={<Building2 size={15} />} title="Business &amp; Verification Overview" />
                <div className="inspect-kv-grid">
                  <InfoField label="Company Name" value={detail.company_name} />
                  <InfoField label="Industry" value={detail.industry_name} />
                  <InfoField label="Contact Person" value={detail.contact_name} />
                  <InfoField
                    label="Contact Mobile"
                    value={`${detail.country_code ? `+${detail.country_code} ` : ''}${detail.contact_mobile || '—'}`}
                  />
                  <InfoField label="Company Email" value={detail.company_email} />
                  <InfoField label="Account Email" value={detail.contact_email} />
                  <InfoField label="Empaneled" value={detail.is_empaneled ? 'Yes' : 'No'} />
                  <InfoField label="Recruitment Agency" value={detail.is_recruitment_agency ? 'Yes' : 'No'} />
                  <InfoField
                    label="Approved By / Date"
                    value={`${detail.approved_by_name ? `${detail.approved_by_name} · ` : ''}${formatDate(detail.approved_date)}`}
                  />
                  <InfoField label="User Account Status" value={formatStatus(detail.user_status)} />
                  <InfoField label="Profile Visibility" value={detail.hide_profile ? 'Hidden' : 'Visible'} />
                  <InfoField label="Subscriptions Feature" value={detail.enable_subscription ? 'Enabled' : 'Disabled'} />
                </div>
              </section>

              <section className="card">
                <SectionHead
                  icon={<FileText size={15} />}
                  title="Verification Documents"
                  right={
                    <span className="badge badge-neutral">
                      {docs.length + (detail.documents?.length || 0)} files
                    </span>
                  }
                />
                {docs.length === 0 && (!detail.documents || detail.documents.length === 0) ? (
                  <p style={{ fontSize: 13, color: 'var(--muted)', margin: 0 }}>
                    No verification documents uploaded for this employer.
                  </p>
                ) : (
                  <div style={{ display: 'grid', gap: 8 }}>
                    {docs.map((doc: string, idx: number) => (
                      <div key={`doc-${idx}`} className="plan-row" style={{ padding: '10px 14px' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                          <FileText size={14} /> Document {idx + 1}: <strong>{doc}</strong>
                        </span>
                        <span className="badge badge-indigo">Submitted</span>
                      </div>
                    ))}
                    {(detail.documents || []).map((ud: any) => (
                      <div key={`ud-${ud.id}`} className="plan-row" style={{ padding: '10px 14px' }}>
                        <div style={{ minWidth: 0 }}>
                          <strong style={{ fontSize: 13 }}>{ud.document || `Document #${ud.id}`}</strong>
                          {ud.path && (
                            <div style={{ fontSize: 11.5, color: 'var(--muted)', overflowWrap: 'anywhere' }}>
                              {ud.path}
                            </div>
                          )}
                        </div>
                        {ud.s3_url ? (
                          <a
                            href={ud.s3_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-outline btn-sm"
                            style={{ textDecoration: 'none' }}
                          >
                            Open File <ExternalLink size={12} />
                          </a>
                        ) : (
                          <span className="badge badge-neutral">Stored</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <div className="inspect-col-stack">
              <section className="card">
                <SectionHead icon={<MapPin size={15} />} title="Address &amp; Contact Preferences" />
                <div className="inspect-kv-grid">
                  <InfoField
                    label="Location"
                    value={detail.location_name || [detail.district, detail.state].filter(Boolean).join(', ')}
                  />
                  <InfoField
                    label="Street / Landmark"
                    value={[detail.street, detail.land_mark].filter(Boolean).join(', ')}
                  />
                  <InfoField
                    label="Post / District / PIN"
                    value={[detail.post, detail.district, detail.pin].filter(Boolean).join(', ')}
                  />
                  <InfoField
                    label="Preferred Contact"
                    value={`${contactPrefs.length > 0 ? contactPrefs.join(', ') : '—'}${detail.dnd_enable ? ' (DND On)' : ''}`}
                  />
                </div>
                {detail.location_info && (
                  <div className="inspect-prose-box" style={{ marginTop: 10 }}>
                    {detail.location_info}
                  </div>
                )}
              </section>

              <SubscriptionCard activePlan={detail.activePlan} />
            </div>
          </div>

          <section className="card">
            <SectionHead
              icon={<Briefcase size={15} />}
              title="Posted Jobs"
              right={
                <span className="badge badge-indigo">
                  {detail.totalJobs ?? detail.recentJobs?.length ?? 0} total
                </span>
              }
            />
            {!detail.recentJobs || detail.recentJobs.length === 0 ? (
              <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>No jobs posted by this employer yet.</p>
            ) : (
              <div className="table-wrap directory-table-wrap">
                <table className="directory-table">
                  <thead>
                    <tr>
                      <th>Job Role</th>
                      <th>Location</th>
                      <th>Annual Salary</th>
                      <th>Status</th>
                      <th>Posted On</th>
                      <th className="actions-col">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.recentJobs.map((j: any) => (
                      <tr
                        key={j.id}
                        className="inspect-clickable-row"
                        onClick={() => navigate(`/jobs/${j.id}`)}
                      >
                        <td>
                          <div className="row-entity-meta">
                            <strong>{j.job_role}</strong>
                            <div className="row-entity-sub">Job #{j.id}</div>
                          </div>
                        </td>
                        <td>{j.vacancy_location_name || '—'}</td>
                        <td>{formatCurrency(j.annual_salary)}</td>
                        <td>
                          <span className={badgeCls(j.status)}>{formatStatus(j.status)}</span>
                        </td>
                        <td>{formatDate(j.created_at)}</td>
                        <td className="actions-col" onClick={(e) => e.stopPropagation()}>
                          <button className="btn btn-outline btn-sm" onClick={() => navigate(`/jobs/${j.id}`)}>
                            Inspect Job
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <RemarksSection blockedReason={detail.blocked_reason} remarks={detail.remarks} />
        </>
      )}

      {/* JOB DETAILS */}
      {type === 'job' && (
        <>
          <div className="inspect-columns">
            <div className="inspect-col-stack">
              <section className="card">
                <SectionHead
                  icon={<Briefcase size={15} />}
                  title="Job &amp; Compensation Overview"
                  right={
                    detail.companies_id ? (
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() => navigate(`/employers/${detail.companies_id}`)}
                      >
                        Inspect Employer #{detail.companies_id}
                      </button>
                    ) : undefined
                  }
                />
                <div className="inspect-kv-grid">
                  <InfoField label="Company" value={detail.company_name} />
                  <InfoField label="Industry" value={detail.industry_name} />
                  <InfoField
                    label="Employer Contact"
                    value={`${detail.contact_name || '—'}${detail.contact_mobile ? ` (${detail.contact_mobile})` : ''}`}
                  />
                  <InfoField
                    label="Employer Status"
                    value={`${formatStatus(detail.employer_status)}${detail.is_empaneled ? ' · Empaneled' : ''}`}
                  />
                  <InfoField
                    label="Annual Salary"
                    value={`${formatCurrency(detail.annual_salary)}${detail.salary_options ? ` (${detail.salary_options})` : ''}`}
                  />
                  <InfoField label="Monthly Incentive" value={formatCurrency(detail.monthly_incentive)} />
                  <InfoField label="Job Type" value={detail.job_type} />
                  <InfoField label="Vacancies" value={`${detail.no_of_vacancy || 1} openings`} />
                  <InfoField
                    label="Visibility & Listing"
                    value={`${detail.hide_job ? 'Visible' : 'Hidden'} · ${detail.is_paid_job ? 'Paid Job' : 'Free Listing'}`}
                  />
                  <InfoField label="Expires On" value={formatDate(detail.expire_on)} />
                  <InfoField label="Approved On" value={formatDate(detail.approved_date)} />
                  <InfoField label="Last Reviewed By" value={detail.updated_by_name} />
                </div>
              </section>

              {(detail.job_description || detail.companies_description) && (
                <section className="card">
                  <SectionHead icon={<FileText size={15} />} title="Job &amp; Company Descriptions" />
                  <div style={{ display: 'grid', gap: 12 }}>
                    {detail.job_description && (
                      <div className="inspect-prose-box">
                        <strong style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>
                          JOB DESCRIPTION
                        </strong>
                        {detail.job_description}
                      </div>
                    )}
                    {detail.companies_description && (
                      <div className="inspect-prose-box">
                        <strong style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>
                          ABOUT COMPANY
                        </strong>
                        {detail.companies_description}
                      </div>
                    )}
                  </div>
                </section>
              )}
            </div>

            <div className="inspect-col-stack">
              {detail.pipeline && (
                <section className="card">
                  <SectionHead icon={<Users size={15} />} title="Applicant Pipeline" />
                  <div className="inspect-kv-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                    <InfoField label="Applied" value={detail.pipeline.applied} />
                    <InfoField label="Shortlisted" value={detail.pipeline.shortlisted} />
                    <InfoField label="Selected" value={detail.pipeline.selected} />
                  </div>
                </section>
              )}

              <section className="card">
                <SectionHead icon={<MapPin size={15} />} title="Location &amp; Candidate Criteria" />
                <div className="inspect-kv-grid">
                  <InfoField
                    label="Vacancy Location"
                    value={detail.vacancy_location_name || [detail.district, detail.state].filter(Boolean).join(', ')}
                  />
                  <InfoField label="Education Required" value={detail.education_name || 'Any'} />
                  <InfoField
                    label="Preferred Age"
                    value={
                      detail.preferred_age_from || detail.preferred_age_to
                        ? `${detail.preferred_age_from || '18'} – ${detail.preferred_age_to || '60'} yrs`
                        : 'Any'
                    }
                  />
                  <InfoField label="Marital Status Pref" value={detail.marital_status_name || 'Any'} />
                </div>
                {detail.vacancy_location_info && (
                  <div className="inspect-prose-box" style={{ marginTop: 10 }}>
                    {detail.vacancy_location_info}
                  </div>
                )}
              </section>

              <SkillsCriteriaCard
                title="Required Skills, Languages & Licenses"
                skills={detail.requiredSkills}
                languages={detail.requiredLanguages}
                licenses={detail.requiredLicenses}
                emptyText="No specific skill, language, or license tags attached."
              />
            </div>
          </div>

          <section className="card">
            <SectionHead
              icon={<Users size={15} />}
              title="Applied Candidates"
              right={
                <span className="badge badge-indigo">{detail.appliedCandidates?.length || 0} applicants</span>
              }
            />
            {!detail.appliedCandidates || detail.appliedCandidates.length === 0 ? (
              <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>
                No candidates have applied for this job yet.
              </p>
            ) : (
              <div className="table-wrap directory-table-wrap">
                <table className="directory-table">
                  <thead>
                    <tr>
                      <th>Candidate</th>
                      <th>Mobile &amp; Location</th>
                      <th>Education &amp; Experience</th>
                      <th>Stage</th>
                      <th>Applied On</th>
                      <th className="actions-col">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.appliedCandidates.map((cand: any) => (
                      <tr
                        key={cand.id}
                        className="inspect-clickable-row"
                        onClick={() => navigate(`/candidates/${cand.id}`)}
                      >
                        <td>
                          <div className="row-entity-meta">
                            <strong>{cand.name}</strong>
                            <div className="row-entity-sub">Candidate #{cand.id}</div>
                          </div>
                        </td>
                        <td>
                          <div>{cand.mobile || '—'}</div>
                          <div className="row-entity-sub">{cand.location_name || '—'}</div>
                        </td>
                        <td>{[cand.education_name, cand.experience_name].filter(Boolean).join(' · ') || '—'}</td>
                        <td>
                          <span className={stageBadgeCls(cand.application_stage)}>{cand.application_stage}</span>
                        </td>
                        <td>{formatDate(cand.applied_at)}</td>
                        <td className="actions-col" onClick={(e) => e.stopPropagation()}>
                          <button
                            className="btn btn-outline btn-sm"
                            onClick={() => navigate(`/candidates/${cand.id}`)}
                          >
                            Inspect Candidate
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <RemarksSection remarks={detail.remarks} />
        </>
      )}

      {/* CANDIDATE DETAILS */}
      {type === 'candidate' && (
        <>
          <div className="inspect-columns">
            <div className="inspect-col-stack">
              <section className="card">
                <SectionHead icon={<Users size={15} />} title="Personal &amp; Contact Profile" />
                <div className="inspect-kv-grid">
                  <InfoField label="Full Name" value={detail.name} />
                  <InfoField
                    label="Mobile"
                    value={`${detail.country_code ? `+${detail.country_code} ` : ''}${detail.mobile || '—'}`}
                  />
                  <InfoField label="Email Address" value={detail.email} />
                  <InfoField
                    label="Gender / Age"
                    value={[detail.gender_name, detail.age ? `${detail.age} yrs` : null].filter(Boolean).join(' · ')}
                  />
                  <InfoField label="Date of Birth" value={formatDate(detail.dob)} />
                  <InfoField label="Marital Status" value={detail.marital_status_name} />
                  <InfoField label="Location" value={detail.location_name} />
                  <InfoField
                    label="Preferred Contact"
                    value={`${contactPrefs.length > 0 ? contactPrefs.join(', ') : '—'}${detail.dnd_enable ? ' (DND On)' : ''}`}
                  />
                  <InfoField
                    label="Membership & Visibility"
                    value={`${detail.is_pro ? 'Pro Member' : 'Standard'} · ${detail.hide_profile ? 'Hidden' : 'Visible'}`}
                  />
                  <InfoField label="Approved On" value={formatDate(detail.approved_date)} />
                </div>
                {detail.location_info && (
                  <div className="inspect-prose-box" style={{ marginTop: 10 }}>
                    {detail.location_info}
                  </div>
                )}
              </section>

              <section className="card">
                <SectionHead icon={<Briefcase size={15} />} title="Career, Education &amp; Compensation" />
                <div className="inspect-kv-grid">
                  <InfoField label="Present Job Role" value={detail.present_job_role} />
                  <InfoField label="Preferred Job Role" value={detail.preferred_job_role} />
                  <InfoField label="Education" value={detail.education_name} />
                  <InfoField label="Total Experience" value={detail.experience_name} />
                  <InfoField
                    label="Present Company"
                    value={`${detail.present_companies_name || '—'}${detail.present_company_experience_name ? ` (${detail.present_company_experience_name})` : ''}`}
                  />
                  <InfoField label="Preferred Job Type" value={detail.job_type} />
                  <InfoField label="Present Salary" value={formatCurrency(detail.annual_present_salary)} />
                  <InfoField
                    label="Expected Salary"
                    value={`${formatCurrency(detail.expected_salary)}${detail.expected_salary_options ? ` (${detail.expected_salary_options})` : ''}`}
                  />
                  <InfoField label="Monthly Incentive" value={formatCurrency(detail.monthly_incentive)} />
                  <InfoField label="Availability / Notice" value={detail.join_within_name} />
                </div>
              </section>
            </div>

            <div className="inspect-col-stack">
              <SkillsCriteriaCard
                title="Skills, Languages & Licenses"
                skills={detail.skills}
                languages={detail.languages}
                licenses={detail.licenses}
                emptyText="No skills, language, or license tags listed."
              />

              <section className="card">
                <SectionHead
                  icon={<FileText size={15} />}
                  title="CV / Resume &amp; Documents"
                  right={
                    <span className="badge badge-neutral">
                      {(detail.generatedCvs?.length || 0) + (detail.documents?.length || 0) + (detail.id_proof ? 1 : 0)}{' '}
                      items
                    </span>
                  }
                />
                {(!detail.generatedCvs || detail.generatedCvs.length === 0) &&
                (!detail.documents || detail.documents.length === 0) &&
                !detail.id_proof ? (
                  <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>
                    No generated CVs or uploaded resume documents found for this candidate.
                  </p>
                ) : (
                  <div style={{ display: 'grid', gap: 10 }}>
                    {(detail.generatedCvs || []).map((cv: any) => (
                      <div key={`cv-${cv.id}`} className="plan-row" style={{ padding: '12px 14px' }}>
                        <div style={{ minWidth: 0 }}>
                          <strong style={{ fontSize: 13.5 }}>{cv.title || `Generated CV v${cv.version}`}</strong>
                          <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                            Template: {cv.template_key} · Version {cv.version} · {formatDate(cv.created_at)}
                          </div>
                          {cv.summary_text && (
                            <div style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 4 }}>
                              {String(cv.summary_text).slice(0, 180)}
                            </div>
                          )}
                        </div>
                        <span className={cv.is_active ? 'badge badge-active' : 'badge badge-neutral'}>
                          {cv.is_active ? 'Active CV' : 'Archived'}
                        </span>
                      </div>
                    ))}

                    {detail.id_proof && (
                      <div className="plan-row" style={{ padding: '10px 14px' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                          <ShieldCheck size={14} /> ID Proof: <strong>{detail.id_proof}</strong>
                        </span>
                        <span className="badge badge-indigo">On File</span>
                      </div>
                    )}

                    {(detail.documents || []).map((ud: any) => (
                      <div key={`doc-${ud.id}`} className="plan-row" style={{ padding: '10px 14px' }}>
                        <div style={{ minWidth: 0 }}>
                          <strong style={{ fontSize: 13 }}>{ud.document || `Resume / Document #${ud.id}`}</strong>
                          {ud.path && (
                            <div style={{ fontSize: 11.5, color: 'var(--muted)', overflowWrap: 'anywhere' }}>
                              {ud.path}
                            </div>
                          )}
                        </div>
                        {ud.s3_url ? (
                          <a
                            href={ud.s3_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-outline btn-sm"
                            style={{ textDecoration: 'none' }}
                          >
                            Open CV <ExternalLink size={12} />
                          </a>
                        ) : (
                          <span className="badge badge-neutral">Stored</span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <SubscriptionCard activePlan={detail.activePlan} />
            </div>
          </div>

          <section className="card">
            <SectionHead
              icon={<Briefcase size={15} />}
              title="Applied Jobs History"
              right={
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  <span className="badge badge-indigo">Applied: {detail.pipeline?.applied ?? 0}</span>
                  <span className="badge badge-pending">Shortlisted: {detail.pipeline?.shortlisted ?? 0}</span>
                  <span className="badge badge-active">Selected: {detail.pipeline?.selected ?? 0}</span>
                </div>
              }
            />
            {!detail.appliedJobs || detail.appliedJobs.length === 0 ? (
              <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>No job applications submitted yet.</p>
            ) : (
              <div className="table-wrap directory-table-wrap">
                <table className="directory-table">
                  <thead>
                    <tr>
                      <th>Job Role</th>
                      <th>Company</th>
                      <th>Location</th>
                      <th>Annual Salary</th>
                      <th>Stage</th>
                      <th>Applied On</th>
                      <th className="actions-col">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.appliedJobs.map((aj: any) => (
                      <tr
                        key={aj.id}
                        className="inspect-clickable-row"
                        onClick={() => navigate(`/jobs/${aj.job_id}`)}
                      >
                        <td>
                          <div className="row-entity-meta">
                            <strong>{aj.job_role || `Job #${aj.job_id}`}</strong>
                            <div className="row-entity-sub">Job #{aj.job_id}</div>
                          </div>
                        </td>
                        <td>{aj.company_name || 'Employer'}</td>
                        <td>{aj.vacancy_location_name || '—'}</td>
                        <td>{formatCurrency(aj.annual_salary)}</td>
                        <td>
                          <span className={stageBadgeCls(aj.application_stage)}>{aj.application_stage}</span>
                        </td>
                        <td>{formatDate(aj.applied_at)}</td>
                        <td className="actions-col" onClick={(e) => e.stopPropagation()}>
                          <button className="btn btn-outline btn-sm" onClick={() => navigate(`/jobs/${aj.job_id}`)}>
                            Inspect Job
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <RemarksSection blockedReason={detail.blocked_reason} remarks={detail.remarks} />
        </>
      )}

      <ConfirmActionModal
        state={confirmState}
        busy={confirmBusy}
        error={confirmError}
        onClose={() => !confirmBusy && setConfirmState(null)}
        onRun={runConfirmed}
      />
    </div>
  );
}
