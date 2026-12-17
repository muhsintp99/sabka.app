import { useEffect, useRef, useState } from 'react';
import {
  Building2,
  Check,
  ChevronDown,
  CreditCard,
  Eye,
  Filter,
  HelpCircle,
  Layers,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { apiFetch } from '../api';
import { Pagination } from './Pagination';

type LedgerTab = 'payments' | 'candidate_subs' | 'employer_subs' | 'featured' | 'enquiries';

function formatStatus(s?: string | null) {
  if (!s) return 'Recorded';
  return String(s).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function billingBadgeClass(s?: string | null) {
  const v = String(s || '').toLowerCase();
  if (v === 'success' || v === 'active' || v === 'completed' || v === 'resolved') return 'badge badge-active';
  if (v === 'initiated' || v === 'initiatedd' || v === 'pending') return 'badge badge-pending';
  if (v === 'failure' || v === 'cancelled' || v === 'expired' || v === 'not found' || v === 'ignore') {
    return 'badge badge-danger';
  }
  return 'badge badge-neutral';
}

function formatDate(d?: string | null) {
  if (!d) return '—';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return String(d);
  return dt.toLocaleString([], { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function isDateActive(expiry?: string | null) {
  if (!expiry) return false;
  const dt = new Date(expiry);
  return !Number.isNaN(dt.getTime()) && dt.getTime() >= Date.now() - 86400000;
}

export function BillingPage({ billing, totalRevenue }: { billing: any; totalRevenue: number }) {
  const summary = billing?.summary || {};
  const candidatePlans: any[] = billing?.candidatePlans || [];
  const employerPlans: any[] = billing?.employerPlans || [];
  const generalPlans: any[] = billing?.generalPlans || [];

  const [ledgerTab, setLedgerTab] = useState<LedgerTab>('payments');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  const [records, setRecords] = useState<any[]>(billing?.recentPayments || []);
  const [total, setTotal] = useState<number>(summary.totalTransactions || (billing?.recentPayments?.length ?? 0));
  const [loading, setLoading] = useState(false);

  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement | null>(null);
  const [viewRecord, setViewRecord] = useState<any | null>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) {
        setFilterOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setFilterOpen(false);
        setViewRecord(null);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  async function fetchLedger(nextTab = ledgerTab, nextStatus = statusFilter, nextQ = appliedSearch, nextPage = page, nextLimit = limit) {
    setLoading(true);
    try {
      const res = await apiFetch<{ items: any[]; total: number; page: number; limit: number }>(
        `/admin/billing/records?tab=${encodeURIComponent(nextTab)}&status=${encodeURIComponent(nextStatus)}&q=${encodeURIComponent(nextQ)}&page=${nextPage}&limit=${nextLimit}`,
      );
      setRecords(res.items || []);
      setTotal(Number(res.total ?? 0));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchLedger(ledgerTab, statusFilter, appliedSearch, page, limit);
  }, [ledgerTab, statusFilter, appliedSearch, page, limit]);

  function handleTabSwitch(nextTab: LedgerTab) {
    setLedgerTab(nextTab);
    setStatusFilter('all');
    setSearchInput('');
    setAppliedSearch('');
    setPage(1);
    setFilterOpen(false);
    setViewRecord(null);
  }

  const filterOptions =
    ledgerTab === 'payments'
      ? [
          { key: 'all', label: 'All Status', dot: '#30829b' },
          { key: 'success', label: 'Success', dot: '#14b8a6' },
          { key: 'initiated', label: 'Initiated', dot: '#f59e0b' },
          { key: 'pending', label: 'Pending', dot: '#f59e0b' },
          { key: 'failure', label: 'Failure', dot: '#ef4444' },
          { key: 'cancelled', label: 'Cancelled', dot: '#ef4444' },
        ]
      : ledgerTab === 'candidate_subs' || ledgerTab === 'employer_subs'
        ? [
            { key: 'all', label: 'All Subscriptions', dot: '#30829b' },
            { key: 'active', label: 'Active (Valid)', dot: '#14b8a6' },
            { key: 'expired', label: 'Expired', dot: '#ef4444' },
            { key: 'success', label: 'Paid (Success)', dot: '#14b8a6' },
          ]
        : ledgerTab === 'featured'
          ? [
              { key: 'all', label: 'All Status', dot: '#30829b' },
              { key: 'success', label: 'Success', dot: '#14b8a6' },
              { key: 'initiated', label: 'Initiated', dot: '#f59e0b' },
              { key: 'cancelled', label: 'Cancelled', dot: '#ef4444' },
            ]
          : [{ key: 'all', label: 'All Enquiries', dot: '#30829b' }];

  const activeFilterMeta = filterOptions.find((f) => f.key === statusFilter) || filterOptions[0];
  const hasFilters = statusFilter !== 'all' || appliedSearch.trim() !== '';

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <section className="page-header-card">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="stepper-icon" style={{ width: 34, height: 34 }}><CreditCard size={16} /></span>
            <h1 className="page-header-title">Billing, Plans &amp; Transactions</h1>
            <span className="badge badge-active">
              ₹ {Number(summary.verifiedRevenue ?? totalRevenue ?? 0).toLocaleString()} Verified Revenue
            </span>
          </div>
          <p className="page-header-sub">
            Complete breakdown of subscription plans, GST/tax invoices, candidate &amp; employer subscriptions, featured boosts, and payment enquiries.
          </p>
        </div>

        <button className="btn btn-outline btn-sm" onClick={() => fetchLedger()} disabled={loading}>
          <RefreshCw size={14} /> {loading ? 'Loading...' : 'Refresh Ledger'}
        </button>
      </section>

      <div className="mini-stat-grid">
        <div className="mini-stat-card tile-plum" style={{ cursor: 'pointer' }} onClick={() => handleTabSwitch('payments')}>
          <div>
            <div className="hero-tile-num">VERIFIED SUBSCRIPTION REVENUE</div>
            <div className="hero-tile-val">₹ {Number(summary.verifiedRevenue ?? 0).toLocaleString()}</div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
              Tax collected: ₹ {Number(summary.totalTaxCollected ?? 0).toLocaleString()}
            </div>
          </div>
          <span className="tag-chip">{Number(summary.successfulTransactions ?? 0).toLocaleString()} paid</span>
        </div>

        <div className="mini-stat-card tile-teal" style={{ cursor: 'pointer' }} onClick={() => handleTabSwitch('featured')}>
          <div>
            <div className="hero-tile-num">FEATURED BOOST REVENUE</div>
            <div className="hero-tile-val">₹ {Number(summary.featuredRevenue ?? 0).toLocaleString()}</div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
              {Number(summary.totalFeatured ?? 0).toLocaleString()} featured payment records
            </div>
          </div>
          <span className="tag-chip">Boosts</span>
        </div>

        <div className="mini-stat-card tile-deep" style={{ cursor: 'pointer' }} onClick={() => handleTabSwitch('candidate_subs')}>
          <div>
            <div className="hero-tile-num">ACTIVE SUBSCRIPTIONS</div>
            <div className="hero-tile-val">
              {(Number(summary.activeCandidateSubs ?? 0) + Number(summary.activeEmployerSubs ?? 0)).toLocaleString()}
            </div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
              {Number(summary.activeCandidateSubs ?? 0)} Candidate · {Number(summary.activeEmployerSubs ?? 0)} Employer
            </div>
          </div>
          <span className="tag-chip">Live</span>
        </div>

        <div className="mini-stat-card tile-plum" style={{ cursor: 'pointer' }} onClick={() => handleTabSwitch('enquiries')}>
          <div>
            <div className="hero-tile-num">TXNS &amp; ENQUIRIES</div>
            <div className="hero-tile-val">{Number(summary.totalTransactions ?? 0).toLocaleString()}</div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
              {Number(summary.failedTransactions ?? 0).toLocaleString()} failed · {Number(summary.totalEnquiries ?? 0).toLocaleString()} enquiries
            </div>
          </div>
          <span className="tag-chip">Audit</span>
        </div>
      </div>

      {/* Plans Section */}
      <div className="split-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))' }}>
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Users size={16} color="var(--accent)" /> Candidate Plans ({candidatePlans.length})
            </h3>
          </div>
          <div style={{ display: 'grid', gap: 10 }}>
            {candidatePlans.map((p) => (
              <div key={p.id} className="plan-row">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <strong>{p.name}</strong>
                    {p.recommend ? <span className="badge badge-pending">Recommended</span> : null}
                    <span className={p.show === 0 ? 'badge badge-danger' : 'badge badge-active'}>
                      {p.show === 0 ? 'Hidden' : 'Visible'}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>
                    #{p.id} · Validity: {p.validity}
                  </div>
                </div>
                <span className="badge badge-active" style={{ fontSize: 13 }}>₹ {Number(p.price).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Building2 size={16} color="var(--accent)" /> Employer Plans ({employerPlans.length})
            </h3>
          </div>
          <div style={{ display: 'grid', gap: 10 }}>
            {employerPlans.map((p) => (
              <div key={p.id} className="plan-row">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <strong>{p.name}</strong>
                    {p.recommend ? <span className="badge badge-pending">Recommended</span> : null}
                    <span className={p.show === 0 ? 'badge badge-danger' : 'badge badge-active'}>
                      {p.show === 0 ? 'Hidden' : 'Visible'}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>
                    #{p.id} · Validity: {p.validity}
                  </div>
                </div>
                <span className="badge badge-indigo" style={{ fontSize: 13 }}>₹ {Number(p.price).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>

        {generalPlans.length > 0 && (
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Layers size={16} color="var(--accent)" /> Featured / General Plans ({generalPlans.length})
              </h3>
            </div>
            <div style={{ display: 'grid', gap: 10 }}>
              {generalPlans.map((p) => (
                <div key={p.id} className="plan-row">
                  <div>
                    <strong>{p.name}</strong>
                    <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>
                      #{p.id} · Validity: {p.validity}
                    </div>
                  </div>
                  <span className="badge badge-neutral" style={{ fontSize: 13 }}>₹ {Number(p.price).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Full Searchable, Filterable & Paginated Billing Ledger */}
      <div className="card list-table-card">
        <div style={{ marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div className="pill-tabs">
            <button className={`pill-tab ${ledgerTab === 'payments' ? 'active' : ''}`} onClick={() => handleTabSwitch('payments')}>
              Subscription Payments ({Number(summary.totalTransactions ?? 0).toLocaleString()})
            </button>
            <button className={`pill-tab ${ledgerTab === 'candidate_subs' ? 'active' : ''}`} onClick={() => handleTabSwitch('candidate_subs')}>
              Candidate Subs ({Number(summary.totalCandidateSubs ?? 0).toLocaleString()})
            </button>
            <button className={`pill-tab ${ledgerTab === 'employer_subs' ? 'active' : ''}`} onClick={() => handleTabSwitch('employer_subs')}>
              Employer Subs ({Number(summary.totalEmployerSubs ?? 0).toLocaleString()})
            </button>
            <button className={`pill-tab ${ledgerTab === 'featured' ? 'active' : ''}`} onClick={() => handleTabSwitch('featured')}>
              Featured Payments ({Number(summary.totalFeatured ?? 0).toLocaleString()})
            </button>
            <button className={`pill-tab ${ledgerTab === 'enquiries' ? 'active' : ''}`} onClick={() => handleTabSwitch('enquiries')}>
              Payment Enquiries ({Number(summary.totalEnquiries ?? 0).toLocaleString()})
            </button>
          </div>
        </div>

        <div className="list-toolbar">
          <div className="list-search-box">
            <Search size={15} className="list-search-icon" />
            <input
              className="list-search-input"
              placeholder="Search user name, mobile, email, order ID, invoice #, tracking ID..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  setPage(1);
                  setAppliedSearch(searchInput);
                }
              }}
            />
            {searchInput && (
              <button
                type="button"
                className="list-search-clear"
                onClick={() => {
                  setSearchInput('');
                  setAppliedSearch('');
                  setPage(1);
                }}
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setPage(1);
                setAppliedSearch(searchInput);
              }}
            >
              Search
            </button>
          </div>

          <div className="list-filter-controls">
            {filterOptions.length > 1 && (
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
            )}

            {hasFilters && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setStatusFilter('all');
                  setSearchInput('');
                  setAppliedSearch('');
                  setPage(1);
                }}
              >
                <RotateCcw size={13} /> Reset
              </button>
            )}
          </div>
        </div>

        <div className="table-wrap directory-table-wrap">
          {loading ? (
            <div style={{ textAlign: 'center', padding: '42px 16px', color: 'var(--muted)' }}>
              Loading billing records...
            </div>
          ) : records.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '42px 16px', color: 'var(--muted)' }}>
              No matching billing records found.
            </div>
          ) : (
            <table className="directory-table">
              <thead>
                {ledgerTab === 'payments' && (
                  <tr>
                    <th>Invoice &amp; Order</th>
                    <th>Customer</th>
                    <th>Plan &amp; Tax</th>
                    <th>Gateway &amp; Mode</th>
                    <th>Status</th>
                    <th>Date</th>
                    <th className="actions-col">Actions</th>
                  </tr>
                )}
                {(ledgerTab === 'candidate_subs' || ledgerTab === 'employer_subs') && (
                  <tr>
                    <th>{ledgerTab === 'employer_subs' ? 'Employer / Company' : 'Candidate'}</th>
                    <th>Plan &amp; Validity</th>
                    <th>Amount</th>
                    <th>Subscription Period</th>
                    <th>Status</th>
                    <th className="actions-col">Actions</th>
                  </tr>
                )}
                {ledgerTab === 'featured' && (
                  <tr>
                    <th>Order &amp; Reference</th>
                    <th>Customer</th>
                    <th>Featured Window</th>
                    <th>Amount &amp; Gateway</th>
                    <th>Status</th>
                    <th className="actions-col">Actions</th>
                  </tr>
                )}
                {ledgerTab === 'enquiries' && (
                  <tr>
                    <th>Enquiry Type</th>
                    <th>User &amp; Role</th>
                    <th>Message &amp; Job Ref</th>
                    <th>Date</th>
                    <th className="actions-col">Actions</th>
                  </tr>
                )}
              </thead>

              <tbody>
                {ledgerTab === 'payments' &&
                  records.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <div className="row-entity">
                          <div className="row-avatar"><Receipt size={15} /></div>
                          <div className="row-entity-meta">
                            <strong>{p.invoice_number || `#${p.id}`}</strong>
                            <div className="row-entity-sub">Order: <code>{p.order_id || '—'}</code></div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div><strong>{p.user_name || `User #${p.user_id}`}</strong></div>
                        <div className="row-entity-sub">{p.user_mobile || p.user_email || '—'}</div>
                      </td>
                      <td>
                        <div>
                          <strong>₹ {Number(p.amount || 0).toLocaleString()}</strong>{' '}
                          <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                            {p.plan_name ? `· ${p.plan_name}` : ''}
                          </span>
                        </div>
                        <div className="row-entity-sub">
                          {Number(p.tax || 0) > 0
                            ? `Tax ₹${Number(p.tax).toLocaleString()} (${p.state || 'GST'})`
                            : p.reference || 'Standard'}
                        </div>
                      </td>
                      <td>
                        <div>
                          <span className="badge badge-neutral">{p.payment_gateway || '—'}</span>{' '}
                          {p.payment_mode && <span style={{ fontSize: 12 }}>{p.payment_mode}</span>}
                        </div>
                        {p.tracking_id && <div className="row-entity-sub">Track: {p.tracking_id}</div>}
                      </td>
                      <td>
                        <span className={billingBadgeClass(p.status)}>
                          <span className="status-dot-sm" />
                          {formatStatus(p.status)}
                        </span>
                      </td>
                      <td style={{ whiteSpace: 'nowrap', color: 'var(--muted)', fontSize: 12 }}>
                        {formatDate(p.created_at)}
                      </td>
                      <td className="actions-col">
                        <div className="table-actions">
                          <button className="btn btn-outline btn-sm" onClick={() => setViewRecord(p)}>
                            <Eye size={13} /> View
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                {(ledgerTab === 'candidate_subs' || ledgerTab === 'employer_subs') &&
                  records.map((s) => {
                    const active = isDateActive(s.expiry_date);
                    return (
                      <tr key={s.id}>
                        <td>
                          <div>
                            <strong>
                              {ledgerTab === 'employer_subs'
                                ? s.company_name || s.user_name || `User #${s.user_id}`
                                : s.user_name || `User #${s.user_id}`}
                            </strong>
                          </div>
                          <div className="row-entity-sub">
                            #{s.id} · {s.user_mobile || s.user_email || `User #${s.user_id}`}
                          </div>
                        </td>
                        <td>
                          <div><strong>{s.plan_name || `Plan #${s.plan_id}`}</strong></div>
                          <div className="row-entity-sub">{s.plan_validity || '—'}</div>
                        </td>
                        <td>
                          <strong>₹ {Number(s.amount || 0).toLocaleString()}</strong>
                          {s.sub_via && <div className="row-entity-sub">Via: {s.sub_via}</div>}
                        </td>
                        <td style={{ fontSize: 12 }}>
                          <div>{s.subscription_date ? String(s.subscription_date).slice(0, 10) : '—'}</div>
                          <div className="row-entity-sub">
                            Expires: {s.expiry_date ? String(s.expiry_date).slice(0, 10) : '—'}
                          </div>
                        </td>
                        <td>
                          <span className={active ? 'badge badge-active' : 'badge badge-danger'}>
                            <span className="status-dot-sm" />
                            {active ? 'Active' : 'Expired'}
                          </span>
                        </td>
                        <td className="actions-col">
                          <div className="table-actions">
                            <button className="btn btn-outline btn-sm" onClick={() => setViewRecord(s)}>
                              <Eye size={13} /> View
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                {ledgerTab === 'featured' &&
                  records.map((f) => (
                    <tr key={f.id}>
                      <td>
                        <div className="row-entity">
                          <div className="row-avatar"><Sparkles size={15} /></div>
                          <div className="row-entity-meta">
                            <strong><code>{f.order_id || `#${f.id}`}</code></strong>
                            <div className="row-entity-sub">
                              {f.reference || 'Boost'} #{f.reference_id || f.id}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div><strong>{f.user_name || `User #${f.user_id}`}</strong></div>
                        <div className="row-entity-sub">{f.user_mobile || f.user_email || '—'}</div>
                      </td>
                      <td style={{ fontSize: 12 }}>
                        <div>From: {f.featured_from ? String(f.featured_from).slice(0, 10) : '—'}</div>
                        <div className="row-entity-sub">
                          Till: {f.featured_till ? String(f.featured_till).slice(0, 10) : '—'}
                        </div>
                      </td>
                      <td>
                        <div><strong>₹ {Number(f.amount || 0).toLocaleString()}</strong></div>
                        <div className="row-entity-sub">
                          {f.payment_gateway || '—'} {f.payment_mode ? `· ${f.payment_mode}` : ''}
                        </div>
                      </td>
                      <td>
                        <span className={billingBadgeClass(f.status)}>
                          <span className="status-dot-sm" />
                          {formatStatus(f.status)}
                        </span>
                      </td>
                      <td className="actions-col">
                        <div className="table-actions">
                          <button className="btn btn-outline btn-sm" onClick={() => setViewRecord(f)}>
                            <Eye size={13} /> View
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                {ledgerTab === 'enquiries' &&
                  records.map((e) => (
                    <tr key={e.id}>
                      <td>
                        <div className="row-entity">
                          <div className="row-avatar"><HelpCircle size={15} /></div>
                          <div className="row-entity-meta">
                            <strong>{e.enquiry_type || 'Payment Enquiry'}</strong>
                            <div className="row-entity-sub">#{e.id}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div><strong>{e.user_name || `User #${e.user_id}`}</strong></div>
                        <div className="row-entity-sub">
                          {e.role_name || `Role #${e.user_role}`} · {e.user_mobile || e.user_email || '—'}
                        </div>
                      </td>
                      <td style={{ maxWidth: 340 }}>
                        <div>{e.job_id ? <span className="badge badge-indigo">Job #{e.job_id}</span> : null}</div>
                        <div
                          className="row-entity-sub"
                          style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 320 }}
                        >
                          {e.message || '—'}
                        </div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap', color: 'var(--muted)', fontSize: 12 }}>
                        {formatDate(e.created_at)}
                      </td>
                      <td className="actions-col">
                        <div className="table-actions">
                          <button className="btn btn-outline btn-sm" onClick={() => setViewRecord(e)}>
                            <Eye size={13} /> View
                          </button>
                        </div>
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
          onPageChange={setPage}
          onLimitChange={(next) => {
            setLimit(next);
            setPage(1);
          }}
        />
      </div>

      {/* Slide-over Billing Record Detail Drawer */}
      {viewRecord && (
        <div className="drawer-backdrop" onClick={() => setViewRecord(null)}>
          <aside className="drawer-panel" onClick={(e) => e.stopPropagation()} aria-label="Billing Record Drawer">
            <div className="drawer-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div className="modern-list-avatar"><CreditCard size={18} /></div>
                <div>
                  <span className={billingBadgeClass(viewRecord.status)} style={{ marginBottom: 4 }}>
                    <span className="status-dot-sm" />
                    {ledgerTab === 'candidate_subs' || ledgerTab === 'employer_subs'
                      ? isDateActive(viewRecord.expiry_date)
                        ? 'Active Subscription'
                        : 'Expired Subscription'
                      : formatStatus(viewRecord.status)}
                  </span>
                  <h3 style={{ margin: 0 }}>
                    {viewRecord.invoice_number || viewRecord.order_id || viewRecord.plan_name || `Record #${viewRecord.id}`}
                  </h3>
                </div>
              </div>
              <button className="btn btn-outline btn-sm" onClick={() => setViewRecord(null)} aria-label="Close drawer">
                <X size={15} />
              </button>
            </div>

            <div className="drawer-body">
              <div className="detail-grid" style={{ marginBottom: 0 }}>
                <div className="detail-item"><small>Record ID</small><strong>#{viewRecord.id}</strong></div>
                <div className="detail-item">
                  <small>User / Customer</small>
                  <strong>{viewRecord.user_name || `User #${viewRecord.user_id || '—'}`}</strong>
                </div>
                <div className="detail-item"><small>Email</small><strong>{viewRecord.user_email || '—'}</strong></div>
                <div className="detail-item"><small>Mobile</small><strong>{viewRecord.user_mobile || '—'}</strong></div>
                {viewRecord.company_name && (
                  <div className="detail-item"><small>Company</small><strong>{viewRecord.company_name}</strong></div>
                )}
                {viewRecord.plan_name && (
                  <div className="detail-item"><small>Plan Name</small><strong>{viewRecord.plan_name}</strong></div>
                )}
                {viewRecord.amount !== undefined && (
                  <div className="detail-item"><small>Amount</small><strong>₹ {Number(viewRecord.amount || 0).toLocaleString()}</strong></div>
                )}
                {viewRecord.order_id && (
                  <div className="detail-item"><small>Order ID</small><code>{viewRecord.order_id}</code></div>
                )}
                {viewRecord.invoice_number && (
                  <div className="detail-item"><small>Invoice Number</small><strong>{viewRecord.invoice_number}</strong></div>
                )}
                {viewRecord.payment_gateway && (
                  <div className="detail-item"><small>Payment Gateway</small><strong>{viewRecord.payment_gateway}</strong></div>
                )}
                {viewRecord.payment_mode && (
                  <div className="detail-item"><small>Payment Mode</small><strong>{viewRecord.payment_mode}</strong></div>
                )}
                {viewRecord.tracking_id && (
                  <div className="detail-item"><small>Tracking ID</small><strong>{viewRecord.tracking_id}</strong></div>
                )}
                {viewRecord.bank_ref_no && (
                  <div className="detail-item"><small>Bank Ref No</small><strong>{viewRecord.bank_ref_no}</strong></div>
                )}
                {viewRecord.card_name && (
                  <div className="detail-item"><small>Card / Instrument</small><strong>{viewRecord.card_name}</strong></div>
                )}
                {viewRecord.mode && (
                  <div className="detail-item"><small>Gateway Mode</small><strong>{viewRecord.mode}</strong></div>
                )}
                {viewRecord.state && (
                  <div className="detail-item"><small>Billing State</small><strong>{viewRecord.state}</strong></div>
                )}
                {(viewRecord.tax || viewRecord.cgst || viewRecord.sgst || viewRecord.igst) && (
                  <div className="detail-item">
                    <small>Tax &amp; GST Breakdown</small>
                    <strong>
                      Total ₹{Number(viewRecord.tax || 0)} · CGST ₹{Number(viewRecord.cgst || 0)} · SGST ₹{Number(viewRecord.sgst || 0)} · IGST ₹{Number(viewRecord.igst || 0)}
                    </strong>
                  </div>
                )}
                {viewRecord.subscription_date && (
                  <div className="detail-item"><small>Subscription Start</small><strong>{String(viewRecord.subscription_date).slice(0, 10)}</strong></div>
                )}
                {viewRecord.expiry_date && (
                  <div className="detail-item"><small>Expiry Date</small><strong>{String(viewRecord.expiry_date).slice(0, 10)}</strong></div>
                )}
                {viewRecord.plan_validity && (
                  <div className="detail-item"><small>Validity</small><strong>{viewRecord.plan_validity}</strong></div>
                )}
                {viewRecord.sub_via && (
                  <div className="detail-item"><small>Subscribed Via</small><strong>{viewRecord.sub_via}</strong></div>
                )}
                {viewRecord.featured_from && (
                  <div className="detail-item"><small>Featured From</small><strong>{String(viewRecord.featured_from).slice(0, 10)}</strong></div>
                )}
                {viewRecord.featured_till && (
                  <div className="detail-item"><small>Featured Till</small><strong>{String(viewRecord.featured_till).slice(0, 10)}</strong></div>
                )}
                {viewRecord.reference && (
                  <div className="detail-item"><small>Reference</small><strong>{viewRecord.reference} {viewRecord.reference_id ? `#${viewRecord.reference_id}` : ''}</strong></div>
                )}
                {viewRecord.enquiry_type && (
                  <div className="detail-item"><small>Enquiry Type</small><strong>{viewRecord.enquiry_type}</strong></div>
                )}
                {viewRecord.job_id && (
                  <div className="detail-item"><small>Related Job ID</small><strong>#{viewRecord.job_id}</strong></div>
                )}
                <div className="detail-item"><small>Created At</small><strong>{formatDate(viewRecord.created_at)}</strong></div>
                <div className="detail-item"><small>Updated At</small><strong>{formatDate(viewRecord.updated_at)}</strong></div>
              </div>

              {viewRecord.message && (
                <div className="detail-item">
                  <small>Enquiry Message</small>
                  <p style={{ margin: '8px 0 0', fontSize: 13.5, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>
                    {viewRecord.message}
                  </p>
                </div>
              )}
            </div>

            <div className="drawer-footer">
              <button className="btn btn-outline btn-sm" onClick={() => setViewRecord(null)}>
                Close
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
