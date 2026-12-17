import { useState } from 'react';
import { Activity, ArrowUpRight, Bell, Briefcase, Building2, Check, CheckCheck, FileWarning, LifeBuoy, RefreshCw } from 'lucide-react';
import { AdminNotification } from '../types';
import { Pagination } from './Pagination';

type NotifFilter = 'all' | 'unread' | 'employer' | 'job' | 'support' | 'report' | 'audit';

export function formatNotifTime(iso?: string | null) {
  if (!iso) return 'Recently';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Recently';
  const diffMin = Math.floor((Date.now() - d.getTime()) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return d.toLocaleDateString();
}

export function notifCategoryIcon(category: AdminNotification['category']) {
  if (category === 'employer') return Building2;
  if (category === 'job') return Briefcase;
  if (category === 'support') return LifeBuoy;
  if (category === 'report') return FileWarning;
  return Activity;
}

export function NotificationsPage({
  items,
  readIds,
  busy,
  onMarkRead,
  onMarkAllRead,
  onOpenRoute,
  onRefresh,
}: {
  items: AdminNotification[];
  readIds: string[];
  busy: boolean;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onOpenRoute: (item: AdminNotification) => void;
  onRefresh: () => void;
}) {
  const [filter, setFilter] = useState<NotifFilter>('all');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const readSet = new Set(readIds);
  const unreadCount = items.filter((i) => !readSet.has(i.id)).length;

  const filtered = items.filter((item) => {
    if (filter === 'unread') return !readSet.has(item.id);
    if (filter === 'all') return true;
    return item.category === filter;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / limit));
  const safePage = Math.min(page, totalPages);
  const pagedNotifs = filtered.slice((safePage - 1) * limit, safePage * limit);

  const employerCnt = items.filter((i) => i.category === 'employer').length;
  const jobCnt = items.filter((i) => i.category === 'job').length;
  const supportCnt = items.filter((i) => i.category === 'support').length;
  const reportCnt = items.filter((i) => i.category === 'report').length;

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <section className="page-header-card">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="stepper-icon" style={{ width: 34, height: 34 }}><Bell size={16} /></span>
            <h1 className="page-header-title">Notifications Center</h1>
            <span className={`badge ${unreadCount > 0 ? 'badge-pending' : 'badge-active'}`}>
              {unreadCount} unread
            </span>
          </div>
          <p className="page-header-sub">
            Real-time pending Employer KYC approvals, Job moderation requests, Reports &amp; Grievances, and Audit updates.
          </p>
        </div>

        <div className="toolbar-group">
          <button className="btn btn-outline btn-sm" onClick={onRefresh} disabled={busy}>
            <RefreshCw size={14} /> {busy ? 'Syncing...' : 'Refresh'}
          </button>
          <button
            className="btn btn-primary btn-sm"
            onClick={onMarkAllRead}
            disabled={unreadCount === 0}
          >
            <CheckCheck size={14} /> Mark all read
          </button>
        </div>
      </section>

      <div className="mini-stat-grid">
        <div className="mini-stat-card tile-plum" style={{ cursor: 'pointer' }} onClick={() => setFilter('unread')}>
          <div><div className="hero-tile-num">NEW / UNREAD</div><div className="hero-tile-val">{unreadCount}</div></div>
          <span className="tag-chip">{items.length} total</span>
        </div>
        <div className="mini-stat-card tile-teal" style={{ cursor: 'pointer' }} onClick={() => setFilter('employer')}>
          <div><div className="hero-tile-num">EMPLOYER KYC</div><div className="hero-tile-val">{employerCnt}</div></div>
          <span className="tag-chip">Pending</span>
        </div>
        <div className="mini-stat-card tile-deep" style={{ cursor: 'pointer' }} onClick={() => setFilter('job')}>
          <div><div className="hero-tile-num">JOB MODERATION</div><div className="hero-tile-val">{jobCnt}</div></div>
          <span className="tag-chip">Review</span>
        </div>
        <div className="mini-stat-card tile-plum" style={{ cursor: 'pointer' }} onClick={() => setFilter('support')}>
          <div><div className="hero-tile-num">CONTACT &amp; SUPPORT</div><div className="hero-tile-val">{supportCnt}</div></div>
          <span className="tag-chip">{reportCnt} reports</span>
        </div>
      </div>

      <div className="card list-table-card">
        <div className="list-toolbar" style={{ marginBottom: 14 }}>
          <div className="pill-tabs">
            <button className={`pill-tab ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>
              All ({items.length})
            </button>
            <button className={`pill-tab ${filter === 'unread' ? 'active' : ''}`} onClick={() => setFilter('unread')}>
              New / Unread ({unreadCount})
            </button>
            <button className={`pill-tab ${filter === 'employer' ? 'active' : ''}`} onClick={() => setFilter('employer')}>
              Employer KYC ({employerCnt})
            </button>
            <button className={`pill-tab ${filter === 'job' ? 'active' : ''}`} onClick={() => setFilter('job')}>
              Jobs ({jobCnt})
            </button>
            <button className={`pill-tab ${filter === 'support' ? 'active' : ''}`} onClick={() => setFilter('support')}>
              Contact &amp; Support ({supportCnt})
            </button>
            <button className={`pill-tab ${filter === 'report' ? 'active' : ''}`} onClick={() => setFilter('report')}>
              Reports ({reportCnt})
            </button>
            <button className={`pill-tab ${filter === 'audit' ? 'active' : ''}`} onClick={() => setFilter('audit')}>
              Audits
            </button>
          </div>
        </div>

        <div className="table-wrap directory-table-wrap">
          {filtered.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '42px 16px', color: 'var(--muted)' }}>
              No notifications in this category.
            </div>
          ) : (
            <table className="directory-table">
              <thead>
                <tr>
                  <th>Notification</th>
                  <th>Category</th>
                  <th>Time</th>
                  <th>Status</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pagedNotifs.map((item) => {
                  const Icon = notifCategoryIcon(item.category);
                  const isUnread = !readSet.has(item.id);
                  return (
                    <tr key={item.id} className={isUnread ? 'notif-row-unread' : ''}>
                      <td>
                        <div className="row-entity">
                          <div className={`notif-icon-badge ${item.severity}`}>
                            <Icon size={16} />
                          </div>
                          <div className="row-entity-meta">
                            <strong>{item.title}</strong>
                            <div className="row-entity-sub">{item.description}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="badge badge-indigo" style={{ textTransform: 'capitalize' }}>
                          {item.category}
                        </span>
                      </td>
                      <td style={{ whiteSpace: 'nowrap', color: 'var(--muted)' }}>
                        {formatNotifTime(item.createdAt)}
                      </td>
                      <td>
                        {isUnread ? (
                          <span className="badge badge-pending">
                            <span className="status-dot-sm" /> New
                          </span>
                        ) : (
                          <span className="badge badge-neutral">Read</span>
                        )}
                      </td>
                      <td className="actions-col">
                        <div className="table-actions">
                          {isUnread && (
                            <button
                              className="btn btn-outline btn-sm"
                              onClick={() => onMarkRead(item.id)}
                              title="Mark notification as read"
                            >
                              <Check size={13} /> Mark read
                            </button>
                          )}
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={() => onOpenRoute(item)}
                          >
                            Open <ArrowUpRight size={13} />
                          </button>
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
          total={filtered.length}
          onPageChange={setPage}
          onLimitChange={(next) => {
            setLimit(next);
            setPage(1);
          }}
        />
      </div>
    </div>
  );
}
