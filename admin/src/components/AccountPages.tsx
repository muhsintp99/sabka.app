import { Activity, LogOut, Moon, PanelLeftClose, PanelLeftOpen, RefreshCw, Settings, Shield, ShieldCheck, Sliders, Sun, User } from 'lucide-react';
import { AdminUser, HealthStatus, TabKey } from '../types';

export function SettingsPage({
  theme,
  onToggleTheme,
  sidebarCollapsed,
  onToggleSidebar,
  health,
  busy,
  onRefreshHealth,
  onNavigate,
}: {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  health: HealthStatus | null;
  busy: boolean;
  onRefreshHealth: () => void;
  onNavigate: (tab: TabKey) => void;
}) {
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <section className="page-header-card">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="stepper-icon" style={{ width: 34, height: 34 }}><Settings size={16} /></span>
            <h1 className="page-header-title">Console Settings</h1>
            <span className="badge badge-indigo">Preferences</span>
          </div>
          <p className="page-header-sub">
            Configure admin console appearance, sidebar layout, governance shortcuts, and live service diagnostics.
          </p>
        </div>

        <div className="pill-tabs">
          <button className="pill-tab active" onClick={() => onNavigate('settings')}>Console Settings</button>
          <button className="pill-tab" onClick={() => onNavigate('profile')}>My Profile</button>
        </div>
      </section>

      <div className="split-grid">
        <div className="card" style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
          <h3 style={{ margin: 0 }}>Appearance &amp; Layout</h3>

          <div className="plan-row">
            <div>
              <strong>Color Theme</strong>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                Current: {theme === 'dark' ? 'Dark Mode (#632e75 / #3e1c49 / #30829b)' : 'Warm Editorial Light Mode'}
              </div>
            </div>
            <button className="btn btn-primary btn-sm" onClick={onToggleTheme}>
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              Switch to {theme === 'dark' ? 'Light' : 'Dark'}
            </button>
          </div>

          <div className="plan-row">
            <div>
              <strong>Sidebar Navigation Mode</strong>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                Current: {sidebarCollapsed ? 'Collapsed Icon Rail (80px)' : 'Expanded Navigation (256px)'}
              </div>
            </div>
            <button className="btn btn-outline btn-sm" onClick={onToggleSidebar}>
              {sidebarCollapsed ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}
              {sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            </button>
          </div>
        </div>

        <div className="card" style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
          <h3 style={{ margin: 0 }}>Platform Governance Shortcuts</h3>

          <div className="plan-row">
            <div>
              <strong>AI Matchmaking Rules</strong>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>Adjust 6-factor scoring weights</div>
            </div>
            <button className="btn btn-outline btn-sm" onClick={() => onNavigate('matching')}>
              <Sliders size={14} /> Open Rules
            </button>
          </div>

          <div className="plan-row">
            <div>
              <strong>Staff &amp; RBAC Roles</strong>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>Manage internal staff accounts &amp; permissions</div>
            </div>
            <button className="btn btn-outline btn-sm" onClick={() => onNavigate('staff')}>
              <Shield size={14} /> Open Staff
            </button>
          </div>

          <div className="plan-row">
            <div>
              <strong>Admin Audit Logs</strong>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>Review recent moderation &amp; admin changes</div>
            </div>
            <button className="btn btn-outline btn-sm" onClick={() => onNavigate('audits')}>
              <Activity size={14} /> Open Logs
            </button>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="toolbar" style={{ marginBottom: 14 }}>
          <div>
            <h3 style={{ margin: 0 }}>Connected Services &amp; Diagnostics</h3>
            <div style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 2 }}>
              Live status reported by the SABKA NestJS API, MySQL database, and Python AI microservice.
            </div>
          </div>
          <button className="btn btn-outline btn-sm" onClick={onRefreshHealth} disabled={busy}>
            <RefreshCw size={14} /> {busy ? 'Checking...' : 'Refresh Health'}
          </button>
        </div>

        <div className="detail-grid" style={{ marginBottom: 0 }}>
          <div className="detail-item">
            <small>Backend API</small>
            <strong>{health?.status ? health.status.toUpperCase() : 'UNREACHABLE'}</strong>
          </div>
          <div className="detail-item">
            <small>MySQL Database</small>
            <strong>
              {health?.database?.connected
                ? `Connected (${health.database.tableCount ?? 0} tables)`
                : 'Disconnected'}
            </strong>
          </div>
          <div className="detail-item">
            <small>AI Matching Engine</small>
            <strong>{health?.aiService?.connected ? 'Connected (Port 4041)' : 'Offline'}</strong>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProfilePage({
  user,
  initials,
  onNavigate,
  onLogout,
}: {
  user: AdminUser;
  initials: string;
  onNavigate: (tab: TabKey) => void;
  onLogout: () => void;
}) {
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <section className="page-header-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div className="modern-list-avatar" style={{ width: 52, height: 52, fontSize: 17, borderRadius: 14 }}>
            {initials}
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h1 className="page-header-title">{user.name}</h1>
              <span className="badge badge-indigo">
                <ShieldCheck size={12} /> {user.roleName}
              </span>
            </div>
            <p className="page-header-sub">
              {user.email || user.mobile || 'Administrator Account'} · Role Type: <code>{user.roleType}</code>
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div className="pill-tabs">
            <button className="pill-tab" onClick={() => onNavigate('settings')}>Console Settings</button>
            <button className="pill-tab active" onClick={() => onNavigate('profile')}>My Profile</button>
          </div>
          <button className="btn btn-danger btn-sm" onClick={onLogout}>
            <LogOut size={14} /> Logout
          </button>
        </div>
      </section>

      <div className="split-grid">
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <User size={17} color="var(--accent)" />
            <h3 style={{ margin: 0 }}>Account Identity</h3>
          </div>
          <div className="detail-grid" style={{ marginBottom: 0 }}>
            <div className="detail-item"><small>Full Name</small><strong>{user.name}</strong></div>
            <div className="detail-item"><small>Admin ID</small><strong>#{user.sub}</strong></div>
            <div className="detail-item"><small>Assigned Role</small><strong>{user.roleName}</strong></div>
            <div className="detail-item"><small>Role Scope</small><strong>{user.roleType}</strong></div>
            <div className="detail-item"><small>Email Address</small><strong>{user.email || '—'}</strong></div>
            <div className="detail-item"><small>Mobile Number</small><strong>{user.mobile || '—'}</strong></div>
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={17} color="var(--accent)" />
              <h3 style={{ margin: 0 }}>Assigned Permissions</h3>
            </div>
            <span className="badge badge-neutral">{user.permissions?.length || 0} scopes</span>
          </div>

          <div className="detail-item">
            <small>RBAC Capabilities</small>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginTop: 10, maxHeight: 240, overflowY: 'auto' }}>
              {user.permissions && user.permissions.length > 0 ? (
                user.permissions.map((p) => (
                  <span key={p} className="badge badge-neutral">{p}</span>
                ))
              ) : (
                <span className="badge badge-active">Super Admin Full Access</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
