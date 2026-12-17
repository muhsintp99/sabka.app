import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  FileWarning,
  Filter,
  MessageSquareWarning,
  RotateCcw,
  Search,
  Users,
  X,
} from 'lucide-react';
import { ConfirmActionModal, ConfirmState } from './ConfirmActionModal';
import { Pagination } from './Pagination';

export type ReportSubTab = 'jobs' | 'candidates' | 'grievances';

interface ReportsPageProps {
  mode: ReportSubTab;
  reports: {
    reportedJobs?: any[];
    reportedCandidates?: any[];
    grievances?: any[];
  };
  onResolve: (kind: 'job' | 'candidate' | 'grievance', id: number) => Promise<void>;
}

export function ReportsPage({ mode, reports, onResolve }: ReportsPageProps) {
  const rawList =
    mode === 'jobs'
      ? reports.reportedJobs || []
      : mode === 'candidates'
        ? reports.reportedCandidates || []
        : reports.grievances || [];

  const [searchQ, setSearchQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement | null>(null);

  const [viewItem, setViewItem] = useState<any | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState('');

  useEffect(() => {
    setSearchQ('');
    setStatusFilter('all');
    setPage(1);
    setViewItem(null);
    setFilterOpen(false);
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
        setViewItem(null);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [confirmBusy]);

  const isItemResolved = (row: any) =>
    mode === 'grievances' ? String(row.status || '').toLowerCase() === 'resolved' : Boolean(row.is_resolved);

  const filteredItems = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return rawList.filter((row) => {
      const resolved = isItemResolved(row);
      if (statusFilter === 'open' && resolved) return false;
      if (statusFilter === 'resolved' && !resolved) return false;
      if (!q) return true;
      const hay = [
        row.job_role,
        row.candidate_name,
        row.reporter_name,
        row.user_name,
        row.contact_mobile,
        row.contact_email,
        row.subject,
        row.comment,
        row.topic,
        row.type,
        row.query,
        `#${row.id}`,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [rawList, searchQ, statusFilter, mode]);

  const openCount = rawList.filter((r) => !isItemResolved(r)).length;
  const resolvedCount = rawList.length - openCount;
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / limit));
  const safePage = Math.min(page, totalPages);
  const pagedItems = filteredItems.slice((safePage - 1) * limit, safePage * limit);

  const meta =
    mode === 'jobs'
      ? {
          title: 'Reported Jobs',
          subtitle: 'Investigate flagged job postings, review reporter complaints, and resolve or moderate listings.',
          icon: Briefcase,
          kind: 'job' as const,
          searchPlaceholder: 'Search job title, reporter, subject, reason...',
        }
      : mode === 'candidates'
        ? {
            title: 'Reported Candidates',
            subtitle: 'Inspect flagged candidate profiles, verify reporter concerns, and mark cases resolved.',
            icon: Users,
            kind: 'candidate' as const,
            searchPlaceholder: 'Search candidate name, reporter, subject...',
          }
        : {
            title: 'Support & Contact Inquiries',
            subtitle: 'Track web contact messages, support tickets, user phone/email details, and grievances through resolution.',
            icon: MessageSquareWarning,
            kind: 'grievance' as const,
            searchPlaceholder: 'Search topic, name, contact number, email, details...',
          };

  const Icon = meta.icon;
  const activeViewItem = viewItem ? rawList.find((r) => r.id === viewItem.id) || viewItem : null;

  function askResolveConfirm(row: any) {
    setConfirmError('');
    const label =
      mode === 'jobs'
        ? row.job_role || `Reported Job #${row.id}`
        : mode === 'candidates'
          ? row.candidate_name || `Reported Candidate #${row.id}`
          : row.topic || `Grievance #${row.id}`;
    setConfirmState({
      badge: 'RESOLVE REPORT',
      title: `Resolve #${row.id}?`,
      description: `Mark "${label}" as resolved? This updates the report queue and logs an admin audit trail entry.`,
      confirmLabel: 'Confirm Resolve',
      tone: 'success',
      onConfirm: async () => {
        await onResolve(meta.kind, row.id);
      },
    });
  }

  async function runConfirmedAction() {
    if (!confirmState) return;
    setConfirmBusy(true);
    setConfirmError('');
    try {
      await confirmState.onConfirm();
      setConfirmState(null);
    } catch (err: any) {
      setConfirmError(err?.message || 'Action failed');
    } finally {
      setConfirmBusy(false);
    }
  }

  const filterOptions = [
    { key: 'all' as const, label: 'All Status', dot: '#30829b' },
    { key: 'open' as const, label: 'Open', dot: '#f59e0b' },
    { key: 'resolved' as const, label: 'Resolved', dot: '#14b8a6' },
  ];
  const activeFilterMeta = filterOptions.find((f) => f.key === statusFilter) || filterOptions[0];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <section className="page-header-card">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="stepper-icon" style={{ width: 34, height: 34 }}><Icon size={16} /></span>
            <h1 className="page-header-title">{meta.title}</h1>
            <span className="badge badge-indigo">{rawList.length} total</span>
            <span className={`badge ${openCount > 0 ? 'badge-pending' : 'badge-active'}`}>{openCount} open</span>
          </div>
          <p className="page-header-sub">{meta.subtitle}</p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="badge badge-active">{resolvedCount} resolved</span>
        </div>
      </section>

      <div className="card list-table-card">
        <div className="list-toolbar">
          <div className="list-search-box">
            <Search size={15} className="list-search-icon" />
            <input
              className="list-search-input"
              placeholder={meta.searchPlaceholder}
              value={searchQ}
              onChange={(e) => {
                setSearchQ(e.target.value);
                setPage(1);
              }}
            />
            {searchQ && (
              <button
                type="button"
                className="list-search-clear"
                onClick={() => {
                  setSearchQ('');
                  setPage(1);
                }}
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="list-filter-controls">
            <div className="list-filter-dropdown" ref={filterRef}>
              <button
                type="button"
                className={`list-filter-btn ${filterOpen ? 'open' : ''}`}
                onClick={() => setFilterOpen((o) => !o)}
              >
                <span className="list-filter-btn-left">
                  <Filter size={14} className="filter-select-icon" />
                  <span className="list-filter-prefix">Status:</span>
                  <span className="status-dot-sm" style={{ background: activeFilterMeta.dot }} />
                  <span>{activeFilterMeta.label}</span>
                </span>
                <ChevronDown
                  size={14}
                  className="filter-select-icon"
                  style={{ transform: filterOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s ease' }}
                />
              </button>

              {filterOpen && (
                <div className="list-filter-menu">
                  {filterOptions.map((f) => {
                    const selected = statusFilter === f.key;
                    return (
                      <button
                        key={f.key}
                        type="button"
                        className={`list-filter-option ${selected ? 'active' : ''}`}
                        onClick={() => {
                          setStatusFilter(f.key);
                          setPage(1);
                          setFilterOpen(false);
                        }}
                      >
                        <span className="list-filter-option-left">
                          <span className="status-dot-sm" style={{ background: f.dot }} />
                          <span>{f.label}</span>
                        </span>
                        {selected && <Check size={14} color="var(--accent)" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {(statusFilter !== 'all' || searchQ.trim() !== '') && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setStatusFilter('all');
                  setSearchQ('');
                  setPage(1);
                }}
              >
                <RotateCcw size={13} /> Reset
              </button>
            )}
          </div>
        </div>

        <div className="table-wrap directory-table-wrap">
          {filteredItems.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--muted)' }}>
              No matching records found for this filter.
            </div>
          ) : (
            <table className="directory-table">
              <thead>
                {mode === 'grievances' ? (
                  <tr>
                    <th>Type</th>
                    <th>User / Contact</th>
                    <th>Topic / Message</th>
                    <th>Status</th>
                    <th className="actions-col">Actions</th>
                  </tr>
                ) : (
                  <tr>
                    <th>{mode === 'jobs' ? 'Reported Job' : 'Reported Candidate'}</th>
                    <th>Reporter</th>
                    <th>Subject / Reason</th>
                    <th>Status</th>
                    <th className="actions-col">Actions</th>
                  </tr>
                )}
              </thead>
              <tbody>
                {pagedItems.map((row) => {
                  const resolved = isItemResolved(row);
                  const primaryTitle =
                    mode === 'jobs'
                      ? row.job_role || `Job #${row.job_id}`
                      : mode === 'candidates'
                        ? row.candidate_name || `Candidate #${row.candidate_id}`
                        : row.type === 'contact'
                          ? 'Contact Inquiry'
                          : row.type === 'support'
                            ? 'Support Ticket'
                            : row.type || 'Support Grievance';
                  const actor =
                    mode === 'grievances'
                      ? row.user_name || (row.user_id ? `User #${row.user_id}` : 'Guest Visitor')
                      : row.reporter_name || `User #${row.user_id}`;
                  const headline = mode === 'grievances' ? row.topic : row.subject;
                  const bodyText = mode === 'grievances' ? row.query : row.comment;

                  return (
                    <tr key={row.id}>
                      <td>
                        <div className="row-entity">
                          <div className="row-avatar"><FileWarning size={15} /></div>
                          <div className="row-entity-meta">
                            <strong>{primaryTitle}</strong>
                            <div className="row-entity-sub">#{row.id}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div><strong>{actor}</strong></div>
                        {mode === 'grievances' && (row.contact_mobile || row.contact_email) && (
                          <div className="row-entity-sub">
                            {[row.contact_mobile, row.contact_email].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </td>
                      <td style={{ maxWidth: 320 }}>
                        <div><strong>{headline || '—'}</strong></div>
                        {bodyText && (
                          <div
                            className="row-entity-sub"
                            style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 300 }}
                          >
                            {bodyText}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className={resolved ? 'badge badge-active' : 'badge badge-pending'}>
                          <span className="status-dot-sm" />
                          {resolved ? 'Resolved' : 'Open'}
                        </span>
                      </td>
                      <td className="actions-col">
                        <div className="table-actions">
                          <button className="btn btn-outline btn-sm" onClick={() => setViewItem(row)} title="View report details">
                            <Eye size={13} /> View
                          </button>
                          {!resolved && (
                            <button className="btn btn-success btn-sm" onClick={() => askResolveConfirm(row)} title="Resolve">
                              <CheckCircle2 size={13} /> Resolve
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <Pagination
          page={safePage}
          limit={limit}
          total={filteredItems.length}
          onPageChange={setPage}
          onLimitChange={(next) => {
            setLimit(next);
            setPage(1);
          }}
        />
      </div>

      {/* Slide-over View Report Drawer */}
      {activeViewItem && (
        <div className="drawer-backdrop" onClick={() => setViewItem(null)}>
          <aside className="drawer-panel" onClick={(e) => e.stopPropagation()} aria-label="Report Details Drawer">
            <div className="drawer-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div className="modern-list-avatar"><Icon size={18} /></div>
                <div>
                  <span className={isItemResolved(activeViewItem) ? 'badge badge-active' : 'badge badge-pending'} style={{ marginBottom: 4 }}>
                    <span className="status-dot-sm" />
                    {isItemResolved(activeViewItem) ? 'Resolved' : 'Open'}
                  </span>
                  <h3 style={{ margin: 0 }}>
                    {mode === 'jobs'
                      ? activeViewItem.job_role || `Reported Job #${activeViewItem.id}`
                      : mode === 'candidates'
                        ? activeViewItem.candidate_name || `Reported Candidate #${activeViewItem.id}`
                        : activeViewItem.topic || `Grievance #${activeViewItem.id}`}
                  </h3>
                </div>
              </div>
              <button className="btn btn-outline btn-sm" onClick={() => setViewItem(null)} aria-label="Close drawer">
                <X size={15} />
              </button>
            </div>

            <div className="drawer-body">
              <div className="detail-grid" style={{ marginBottom: 0 }}>
                <div className="detail-item"><small>Case ID</small><strong>#{activeViewItem.id}</strong></div>
                <div className="detail-item">
                  <small>{mode === 'grievances' ? 'Submitted By' : 'Reported By'}</small>
                  <strong>
                    {mode === 'grievances'
                      ? activeViewItem.user_name || (activeViewItem.user_id ? `User #${activeViewItem.user_id}` : 'Guest Visitor')
                      : activeViewItem.reporter_name || `User #${activeViewItem.user_id}`}
                  </strong>
                </div>
                {mode === 'grievances' ? (
                  <>
                    <div className="detail-item"><small>Category</small><strong>{activeViewItem.type || 'General'}</strong></div>
                    <div className="detail-item"><small>Contact Number</small><strong>{activeViewItem.contact_mobile || '—'}</strong></div>
                    <div className="detail-item"><small>Email Address</small><strong>{activeViewItem.contact_email || '—'}</strong></div>
                  </>
                ) : (
                  <div className="detail-item">
                    <small>{mode === 'jobs' ? 'Target Job ID' : 'Target Candidate ID'}</small>
                    <strong>#{mode === 'jobs' ? activeViewItem.job_id : activeViewItem.candidate_id}</strong>
                  </div>
                )}
                <div className="detail-item">
                  <small>Reported On</small>
                  <strong>{activeViewItem.created_at ? new Date(activeViewItem.created_at).toLocaleDateString() : '—'}</strong>
                </div>
              </div>

              <div className="detail-item">
                <small>{mode === 'grievances' ? 'Topic' : 'Subject'}</small>
                <div style={{ marginTop: 6, fontWeight: 700 }}>
                  {mode === 'grievances' ? activeViewItem.topic || '—' : activeViewItem.subject || '—'}
                </div>
              </div>

              <div className="detail-item">
                <small>{mode === 'grievances' ? 'Detailed Query' : 'Complaint Details'}</small>
                <p style={{ margin: '8px 0 0', fontSize: 13.5, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>
                  {(mode === 'grievances' ? activeViewItem.query : activeViewItem.comment) || 'No additional notes provided.'}
                </p>
              </div>
            </div>

            <div className="drawer-footer">
              <button className="btn btn-outline btn-sm" onClick={() => setViewItem(null)}>
                Close
              </button>
              {!isItemResolved(activeViewItem) && (
                <button className="btn btn-success btn-sm" onClick={() => askResolveConfirm(activeViewItem)}>
                  <CheckCircle2 size={13} /> Mark Resolved
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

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
