import { useEffect, useRef, useState } from 'react';
import {
  Ban,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  Filter,
  PauseCircle,
  RotateCcw,
  Search,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { ConfirmActionModal, ConfirmState } from './ConfirmActionModal';
import { Pagination } from './Pagination';

interface DirectoryPageProps {
  mode: 'employers' | 'jobs' | 'candidates';
  items: any[];
  total: number;
  page: number;
  limit: number;
  statusFilter: string;
  searchQ: string;
  onSearchQChange: (val: string) => void;
  onStatusChange: (status: string) => void;
  onSearchSubmit: () => void;
  onClearSearch: () => void;
  onResetFilters: () => void;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
  onInspect: (item: any) => void;
  onUpdateStatus: (id: number, status: string, reason?: string) => Promise<void>;
  statusBadgeClass: (status: string) => string;
}

function initials(name?: string) {
  return (name || 'SB')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function formatStatus(status?: string) {
  if (!status) return 'Unknown';
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function RowActions({
  item,
  mode,
  onInspect,
  onAskStatus,
}: {
  item: any;
  mode: 'employers' | 'jobs' | 'candidates';
  onInspect: (item: any) => void;
  onAskStatus: (item: any, status: string) => void;
}) {
  const status = String(item.status || '').toLowerCase();
  const isPending = status.includes('pending') || status === 'employer_not_verified';
  const approveLabel =
    mode === 'candidates'
      ? 'Activate'
      : status === 'blocked' || status === 'rejected' || status === 'suspended'
        ? 'Restore'
        : 'Approve';

  return (
    <div className="table-actions">
      <button className="btn btn-outline btn-sm" onClick={() => onInspect(item)} title="Inspect details">
        <Eye size={13} /> View
      </button>

      {status !== 'active' && (
        <button className="btn btn-success btn-sm" onClick={() => onAskStatus(item, 'active')} title={approveLabel}>
          <CheckCircle2 size={13} /> {approveLabel}
        </button>
      )}

      {isPending && (
        <button className="btn btn-danger btn-sm" onClick={() => onAskStatus(item, 'rejected')} title="Reject">
          <XCircle size={13} /> Reject
        </button>
      )}

      {status === 'active' && (
        <>
          <button className="btn btn-warn btn-sm" onClick={() => onAskStatus(item, 'suspended')} title="Suspend">
            <PauseCircle size={13} /> Suspend
          </button>
          <button className="btn btn-danger btn-sm" onClick={() => onAskStatus(item, 'blocked')} title="Block">
            <Ban size={13} /> Block
          </button>
        </>
      )}
    </div>
  );
}

export function DirectoryPage({
  mode,
  items,
  total,
  page,
  limit,
  statusFilter,
  searchQ,
  onSearchQChange,
  onStatusChange,
  onSearchSubmit,
  onClearSearch,
  onResetFilters,
  onPageChange,
  onLimitChange,
  onInspect,
  onUpdateStatus,
  statusBadgeClass,
}: DirectoryPageProps) {
  const meta =
    mode === 'employers'
      ? {
          title: 'Employer Verification & Directory',
          singular: 'Employer',
          subtitle: 'Review KYC documents, verify companies, and manage employer access.',
          icon: Building2,
          placeholder: 'Search company, email, contact name, mobile...',
          filters: [
            { key: 'all', label: 'All Status' },
            { key: 'pending_review', label: 'Pending KYC' },
            { key: 'active', label: 'Active' },
            { key: 'suspended', label: 'Suspended' },
            { key: 'blocked', label: 'Blocked' },
            { key: 'rejected', label: 'Rejected' },
          ],
        }
      : mode === 'jobs'
        ? {
            title: 'Job Moderation & Vacancies',
            singular: 'Job',
            subtitle: 'Approve pending vacancies, inspect salary & locations, suspend or block policy violations.',
            icon: Briefcase,
            placeholder: 'Search job role, company, location...',
            filters: [
              { key: 'all', label: 'All Status' },
              { key: 'pending_review', label: 'Pending Review' },
              { key: 'active', label: 'Active' },
              { key: 'suspended', label: 'Suspended' },
              { key: 'blocked', label: 'Blocked' },
              { key: 'rejected', label: 'Rejected' },
            ],
          }
        : {
            title: 'Candidates Directory',
            singular: 'Candidate',
            subtitle: 'Inspect candidate profiles, education, experience, and account status.',
            icon: Users,
            placeholder: 'Search candidate name, mobile, email, location...',
            filters: [
              { key: 'all', label: 'All Status' },
              { key: 'active', label: 'Active' },
              { key: 'suspended', label: 'Suspended' },
              { key: 'blocked', label: 'Blocked' },
              { key: 'rejected', label: 'Rejected' },
            ],
          };

  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState('');

  useEffect(() => {
    setFilterOpen(false);
    setConfirmState(null);
  }, [mode]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) {
        setFilterOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setFilterOpen(false);
        if (!confirmBusy) setConfirmState(null);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [confirmBusy]);

  const statusDotColor = (key: string) => {
    if (key === 'active') return '#14b8a6';
    if (key.includes('pending') || key === 'suspended') return '#f59e0b';
    if (key === 'blocked' || key === 'rejected') return '#ef4444';
    return '#30829b';
  };

  function askStatusConfirm(item: any, nextStatus: string) {
    setConfirmError('');
    const displayName =
      mode === 'employers'
        ? item.company_name || item.contact_name || `Employer #${item.id}`
        : mode === 'jobs'
          ? item.job_role || `Job #${item.id}`
          : item.name || `Candidate #${item.id}`;
    const currentStatus = String(item.status || '').toLowerCase();
    const approveVerb =
      mode === 'candidates'
        ? 'Activate'
        : currentStatus === 'blocked' || currentStatus === 'rejected' || currentStatus === 'suspended'
          ? 'Restore'
          : 'Approve';

    if (nextStatus === 'suspended') {
      setConfirmState({
        badge: `SUSPEND ${meta.singular.toUpperCase()}`,
        title: `Suspend "${displayName}"?`,
        description: `Suspending temporarily pauses ${meta.singular.toLowerCase()} #${item.id} ("${displayName}") until reactivated.`,
        confirmLabel: 'Confirm Suspend',
        tone: 'warn',
        withReason: true,
        initialReason: item.blocked_reason || '',
        reasonPlaceholder: `Optional reason for suspending ${meta.singular.toLowerCase()}...`,
        onConfirm: async (reason) => {
          await onUpdateStatus(item.id, 'suspended', reason);
        },
      });
    } else if (nextStatus === 'blocked') {
      setConfirmState({
        badge: `BLOCK ${meta.singular.toUpperCase()}`,
        title: `Block "${displayName}"?`,
        description: `Blocking immediately restricts platform visibility and login/listing activity for "${displayName}".`,
        confirmLabel: 'Confirm Block',
        tone: 'danger',
        withReason: true,
        initialReason: item.blocked_reason || '',
        reasonPlaceholder: `Optional reason for blocking ${meta.singular.toLowerCase()}...`,
        onConfirm: async (reason) => {
          await onUpdateStatus(item.id, 'blocked', reason);
        },
      });
    } else if (nextStatus === 'rejected') {
      setConfirmState({
        badge: `REJECT ${meta.singular.toUpperCase()}`,
        title: `Reject "${displayName}"?`,
        description: `Rejecting declines this ${meta.singular.toLowerCase()} verification/review submission.`,
        confirmLabel: 'Confirm Reject',
        tone: 'danger',
        withReason: true,
        initialReason: item.blocked_reason || '',
        reasonPlaceholder: 'Optional rejection reason...',
        onConfirm: async (reason) => {
          await onUpdateStatus(item.id, 'rejected', reason);
        },
      });
    } else {
      setConfirmState({
        badge: `${approveVerb.toUpperCase()} ${meta.singular.toUpperCase()}`,
        title: `${approveVerb} "${displayName}"?`,
        description: `Confirm activating ${meta.singular.toLowerCase()} #${item.id} ("${displayName}") on SABKA.`,
        confirmLabel: `Confirm ${approveVerb}`,
        tone: 'success',
        onConfirm: async () => {
          await onUpdateStatus(item.id, 'active');
        },
      });
    }
  }

  async function runConfirmedAction(reason?: string) {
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

  const Icon = meta.icon;
  const activeFilterLabel = meta.filters.find((f) => f.key === statusFilter)?.label || 'All Status';
  const hasFilters = statusFilter !== 'all' || searchQ.trim() !== '';

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <section className="page-header-card">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="stepper-icon" style={{ width: 34, height: 34 }}><Icon size={16} /></span>
            <h1 className="page-header-title">{meta.title}</h1>
            <span className="badge badge-indigo">{total.toLocaleString()} records</span>
          </div>
          <p className="page-header-sub">{meta.subtitle}</p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className={statusFilter === 'all' ? 'badge badge-neutral' : statusBadgeClass(statusFilter)}>
            Filter: {activeFilterLabel}
          </span>
        </div>
      </section>

      <div className="card list-table-card">
        <div className="list-toolbar">
          <div className="list-search-box">
            <Search size={15} className="list-search-icon" />
            <input
              className="list-search-input"
              placeholder={meta.placeholder}
              value={searchQ}
              onChange={(e) => onSearchQChange(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && onSearchSubmit()}
            />
            {searchQ && (
              <button
                type="button"
                className="list-search-clear"
                onClick={onClearSearch}
                aria-label="Clear search"
                title="Clear search"
              >
                <X size={14} />
              </button>
            )}
            <button className="btn btn-primary btn-sm" onClick={onSearchSubmit}>
              Search
            </button>
          </div>

          <div className="list-filter-controls">
            <div className="list-filter-dropdown" ref={filterRef}>
              <button
                type="button"
                className={`list-filter-btn ${filterOpen ? 'open' : ''}`}
                onClick={() => setFilterOpen((o) => !o)}
                aria-expanded={filterOpen}
                aria-haspopup="listbox"
                aria-label="Filter records by status"
              >
                <span className="list-filter-btn-left">
                  <Filter size={14} className="filter-select-icon" />
                  <span className="list-filter-prefix">Status:</span>
                  <span className="status-dot-sm" style={{ background: statusDotColor(statusFilter) }} />
                  <span>{activeFilterLabel}</span>
                </span>
                <ChevronDown
                  size={14}
                  className="filter-select-icon"
                  style={{
                    transform: filterOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                />
              </button>

              {filterOpen && (
                <div className="list-filter-menu" role="listbox" aria-label="Status options">
                  {meta.filters.map((f) => {
                    const selected = statusFilter === f.key;
                    return (
                      <button
                        key={f.key}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        className={`list-filter-option ${selected ? 'active' : ''}`}
                        onClick={() => {
                          setFilterOpen(false);
                          onStatusChange(f.key);
                        }}
                      >
                        <span className="list-filter-option-left">
                          <span className="status-dot-sm" style={{ background: statusDotColor(f.key) }} />
                          <span>{f.label}</span>
                        </span>
                        {selected && <Check size={14} color="var(--accent)" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {hasFilters && (
              <button type="button" className="btn btn-outline btn-sm" onClick={onResetFilters}>
                <RotateCcw size={13} /> Reset
              </button>
            )}
          </div>
        </div>

        <div className="table-wrap directory-table-wrap">
          {items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--muted)' }}>
              No matching records found for this filter.
            </div>
          ) : (
            <table className="directory-table">
              <thead>
                {mode === 'employers' && (
                  <tr>
                    <th>Company</th>
                    <th>Contact</th>
                    <th>Location</th>
                    <th>Status</th>
                    <th className="actions-col">Actions</th>
                  </tr>
                )}
                {mode === 'jobs' && (
                  <tr>
                    <th>Role &amp; Company</th>
                    <th>Location</th>
                    <th>Annual Salary</th>
                    <th>Status</th>
                    <th className="actions-col">Actions</th>
                  </tr>
                )}
                {mode === 'candidates' && (
                  <tr>
                    <th>Candidate</th>
                    <th>Location</th>
                    <th>Education / Exp</th>
                    <th>Status</th>
                    <th className="actions-col">Actions</th>
                  </tr>
                )}
              </thead>
              <tbody>
                {mode === 'employers' &&
                  items.map((emp) => (
                    <tr key={emp.id}>
                      <td>
                        <div className="row-entity">
                          <div className="row-avatar">{initials(emp.company_name || emp.contact_name)}</div>
                          <div className="row-entity-meta">
                            <strong>{emp.company_name || 'Unnamed Company'}</strong>
                            <div className="row-entity-sub">#{emp.id} · {emp.company_email || 'No email'}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div>{emp.contact_name || '—'}</div>
                        <div className="row-entity-sub">{emp.contact_mobile || '—'}</div>
                      </td>
                      <td>{[emp.district, emp.state].filter(Boolean).join(', ') || '—'}</td>
                      <td>
                        <span className={statusBadgeClass(emp.status)}>
                          <span className="status-dot-sm" />
                          {formatStatus(emp.status)}
                        </span>
                      </td>
                      <td className="actions-col">
                        <RowActions item={emp} mode={mode} onInspect={onInspect} onAskStatus={askStatusConfirm} />
                      </td>
                    </tr>
                  ))}

                {mode === 'jobs' &&
                  items.map((job) => (
                    <tr key={job.id}>
                      <td>
                        <div className="row-entity">
                          <div className="row-avatar">{initials(job.job_role)}</div>
                          <div className="row-entity-meta">
                            <strong>{job.job_role}</strong>
                            <div className="row-entity-sub">#{job.id} · {job.company_name || 'Verified Company'}</div>
                          </div>
                        </div>
                      </td>
                      <td>{job.vacancy_location_name || job.district || '—'}</td>
                      <td>{job.annual_salary ? `₹ ${Number(job.annual_salary).toLocaleString()}` : '—'}</td>
                      <td>
                        <span className={statusBadgeClass(job.status)}>
                          <span className="status-dot-sm" />
                          {formatStatus(job.status)}
                        </span>
                      </td>
                      <td className="actions-col">
                        <RowActions item={job} mode={mode} onInspect={onInspect} onAskStatus={askStatusConfirm} />
                      </td>
                    </tr>
                  ))}

                {mode === 'candidates' &&
                  items.map((cand) => (
                    <tr key={cand.id}>
                      <td>
                        <div className="row-entity">
                          <div className="row-avatar">{initials(cand.name)}</div>
                          <div className="row-entity-meta">
                            <strong>{cand.name}</strong>
                            <div className="row-entity-sub">#{cand.id} · {cand.mobile || cand.email || '—'}</div>
                          </div>
                        </div>
                      </td>
                      <td>{cand.location_name || '—'}</td>
                      <td>{[cand.education_name, cand.experience_name].filter(Boolean).join(' · ') || '—'}</td>
                      <td>
                        <span className={statusBadgeClass(cand.status)}>
                          <span className="status-dot-sm" />
                          {formatStatus(cand.status)}
                        </span>
                      </td>
                      <td className="actions-col">
                        <RowActions item={cand} mode={mode} onInspect={onInspect} onAskStatus={askStatusConfirm} />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
        </div>

        <Pagination
          page={page}
          limit={limit}
          total={total}
          onPageChange={onPageChange}
          onLimitChange={onLimitChange}
        />
      </div>

      <ConfirmActionModal
        state={confirmState}
        busy={confirmBusy}
        error={confirmError}
        onClose={() => !confirmBusy && setConfirmState(null)}
        onRun={runConfirmedAction}
      />
    </div>
  );
}
