import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  Filter,
  KeyRound,
  PauseCircle,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { ConfirmActionModal, ConfirmState } from './ConfirmActionModal';
import { Pagination } from './Pagination';

function formatStatus(s?: string) {
  if (!s) return 'Active';
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function staffBadgeClass(status?: string) {
  const s = String(status || 'active').toLowerCase();
  if (s === 'active') return 'badge badge-active';
  if (s === 'suspended') return 'badge badge-pending';
  if (s === 'blocked' || s === 'inactive' || s === 'deleted') return 'badge badge-danger';
  return 'badge badge-neutral';
}

export function StaffPage({
  staff,
  currentUserId,
  onCreateStaff,
  onUpdateStaff,
  onToggleStaffStatus,
  onDeleteStaff,
}: {
  staff: any;
  currentUserId: number;
  onCreateStaff: (payload: {
    name: string;
    email: string;
    mobile: string;
    password: string;
    roleId: number;
    status: string;
  }) => Promise<void>;
  onUpdateStaff: (
    id: number,
    payload: { name: string; email: string; mobile: string; roleId: number; status: string; password?: string },
  ) => Promise<void>;
  onToggleStaffStatus: (id: number, nextStatus: 'active' | 'suspended' | 'blocked') => Promise<void>;
  onDeleteStaff: (id: number) => Promise<void>;
}) {
  const users: any[] = staff.staffUsers || [];
  const roles: any[] = staff.staffRoles || [];

  const [searchQ, setSearchQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement | null>(null);

  const [formModal, setFormModal] = useState<{ mode: 'add' | 'edit'; target?: any } | null>(null);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    mobile: '',
    password: '',
    roleId: roles[0]?.id ? Number(roles[0].id) : 1,
    status: 'active',
  });

  const [viewUser, setViewUser] = useState<any | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState('');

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
        if (!submitting) setFormModal(null);
        setViewUser(null);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [confirmBusy, submitting]);

  const filteredUsers = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== 'all' && String(u.status).toLowerCase() !== statusFilter) return false;
      if (!q) return true;
      return (
        String(u.name || '').toLowerCase().includes(q) ||
        String(u.email || '').toLowerCase().includes(q) ||
        String(u.mobile || '').toLowerCase().includes(q) ||
        String(u.role_name || '').toLowerCase().includes(q)
      );
    });
  }, [users, searchQ, statusFilter]);

  const staffTotalPages = Math.max(1, Math.ceil(filteredUsers.length / limit));
  const safeStaffPage = Math.min(page, staffTotalPages);
  const pagedUsers = filteredUsers.slice((safeStaffPage - 1) * limit, safeStaffPage * limit);

  function openAddModal() {
    setFormError('');
    setShowPw(false);
    setForm({
      name: '',
      email: '',
      mobile: '',
      password: '',
      roleId: roles[0]?.id ? Number(roles[0].id) : 1,
      status: 'active',
    });
    setFormModal({ mode: 'add' });
  }

  function openEditModal(u: any) {
    setFormError('');
    setShowPw(false);
    setForm({
      name: u.name || '',
      email: u.email || '',
      mobile: u.mobile || '',
      password: '',
      roleId: Number(u.role_id || roles[0]?.id || 1),
      status: u.status || 'active',
    });
    setFormModal({ mode: 'edit', target: u });
  }

  async function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      if (formModal?.mode === 'edit' && formModal.target) {
        await onUpdateStaff(formModal.target.id, {
          name: form.name,
          email: form.email,
          mobile: form.mobile,
          roleId: form.roleId,
          status: form.status,
          password: form.password.trim() || undefined,
        });
      } else {
        await onCreateStaff({
          name: form.name,
          email: form.email,
          mobile: form.mobile,
          password: form.password,
          roleId: form.roleId,
          status: form.status,
        });
      }
      setFormModal(null);
    } catch (err: any) {
      setFormError(err?.message || 'Operation failed');
    } finally {
      setSubmitting(false);
    }
  }

  function askStatusConfirm(u: any, nextStatus: 'active' | 'suspended' | 'blocked') {
    setConfirmError('');
    if (nextStatus === 'suspended') {
      setConfirmState({
        badge: 'SUSPEND STAFF',
        title: `Suspend ${u.name}?`,
        description: `${u.name} will be temporarily paused and prevented from signing into the Admin Console until reactivated.`,
        confirmLabel: 'Confirm Suspend',
        tone: 'warn',
        onConfirm: async () => {
          await onToggleStaffStatus(u.id, 'suspended');
          if (viewUser?.id === u.id) setViewUser({ ...u, status: 'suspended' });
        },
      });
    } else if (nextStatus === 'blocked') {
      setConfirmState({
        badge: 'BLOCK STAFF',
        title: `Block ${u.name}?`,
        description: `Blocking revokes admin portal login access immediately for ${u.name} (${u.email || u.mobile}).`,
        confirmLabel: 'Confirm Block',
        tone: 'danger',
        onConfirm: async () => {
          await onToggleStaffStatus(u.id, 'blocked');
          if (viewUser?.id === u.id) setViewUser({ ...u, status: 'blocked' });
        },
      });
    } else {
      setConfirmState({
        badge: 'ACTIVATE STAFF',
        title: `Activate ${u.name}?`,
        description: `Restore full active access for ${u.name} under the ${u.role_name} role.`,
        confirmLabel: 'Confirm Activate',
        tone: 'success',
        onConfirm: async () => {
          await onToggleStaffStatus(u.id, 'active');
          if (viewUser?.id === u.id) setViewUser({ ...u, status: 'active' });
        },
      });
    }
  }

  function askDeleteConfirm(u: any) {
    setConfirmError('');
    setConfirmState({
      badge: 'DELETE STAFF',
      title: `Delete ${u.name}?`,
      description: `This removes ${u.name} from internal Staff Accounts and revokes all access immediately. Audit history will remain intact.`,
      confirmLabel: 'Delete Staff',
      tone: 'danger',
      onConfirm: async () => {
        await onDeleteStaff(u.id);
        if (viewUser?.id === u.id) setViewUser(null);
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
    { key: 'all', label: 'All Status', dot: '#30829b' },
    { key: 'active', label: 'Active', dot: '#14b8a6' },
    { key: 'suspended', label: 'Suspended', dot: '#f59e0b' },
    { key: 'blocked', label: 'Blocked', dot: '#ef4444' },
  ];
  const activeFilterMeta = filterOptions.find((f) => f.key === statusFilter) || filterOptions[0];
  const activeViewUser = viewUser ? users.find((u) => Number(u.id) === Number(viewUser.id)) || viewUser : null;
  const viewedRole = activeViewUser ? roles.find((r) => Number(r.id) === Number(activeViewUser.role_id)) : null;
  const selectableRoles = roles.filter(
    (r) => String(r.status || 'active').toLowerCase() === 'active' || (formModal?.target && Number(r.id) === Number(formModal.target.role_id)),
  );

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <section className="page-header-card">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="stepper-icon" style={{ width: 34, height: 34 }}><Users size={16} /></span>
            <h1 className="page-header-title">Staff Directory</h1>
            <span className="badge badge-indigo">{users.length} accounts</span>
          </div>
          <p className="page-header-sub">
            Create internal staff accounts, assign RBAC roles, inspect details, suspend or delete staff members.
          </p>
        </div>

        <button className="btn btn-primary" onClick={openAddModal}>
          <UserPlus size={15} /> Add Staff
        </button>
      </section>

      <div className="card list-table-card">
        <div className="list-toolbar">
          <div className="list-search-box">
            <Search size={15} className="list-search-icon" />
            <input
              className="list-search-input"
              placeholder="Search staff name, email, mobile, role..."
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
          {filteredUsers.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--muted)' }}>
              No matching staff members found.
            </div>
          ) : (
            <table className="directory-table">
              <thead>
                <tr>
                  <th>Staff Member</th>
                  <th>Contact</th>
                  <th>Assigned Role</th>
                  <th>Status</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pagedUsers.map((u) => {
                  const isSelf = Number(u.id) === Number(currentUserId);
                  const status = String(u.status || '').toLowerCase();
                  return (
                    <tr key={u.id}>
                      <td>
                        <div className="row-entity">
                          <div className="row-avatar">{(u.name || 'ST').slice(0, 2).toUpperCase()}</div>
                          <div className="row-entity-meta">
                            <strong>{u.name}</strong>
                            <div className="row-entity-sub">
                              #{u.id} {isSelf ? '· You' : ''}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div>{u.email || '—'}</div>
                        {u.mobile && <div className="row-entity-sub">{u.mobile}</div>}
                      </td>
                      <td>
                        <span className="badge badge-indigo">{u.role_name}</span>
                      </td>
                      <td>
                        <span className={staffBadgeClass(u.status)}>
                          <span className="status-dot-sm" />
                          {formatStatus(u.status)}
                        </span>
                      </td>
                      <td className="actions-col">
                        <div className="table-actions">
                          <button className="btn btn-outline btn-sm" onClick={() => setViewUser(u)} title="View staff details">
                            <Eye size={13} /> View
                          </button>
                          <button className="btn btn-outline btn-sm" onClick={() => openEditModal(u)} title="Edit staff">
                            <Pencil size={13} /> Edit
                          </button>
                          {!isSelf && status === 'active' && (
                            <>
                              <button
                                className="btn btn-warn btn-sm"
                                onClick={() => askStatusConfirm(u, 'suspended')}
                                title="Suspend account"
                              >
                                <PauseCircle size={13} /> Suspend
                              </button>
                              <button
                                className="btn btn-danger btn-sm"
                                onClick={() => askStatusConfirm(u, 'blocked')}
                                title="Block account"
                              >
                                <Ban size={13} /> Block
                              </button>
                            </>
                          )}
                          {!isSelf && status !== 'active' && (
                            <button
                              className="btn btn-success btn-sm"
                              onClick={() => askStatusConfirm(u, 'active')}
                              title="Activate account"
                            >
                              <CheckCircle2 size={13} /> Activate
                            </button>
                          )}
                          {!isSelf && (
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => askDeleteConfirm(u)}
                              title="Delete staff member"
                              aria-label={`Delete ${u.name}`}
                            >
                              <Trash2 size={13} />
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
          page={safeStaffPage}
          limit={limit}
          total={filteredUsers.length}
          onPageChange={setPage}
          onLimitChange={(next) => {
            setLimit(next);
            setPage(1);
          }}
        />
      </div>

      {/* Slide-over View Staff Drawer */}
      {activeViewUser && (
        <div className="drawer-backdrop" onClick={() => setViewUser(null)}>
          <aside className="drawer-panel" onClick={(e) => e.stopPropagation()} aria-label="Staff Profile Drawer">
            <div className="drawer-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div className="modern-list-avatar">{(activeViewUser.name || 'ST').slice(0, 2).toUpperCase()}</div>
                <div>
                  <span className={staffBadgeClass(activeViewUser.status)} style={{ marginBottom: 4 }}>
                    <span className="status-dot-sm" />
                    {formatStatus(activeViewUser.status)}
                  </span>
                  <h3 style={{ margin: 0 }}>{activeViewUser.name}</h3>
                </div>
              </div>
              <button className="btn btn-outline btn-sm" onClick={() => setViewUser(null)} aria-label="Close drawer">
                <X size={15} />
              </button>
            </div>

            <div className="drawer-body">
              <div className="detail-grid" style={{ marginBottom: 0 }}>
                <div className="detail-item"><small>Staff ID</small><strong>#{activeViewUser.id}</strong></div>
                <div className="detail-item"><small>Assigned Role</small><strong>{activeViewUser.role_name}</strong></div>
                <div className="detail-item"><small>Email Address</small><strong>{activeViewUser.email || '—'}</strong></div>
                <div className="detail-item"><small>Mobile Number</small><strong>{activeViewUser.mobile || '—'}</strong></div>
                <div className="detail-item">
                  <small>Created On</small>
                  <strong>{activeViewUser.created_at ? new Date(activeViewUser.created_at).toLocaleDateString() : '—'}</strong>
                </div>
                <div className="detail-item">
                  <small>Last Updated</small>
                  <strong>{activeViewUser.updated_at ? new Date(activeViewUser.updated_at).toLocaleDateString() : '—'}</strong>
                </div>
              </div>

              <div className="detail-item">
                <small>Role Permissions ({viewedRole?.permissions?.length ?? 0})</small>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10, maxHeight: 280, overflowY: 'auto' }}>
                  {viewedRole?.permissions?.length > 0 ? (
                    viewedRole.permissions.map((perm: string) => (
                      <span key={perm} className="badge badge-neutral">{perm}</span>
                    ))
                  ) : (
                    <span className="badge badge-active">Inherited / Super Admin Access</span>
                  )}
                </div>
              </div>
            </div>

            <div className="drawer-footer">
              <button className="btn btn-outline btn-sm" onClick={() => openEditModal(activeViewUser)}>
                <Pencil size={13} /> Edit Staff
              </button>
              {Number(activeViewUser.id) !== Number(currentUserId) && (
                <>
                  {activeViewUser.status === 'active' ? (
                    <>
                      <button className="btn btn-warn btn-sm" onClick={() => askStatusConfirm(activeViewUser, 'suspended')}>
                        <PauseCircle size={13} /> Suspend
                      </button>
                      <button className="btn btn-danger btn-sm" onClick={() => askStatusConfirm(activeViewUser, 'blocked')}>
                        <Ban size={13} /> Block
                      </button>
                    </>
                  ) : (
                    <button className="btn btn-success btn-sm" onClick={() => askStatusConfirm(activeViewUser, 'active')}>
                      <CheckCircle2 size={13} /> Activate
                    </button>
                  )}
                  <button className="btn btn-danger btn-sm" onClick={() => askDeleteConfirm(activeViewUser)}>
                    <Trash2 size={13} /> Delete
                  </button>
                </>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Add / Edit Staff Modal */}
      {formModal && (
        <div className="modal-backdrop" onClick={() => !submitting && setFormModal(null)}>
          <div className="modal-card" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="badge badge-indigo" style={{ marginBottom: 6 }}>
                  {formModal.mode === 'add' ? 'NEW STAFF ACCOUNT' : 'EDIT STAFF ACCOUNT'}
                </span>
                <h3 style={{ margin: 0 }}>
                  {formModal.mode === 'add' ? 'Add Staff Member' : `Edit ${formModal.target?.name}`}
                </h3>
              </div>
              <button
                className="btn btn-outline btn-sm"
                type="button"
                onClick={() => setFormModal(null)}
                disabled={submitting}
                aria-label="Close"
              >
                <X size={15} />
              </button>
            </div>

            {formError && (
              <div className="alert-banner alert-error" style={{ marginBottom: 14 }}>
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleFormSubmit} style={{ display: 'grid', gap: 13 }}>
              <div className="field-group">
                <label className="field-label">Full Name</label>
                <input
                  className="input"
                  required
                  placeholder="e.g. Priya Sharma"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>

              <div className="field-group">
                <label className="field-label">Work Email</label>
                <input
                  className="input"
                  type="email"
                  required
                  placeholder="priya@sabka.app"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="field-group">
                  <label className="field-label">Mobile Number</label>
                  <input
                    className="input"
                    required
                    placeholder="9876543210"
                    value={form.mobile}
                    onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                  />
                </div>

                <div className="field-group">
                  <label className="field-label">Assigned Role</label>
                  <select
                    className="select"
                    value={form.roleId}
                    onChange={(e) => setForm({ ...form, roleId: Number(e.target.value) })}
                  >
                    {selectableRoles.map((r) => (
                      <option key={r.id} value={r.id} style={{ background: 'var(--surface)', color: 'var(--text)' }}>
                        {r.name}{String(r.status || 'active') !== 'active' ? ` (${formatStatus(r.status)})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-group">
                <label className="field-label">Account Status</label>
                <select
                  className="select"
                  value={form.status}
                  disabled={formModal.mode === 'edit' && Number(formModal.target?.id) === Number(currentUserId)}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  <option value="active" style={{ background: 'var(--surface)', color: 'var(--text)' }}>Active</option>
                  <option value="suspended" style={{ background: 'var(--surface)', color: 'var(--text)' }}>Suspended</option>
                  <option value="blocked" style={{ background: 'var(--surface)', color: 'var(--text)' }}>Blocked</option>
                </select>
              </div>

              <div className="field-group">
                <label className="field-label">
                  {formModal.mode === 'add' ? 'Password' : 'New Password (leave blank to keep current)'}
                </label>
                <div className="password-wrap">
                  <input
                    className="input"
                    type={showPw ? 'text' : 'password'}
                    required={formModal.mode === 'add'}
                    minLength={formModal.mode === 'add' || form.password.trim() ? 6 : undefined}
                    placeholder={formModal.mode === 'add' ? 'Min 6 characters' : 'Optional — min 6 characters'}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                  />
                  <button
                    type="button"
                    className="icon-toggle-btn"
                    onClick={() => setShowPw((s) => !s)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                  >
                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                <button type="button" className="btn btn-outline" onClick={() => setFormModal(null)} disabled={submitting}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {formModal.mode === 'add' ? <UserPlus size={14} /> : <CheckCircle2 size={14} />}
                  {submitting ? 'Saving...' : formModal.mode === 'add' ? 'Create Staff Account' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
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

export function RolesPage({
  staff,
  onCreateRole,
  onUpdateRole,
  onToggleRoleStatus,
  onDeleteRole,
}: {
  staff: any;
  onCreateRole: (payload: { name: string; status: string; permissions: string[] }) => Promise<void>;
  onUpdateRole: (id: number, payload: { name: string; status: string; permissions: string[] }) => Promise<void>;
  onToggleRoleStatus: (id: number, nextStatus: 'active' | 'suspended' | 'inactive') => Promise<void>;
  onDeleteRole: (id: number) => Promise<void>;
}) {
  const roles: any[] = staff.staffRoles || [];
  const staffUsers: any[] = staff.staffUsers || [];
  const availablePermissions: string[] = staff.availablePermissions || [];

  const [roleSearch, setRoleSearch] = useState('');
  const [roleStatusFilter, setRoleStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [roleFilterOpen, setRoleFilterOpen] = useState(false);
  const roleFilterRef = useRef<HTMLDivElement | null>(null);

  const [formModal, setFormModal] = useState<{ mode: 'add' | 'edit'; target?: any } | null>(null);
  const [roleName, setRoleName] = useState('');
  const [roleStatus, setRoleStatus] = useState('active');
  const [selectedPerms, setSelectedPerms] = useState<string[]>([]);
  const [permQuery, setPermQuery] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [viewRole, setViewRole] = useState<any | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState('');

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (roleFilterRef.current && !roleFilterRef.current.contains(e.target as Node)) {
        setRoleFilterOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setRoleFilterOpen(false);
        if (!confirmBusy) setConfirmState(null);
        if (!submitting) setFormModal(null);
        setViewRole(null);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [confirmBusy, submitting]);

  const filteredRoles = useMemo(() => {
    const q = roleSearch.trim().toLowerCase();
    return roles.filter((r) => {
      const st = String(r.status || 'active').toLowerCase();
      if (roleStatusFilter !== 'all' && st !== roleStatusFilter) return false;
      if (!q) return true;
      return (
        String(r.name || '').toLowerCase().includes(q) ||
        (r.permissions || []).some((p: string) => p.toLowerCase().includes(q))
      );
    });
  }, [roles, roleSearch, roleStatusFilter]);

  const roleTotalPages = Math.max(1, Math.ceil(filteredRoles.length / limit));
  const safeRolePage = Math.min(page, roleTotalPages);
  const pagedRoles = filteredRoles.slice((safeRolePage - 1) * limit, safeRolePage * limit);

  const groupedPermissions = useMemo(() => {
    const pq = permQuery.trim().toLowerCase();
    const groups = new Map<string, string[]>();
    for (const perm of availablePermissions) {
      if (pq && !perm.toLowerCase().includes(pq)) continue;
      const dashIdx = perm.indexOf('-');
      const moduleName = dashIdx > 0 ? perm.slice(0, dashIdx).trim() : 'General';
      const list = groups.get(moduleName) || [];
      list.push(perm);
      groups.set(moduleName, list);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [availablePermissions, permQuery]);

  function openAddRoleModal() {
    setFormError('');
    setPermQuery('');
    setRoleName('');
    setRoleStatus('active');
    setSelectedPerms([]);
    setFormModal({ mode: 'add' });
  }

  function openEditRoleModal(r: any) {
    setFormError('');
    setPermQuery('');
    setRoleName(r.name || '');
    setRoleStatus(String(r.status || 'active'));
    setSelectedPerms(Array.isArray(r.permissions) ? r.permissions : []);
    setFormModal({ mode: 'edit', target: r });
  }

  function togglePermission(perm: string) {
    setSelectedPerms((prev) => (prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]));
  }

  function toggleModuleGroup(modulePerms: string[]) {
    const allSelected = modulePerms.every((p) => selectedPerms.includes(p));
    if (allSelected) {
      setSelectedPerms((prev) => prev.filter((p) => !modulePerms.includes(p)));
    } else {
      setSelectedPerms((prev) => Array.from(new Set([...prev, ...modulePerms])));
    }
  }

  async function handleRoleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      if (formModal?.mode === 'edit' && formModal.target) {
        await onUpdateRole(formModal.target.id, { name: roleName, status: roleStatus, permissions: selectedPerms });
      } else {
        await onCreateRole({ name: roleName, status: roleStatus, permissions: selectedPerms });
      }
      setFormModal(null);
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save role');
    } finally {
      setSubmitting(false);
    }
  }

  function askRoleStatusConfirm(r: any, nextStatus: 'active' | 'suspended' | 'inactive') {
    setConfirmError('');
    if (nextStatus === 'suspended') {
      setConfirmState({
        badge: 'SUSPEND ROLE',
        title: `Suspend role "${r.name}"?`,
        description: `Suspending "${r.name}" marks this role as suspended and prevents assigning new staff members to it.`,
        confirmLabel: 'Confirm Suspend Role',
        tone: 'warn',
        onConfirm: async () => {
          await onToggleRoleStatus(r.id, 'suspended');
        },
      });
    } else if (nextStatus === 'inactive') {
      setConfirmState({
        badge: 'DEACTIVATE ROLE',
        title: `Deactivate role "${r.name}"?`,
        description: `Marking "${r.name}" as inactive disables assigning this role until reactivated.`,
        confirmLabel: 'Confirm Deactivate',
        tone: 'danger',
        onConfirm: async () => {
          await onToggleRoleStatus(r.id, 'inactive');
        },
      });
    } else {
      setConfirmState({
        badge: 'ACTIVATE ROLE',
        title: `Activate role "${r.name}"?`,
        description: `Restore active status for "${r.name}" so staff members can be assigned to it.`,
        confirmLabel: 'Confirm Activate Role',
        tone: 'success',
        onConfirm: async () => {
          await onToggleRoleStatus(r.id, 'active');
        },
      });
    }
  }

  function askDeleteRoleConfirm(r: any) {
    setConfirmError('');
    setConfirmState({
      badge: 'DELETE ROLE',
      title: `Delete role "${r.name}"?`,
      description: `Deleting "${r.name}" removes this role and all ${r.permission_count || 0} permission bindings. Only unassigned custom roles can be deleted.`,
      confirmLabel: 'Confirm Delete Role',
      tone: 'danger',
      onConfirm: async () => {
        await onDeleteRole(r.id);
        if (viewRole?.id === r.id) setViewRole(null);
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

  const activeViewRole = viewRole ? roles.find((r) => Number(r.id) === Number(viewRole.id)) || viewRole : null;
  const assignedUsersForView = activeViewRole
    ? staffUsers.filter((u) => Number(u.role_id) === Number(activeViewRole.id))
    : [];

  const roleFilterOptions = [
    { key: 'all', label: 'All Status', dot: '#30829b' },
    { key: 'active', label: 'Active', dot: '#14b8a6' },
    { key: 'suspended', label: 'Suspended', dot: '#f59e0b' },
    { key: 'inactive', label: 'Inactive', dot: '#ef4444' },
  ];
  const activeRoleFilterMeta = roleFilterOptions.find((f) => f.key === roleStatusFilter) || roleFilterOptions[0];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <section className="page-header-card">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="stepper-icon" style={{ width: 34, height: 34 }}><ShieldCheck size={16} /></span>
            <h1 className="page-header-title">RBAC Roles &amp; Permissions</h1>
            <span className="badge badge-indigo">
              {roles.length} roles · {availablePermissions.length} scopes
            </span>
          </div>
          <p className="page-header-sub">
            Create custom admin roles, configure granular module permissions, inspect assigned staff, or remove unused roles.
          </p>
        </div>

        <button className="btn btn-primary" onClick={openAddRoleModal}>
          <Plus size={15} /> Add Role
        </button>
      </section>

      <div className="card list-table-card">
        <div className="list-toolbar">
          <div className="list-search-box">
            <Search size={15} className="list-search-icon" />
            <input
              className="list-search-input"
              placeholder="Search role name or permission (e.g. Employer-View)..."
              value={roleSearch}
              onChange={(e) => {
                setRoleSearch(e.target.value);
                setPage(1);
              }}
            />
            {roleSearch && (
              <button
                type="button"
                className="list-search-clear"
                onClick={() => {
                  setRoleSearch('');
                  setPage(1);
                }}
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="list-filter-controls">
            <div className="list-filter-dropdown" ref={roleFilterRef}>
              <button
                type="button"
                className={`list-filter-btn ${roleFilterOpen ? 'open' : ''}`}
                onClick={() => setRoleFilterOpen((o) => !o)}
              >
                <span className="list-filter-btn-left">
                  <Filter size={14} className="filter-select-icon" />
                  <span className="list-filter-prefix">Status:</span>
                  <span className="status-dot-sm" style={{ background: activeRoleFilterMeta.dot }} />
                  <span>{activeRoleFilterMeta.label}</span>
                </span>
                <ChevronDown
                  size={14}
                  className="filter-select-icon"
                  style={{ transform: roleFilterOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s ease' }}
                />
              </button>

              {roleFilterOpen && (
                <div className="list-filter-menu">
                  {roleFilterOptions.map((f) => {
                    const selected = roleStatusFilter === f.key;
                    return (
                      <button
                        key={f.key}
                        type="button"
                        className={`list-filter-option ${selected ? 'active' : ''}`}
                        onClick={() => {
                          setRoleStatusFilter(f.key);
                          setPage(1);
                          setRoleFilterOpen(false);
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

            {(roleStatusFilter !== 'all' || roleSearch.trim() !== '') && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setRoleStatusFilter('all');
                  setRoleSearch('');
                  setPage(1);
                }}
              >
                <RotateCcw size={13} /> Reset
              </button>
            )}
          </div>
        </div>

        <div className="table-wrap directory-table-wrap">
          {filteredRoles.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--muted)' }}>
              No matching roles found.
            </div>
          ) : (
            <table className="directory-table">
              <thead>
                <tr>
                  <th>Role</th>
                  <th>Assigned Staff</th>
                  <th>Permissions</th>
                  <th>Status</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pagedRoles.map((r) => {
                  const isCore = Number(r.id) === 1;
                  const roleSt = String(r.status || 'active').toLowerCase();
                  return (
                    <tr key={r.id}>
                      <td>
                        <div className="row-entity">
                          <div className="row-avatar"><Shield size={15} /></div>
                          <div className="row-entity-meta">
                            <strong>{r.name}</strong>
                            <div className="row-entity-sub">Role #{r.id} · {r.type || 'private'}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="badge badge-indigo">{Number(r.staff_count ?? 0)} staff</span>
                      </td>
                      <td>
                        <span className="badge badge-neutral">
                          <KeyRound size={12} /> {Number(r.permission_count ?? 0)} permissions
                        </span>
                      </td>
                      <td>
                        <span className={staffBadgeClass(roleSt)}>
                          <span className="status-dot-sm" />
                          {formatStatus(roleSt)}
                        </span>
                      </td>
                      <td className="actions-col">
                        <div className="table-actions">
                          <button className="btn btn-outline btn-sm" onClick={() => setViewRole(r)} title="View permissions & staff">
                            <Eye size={13} /> View
                          </button>
                          <button className="btn btn-outline btn-sm" onClick={() => openEditRoleModal(r)} title="Edit role & permissions">
                            <Pencil size={13} /> Edit
                          </button>
                          {!isCore && roleSt === 'active' && (
                            <button
                              className="btn btn-warn btn-sm"
                              onClick={() => askRoleStatusConfirm(r, 'suspended')}
                              title="Suspend role"
                            >
                              <PauseCircle size={13} /> Suspend
                            </button>
                          )}
                          {!isCore && roleSt !== 'active' && (
                            <button
                              className="btn btn-success btn-sm"
                              onClick={() => askRoleStatusConfirm(r, 'active')}
                              title="Activate role"
                            >
                              <CheckCircle2 size={13} /> Activate
                            </button>
                          )}
                          {!isCore && (
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => askDeleteRoleConfirm(r)}
                              title="Delete role"
                              aria-label={`Delete ${r.name}`}
                            >
                              <Trash2 size={13} />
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
          page={safeRolePage}
          limit={limit}
          total={filteredRoles.length}
          onPageChange={setPage}
          onLimitChange={(next) => {
            setLimit(next);
            setPage(1);
          }}
        />
      </div>

      {/* Slide-over View Role Drawer */}
      {activeViewRole && (
        <div className="drawer-backdrop" onClick={() => setViewRole(null)}>
          <aside className="drawer-panel" onClick={(e) => e.stopPropagation()} aria-label="Role Details Drawer">
            <div className="drawer-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div className="modern-list-avatar"><Shield size={18} /></div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <span className="badge badge-indigo">ROLE #{activeViewRole.id}</span>
                    <span className={staffBadgeClass(activeViewRole.status || 'active')}>
                      <span className="status-dot-sm" />
                      {formatStatus(activeViewRole.status || 'active')}
                    </span>
                  </div>
                  <h3 style={{ margin: 0 }}>{activeViewRole.name}</h3>
                </div>
              </div>
              <button className="btn btn-outline btn-sm" onClick={() => setViewRole(null)} aria-label="Close drawer">
                <X size={15} />
              </button>
            </div>

            <div className="drawer-body">
              <div className="detail-grid" style={{ marginBottom: 0 }}>
                <div className="detail-item"><small>Scope Type</small><strong style={{ textTransform: 'capitalize' }}>{activeViewRole.type}</strong></div>
                <div className="detail-item"><small>Assigned Staff</small><strong>{assignedUsersForView.length} users</strong></div>
                <div className="detail-item"><small>Permission Scopes</small><strong>{(activeViewRole.permissions || []).length} enabled</strong></div>
                <div className="detail-item"><small>Created By</small><strong>{activeViewRole.created_by || 'admin'}</strong></div>
              </div>

              <div className="detail-item">
                <small>Assigned Staff Members ({assignedUsersForView.length})</small>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                  {assignedUsersForView.length > 0 ? (
                    assignedUsersForView.map((u) => (
                      <span key={u.id} className="badge badge-indigo">{u.name}</span>
                    ))
                  ) : (
                    <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>No staff assigned to this role yet.</span>
                  )}
                </div>
              </div>

              <div className="detail-item">
                <small>Enabled Permissions ({(activeViewRole.permissions || []).length})</small>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10, maxHeight: 300, overflowY: 'auto' }}>
                  {(activeViewRole.permissions || []).length > 0 ? (
                    activeViewRole.permissions.map((perm: string) => (
                      <span key={perm} className="badge badge-neutral">{perm}</span>
                    ))
                  ) : (
                    <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>No explicit permissions attached.</span>
                  )}
                </div>
              </div>
            </div>

            <div className="drawer-footer">
              <button className="btn btn-outline btn-sm" onClick={() => openEditRoleModal(activeViewRole)}>
                <Pencil size={13} /> Edit Role
              </button>
              {Number(activeViewRole.id) !== 1 && (
                <>
                  {String(activeViewRole.status || 'active') === 'active' ? (
                    <button className="btn btn-warn btn-sm" onClick={() => askRoleStatusConfirm(activeViewRole, 'suspended')}>
                      <PauseCircle size={13} /> Suspend
                    </button>
                  ) : (
                    <button className="btn btn-success btn-sm" onClick={() => askRoleStatusConfirm(activeViewRole, 'active')}>
                      <CheckCircle2 size={13} /> Activate
                    </button>
                  )}
                  <button className="btn btn-danger btn-sm" onClick={() => askDeleteRoleConfirm(activeViewRole)}>
                    <Trash2 size={13} /> Delete Role
                  </button>
                </>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Add / Edit Role Modal */}
      {formModal && (
        <div className="modal-backdrop" onClick={() => !submitting && setFormModal(null)}>
          <div className="modal-card" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="badge badge-indigo" style={{ marginBottom: 6 }}>
                  {formModal.mode === 'add' ? 'NEW RBAC ROLE' : 'EDIT RBAC ROLE'}
                </span>
                <h3 style={{ margin: 0 }}>
                  {formModal.mode === 'add' ? 'Create Staff Role' : `Edit ${formModal.target?.name}`}
                </h3>
              </div>
              <button
                className="btn btn-outline btn-sm"
                type="button"
                onClick={() => setFormModal(null)}
                disabled={submitting}
                aria-label="Close"
              >
                <X size={15} />
              </button>
            </div>

            {formError && (
              <div className="alert-banner alert-error" style={{ marginBottom: 14 }}>
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleRoleSubmit} style={{ display: 'grid', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 12 }}>
                <div className="field-group">
                  <label className="field-label">Role Name</label>
                  <input
                    className="input"
                    required
                    placeholder="e.g. KYC & Job Moderator"
                    value={roleName}
                    onChange={(e) => setRoleName(e.target.value)}
                  />
                </div>

                <div className="field-group">
                  <label className="field-label">Role Status</label>
                  <select
                    className="select"
                    value={roleStatus}
                    disabled={formModal.mode === 'edit' && Number(formModal.target?.id) === 1}
                    onChange={(e) => setRoleStatus(e.target.value)}
                  >
                    <option value="active" style={{ background: 'var(--surface)', color: 'var(--text)' }}>Active</option>
                    <option value="suspended" style={{ background: 'var(--surface)', color: 'var(--text)' }}>Suspended</option>
                    <option value="inactive" style={{ background: 'var(--surface)', color: 'var(--text)' }}>Inactive</option>
                  </select>
                </div>
              </div>

              <div className="field-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <label className="field-label">
                    Assign Permissions ({selectedPerms.length} / {availablePermissions.length} selected)
                  </label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setSelectedPerms([...availablePermissions])}
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setSelectedPerms([])}
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <input
                  className="input"
                  style={{ marginBottom: 6 }}
                  placeholder="Filter permissions by module or action..."
                  value={permQuery}
                  onChange={(e) => setPermQuery(e.target.value)}
                />

                <div className="perm-module-list">
                  {groupedPermissions.map(([moduleName, perms]) => {
                    const allChecked = perms.every((p) => selectedPerms.includes(p));
                    return (
                      <div key={moduleName} className="perm-module-card">
                        <div className="perm-module-head">
                          <strong>{moduleName}</strong>
                          <button
                            type="button"
                            className="notif-mark-btn"
                            onClick={() => toggleModuleGroup(perms)}
                          >
                            {allChecked ? 'Unselect group' : 'Select group'} ({perms.filter((p) => selectedPerms.includes(p)).length}/{perms.length})
                          </button>
                        </div>
                        <div className="perm-checkbox-grid">
                          {perms.map((perm) => {
                            const checked = selectedPerms.includes(perm);
                            const actionLabel = perm.includes('-') ? perm.slice(perm.indexOf('-') + 1).trim() : perm;
                            return (
                              <label key={perm} className={`perm-check-label ${checked ? 'checked' : ''}`}>
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => togglePermission(perm)}
                                />
                                <span>{actionLabel}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-outline" onClick={() => setFormModal(null)} disabled={submitting}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {formModal.mode === 'add' ? <Plus size={14} /> : <CheckCircle2 size={14} />}
                  {submitting ? 'Saving...' : formModal.mode === 'add' ? 'Create Role' : 'Save Role Changes'}
                </button>
              </div>
            </form>
          </div>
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
