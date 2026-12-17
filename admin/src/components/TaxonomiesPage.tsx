import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  Filter,
  FolderKanban,
  Layers,
  PauseCircle,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Tags,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmActionModal, ConfirmState } from './ConfirmActionModal';
import { Pagination } from './Pagination';

export type TaxSubTab = 'skills' | 'industries' | 'job_roles' | 'categories';

interface TaxonomiesPageProps {
  mode: TaxSubTab;
  taxonomies: { skills?: any[]; industries?: any[]; jobRoles?: any[]; categories?: any[] };
  onCreateEntry: (type: TaxSubTab, payload: { name: string; label?: string; status: string }) => Promise<void>;
  onUpdateEntry: (type: TaxSubTab, id: number, payload: { name: string; label?: string; status: string }) => Promise<void>;
  onToggleEntryStatus: (type: TaxSubTab, id: number, nextStatus: 'active' | 'suspended' | 'inactive') => Promise<void>;
  onDeleteEntry: (type: TaxSubTab, id: number) => Promise<void>;
}

function formatStatus(s?: string) {
  if (!s) return 'Active';
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function taxBadgeClass(status?: string) {
  const s = String(status || 'active').toLowerCase();
  if (s === 'active') return 'badge badge-active';
  if (s === 'suspended') return 'badge badge-pending';
  return 'badge badge-danger';
}

export function TaxonomiesPage({
  mode,
  taxonomies,
  onCreateEntry,
  onUpdateEntry,
  onToggleEntryStatus,
  onDeleteEntry,
}: TaxonomiesPageProps) {
  const rawItems: any[] =
    mode === 'skills'
      ? taxonomies.skills || []
      : mode === 'industries'
        ? taxonomies.industries || []
        : mode === 'categories'
          ? taxonomies.categories || []
          : taxonomies.jobRoles || [];

  const [searchQ, setSearchQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement | null>(null);

  const [formModal, setFormModal] = useState<{ mode: 'add' | 'edit'; target?: any } | null>(null);
  const [formName, setFormName] = useState('');
  const [formLabel, setFormLabel] = useState('');
  const [formStatus, setFormStatus] = useState('active');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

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
    setFormModal(null);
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
        if (!submitting) setFormModal(null);
        setViewItem(null);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [confirmBusy, submitting]);

  const meta =
    mode === 'skills'
      ? {
          title: 'Skills Loaded',
          singular: 'Skill',
          subtitle: 'Standardized candidate and job skills powering CV extraction & AI skill scoring.',
          icon: Tags,
          placeholder: 'Search skill name...',
        }
      : mode === 'industries'
        ? {
            title: 'Industries',
            singular: 'Industry',
            subtitle: 'Master industry categories used across employer registration and job classification.',
            icon: Layers,
            placeholder: 'Search industry name...',
          }
        : mode === 'categories'
          ? {
              title: 'Categories',
              singular: 'Category',
              subtitle: 'Core job categories and departments powering job search, category cards, and role grouping.',
              icon: FolderKanban,
              placeholder: 'Search category name...',
            }
          : {
              title: 'Job Roles Loaded',
              singular: 'Job Role',
              subtitle: 'Canonical job role titles and labels powering search and role-matching accuracy.',
              icon: Briefcase,
              placeholder: 'Search job role name or label...',
            };

  const Icon = meta.icon;

  const filteredItems = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return rawItems.filter((item) => {
      const st = String(item.status || 'active').toLowerCase();
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      return (
        String(item.name || '').toLowerCase().includes(q) ||
        String(item.label || '').toLowerCase().includes(q) ||
        `#${item.id}`.includes(q)
      );
    });
  }, [rawItems, searchQ, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / limit));
  const safePage = Math.min(page, totalPages);
  const pagedItems = filteredItems.slice((safePage - 1) * limit, safePage * limit);

  function openAddModal() {
    setFormError('');
    setFormName('');
    setFormLabel('');
    setFormStatus('active');
    setFormModal({ mode: 'add' });
  }

  function openEditModal(item: any) {
    setFormError('');
    setFormName(item.name || '');
    setFormLabel(item.label || item.name || '');
    setFormStatus(String(item.status || 'active'));
    setFormModal({ mode: 'edit', target: item });
  }

  async function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      if (formModal?.mode === 'edit' && formModal.target) {
        await onUpdateEntry(mode, formModal.target.id, {
          name: formName,
          label: mode === 'job_roles' ? formLabel : undefined,
          status: formStatus,
        });
      } else {
        await onCreateEntry(mode, {
          name: formName,
          label: mode === 'job_roles' ? formLabel : undefined,
          status: formStatus,
        });
      }
      setFormModal(null);
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save entry');
    } finally {
      setSubmitting(false);
    }
  }

  function askStatusConfirm(item: any, nextStatus: 'active' | 'suspended' | 'inactive') {
    setConfirmError('');
    if (nextStatus === 'suspended') {
      setConfirmState({
        badge: `SUSPEND ${meta.singular.toUpperCase()}`,
        title: `Suspend "${item.name}"?`,
        description: `Suspending "${item.name}" pauses it from new ${meta.singular.toLowerCase()} selections until reactivated.`,
        confirmLabel: 'Confirm Suspend',
        tone: 'warn',
        onConfirm: async () => {
          await onToggleEntryStatus(mode, item.id, 'suspended');
        },
      });
    } else if (nextStatus === 'inactive') {
      setConfirmState({
        badge: `DEACTIVATE ${meta.singular.toUpperCase()}`,
        title: `Deactivate "${item.name}"?`,
        description: `Marking "${item.name}" inactive disables it cleanly across new listings while preserving existing records.`,
        confirmLabel: 'Confirm Deactivate',
        tone: 'danger',
        onConfirm: async () => {
          await onToggleEntryStatus(mode, item.id, 'inactive');
        },
      });
    } else {
      setConfirmState({
        badge: `ACTIVATE ${meta.singular.toUpperCase()}`,
        title: `Activate "${item.name}"?`,
        description: `Restore active visibility for "${item.name}" across the platform.`,
        confirmLabel: 'Confirm Activate',
        tone: 'success',
        onConfirm: async () => {
          await onToggleEntryStatus(mode, item.id, 'active');
        },
      });
    }
  }

  function askDeleteConfirm(item: any) {
    setConfirmError('');
    setConfirmState({
      badge: `DELETE ${meta.singular.toUpperCase()}`,
      title: `Delete "${item.name}"?`,
      description: `This removes "${item.name}" from active ${meta.title.toLowerCase()} directory management.`,
      confirmLabel: `Delete ${meta.singular}`,
      tone: 'danger',
      onConfirm: async () => {
        await onDeleteEntry(mode, item.id);
        if (viewItem?.id === item.id) setViewItem(null);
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
    { key: 'inactive', label: 'Inactive', dot: '#ef4444' },
  ];
  const activeFilterMeta = filterOptions.find((f) => f.key === statusFilter) || filterOptions[0];
  const activeViewItem = viewItem ? rawItems.find((r) => r.id === viewItem.id) || viewItem : null;

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <section className="page-header-card">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="stepper-icon" style={{ width: 34, height: 34 }}><Icon size={16} /></span>
            <h1 className="page-header-title">{meta.title}</h1>
            <span className="badge badge-indigo">{rawItems.length} entries</span>
          </div>
          <p className="page-header-sub">{meta.subtitle}</p>
        </div>

        <button className="btn btn-primary" onClick={openAddModal}>
          <Plus size={15} /> Add {meta.singular}
        </button>
      </section>

      <div className="card list-table-card">
        <div className="list-toolbar">
          <div className="list-search-box">
            <Search size={15} className="list-search-icon" />
            <input
              className="list-search-input"
              placeholder={meta.placeholder}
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
              No matching {meta.title.toLowerCase()} entries found.
            </div>
          ) : (
            <table className="directory-table">
              <thead>
                <tr>
                  <th>{meta.singular} Name</th>
                  {mode === 'job_roles' && <th>Display Label</th>}
                  {mode === 'categories' && <th>Linked Roles</th>}
                  <th>Status</th>
                  <th>Last Updated</th>
                  <th className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pagedItems.map((item) => {
                  const st = String(item.status || 'active').toLowerCase();
                  return (
                    <tr key={item.id}>
                      <td>
                        <div className="row-entity">
                          <div className="row-avatar"><Icon size={15} /></div>
                          <div className="row-entity-meta">
                            <strong>{item.name}</strong>
                            <div className="row-entity-sub">#{item.id}</div>
                          </div>
                        </div>
                      </td>
                      {mode === 'job_roles' && <td>{item.label || item.name}</td>}
                      {mode === 'categories' && (
                        <td>
                          <span className="badge badge-indigo">{Number(item.role_count || 0)} roles</span>
                        </td>
                      )}
                      <td>
                        <span className={taxBadgeClass(st)}>
                          <span className="status-dot-sm" />
                          {formatStatus(st)}
                        </span>
                      </td>
                      <td style={{ whiteSpace: 'nowrap', color: 'var(--muted)' }}>
                        {item.updated_at ? new Date(item.updated_at).toLocaleDateString() : item.created_at ? new Date(item.created_at).toLocaleDateString() : '—'}
                      </td>
                      <td className="actions-col">
                        <div className="table-actions">
                          <button className="btn btn-outline btn-sm" onClick={() => setViewItem(item)} title={`View ${meta.singular}`}>
                            <Eye size={13} /> View
                          </button>
                          <button className="btn btn-outline btn-sm" onClick={() => openEditModal(item)} title={`Edit ${meta.singular}`}>
                            <Pencil size={13} /> Edit
                          </button>
                          {st === 'active' ? (
                            <button
                              className="btn btn-warn btn-sm"
                              onClick={() => askStatusConfirm(item, 'suspended')}
                              title="Suspend"
                            >
                              <PauseCircle size={13} /> Suspend
                            </button>
                          ) : (
                            <button
                              className="btn btn-success btn-sm"
                              onClick={() => askStatusConfirm(item, 'active')}
                              title="Activate"
                            >
                              <CheckCircle2 size={13} /> Activate
                            </button>
                          )}
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => askDeleteConfirm(item)}
                            title={`Delete ${meta.singular}`}
                            aria-label={`Delete ${item.name}`}
                          >
                            <Trash2 size={13} />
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
          total={filteredItems.length}
          onPageChange={setPage}
          onLimitChange={(next) => {
            setLimit(next);
            setPage(1);
          }}
        />
      </div>

      {/* Slide-over View Taxonomy Drawer */}
      {activeViewItem && (
        <div className="drawer-backdrop" onClick={() => setViewItem(null)}>
          <aside className="drawer-panel" onClick={(e) => e.stopPropagation()} aria-label={`${meta.singular} Drawer`}>
            <div className="drawer-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div className="modern-list-avatar"><Icon size={18} /></div>
                <div>
                  <span className={taxBadgeClass(activeViewItem.status)} style={{ marginBottom: 4 }}>
                    <span className="status-dot-sm" />
                    {formatStatus(activeViewItem.status)}
                  </span>
                  <h3 style={{ margin: 0 }}>{activeViewItem.name}</h3>
                </div>
              </div>
              <button className="btn btn-outline btn-sm" onClick={() => setViewItem(null)} aria-label="Close drawer">
                <X size={15} />
              </button>
            </div>

            <div className="drawer-body">
              <div className="detail-grid" style={{ marginBottom: 0 }}>
                <div className="detail-item"><small>Entry ID</small><strong>#{activeViewItem.id}</strong></div>
                <div className="detail-item"><small>Taxonomy</small><strong>{meta.title}</strong></div>
                <div className="detail-item"><small>Name</small><strong>{activeViewItem.name}</strong></div>
                {mode === 'job_roles' && (
                  <div className="detail-item"><small>Display Label</small><strong>{activeViewItem.label || activeViewItem.name}</strong></div>
                )}
                {mode === 'categories' && (
                  <div className="detail-item"><small>Linked Roles</small><strong>{Number(activeViewItem.role_count || 0)} roles</strong></div>
                )}
                <div className="detail-item">
                  <small>Created On</small>
                  <strong>{activeViewItem.created_at ? new Date(activeViewItem.created_at).toLocaleDateString() : '—'}</strong>
                </div>
                <div className="detail-item">
                  <small>Last Updated</small>
                  <strong>{activeViewItem.updated_at ? new Date(activeViewItem.updated_at).toLocaleDateString() : '—'}</strong>
                </div>
              </div>
            </div>

            <div className="drawer-footer">
              <button className="btn btn-outline btn-sm" onClick={() => openEditModal(activeViewItem)}>
                <Pencil size={13} /> Edit
              </button>
              {String(activeViewItem.status || 'active') === 'active' ? (
                <button className="btn btn-warn btn-sm" onClick={() => askStatusConfirm(activeViewItem, 'suspended')}>
                  <PauseCircle size={13} /> Suspend
                </button>
              ) : (
                <button className="btn btn-success btn-sm" onClick={() => askStatusConfirm(activeViewItem, 'active')}>
                  <CheckCircle2 size={13} /> Activate
                </button>
              )}
              <button className="btn btn-danger btn-sm" onClick={() => askDeleteConfirm(activeViewItem)}>
                <Trash2 size={13} /> Delete
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Add / Edit Taxonomy Modal */}
      {formModal && (
        <div className="modal-backdrop" onClick={() => !submitting && setFormModal(null)}>
          <div className="modal-card" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="badge badge-indigo" style={{ marginBottom: 6 }}>
                  {formModal.mode === 'add' ? `NEW ${meta.singular.toUpperCase()}` : `EDIT ${meta.singular.toUpperCase()}`}
                </span>
                <h3 style={{ margin: 0 }}>
                  {formModal.mode === 'add' ? `Add ${meta.singular}` : `Edit ${formModal.target?.name}`}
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
                <label className="field-label">{meta.singular} Name</label>
                <input
                  className="input"
                  required
                  maxLength={50}
                  placeholder={`Enter ${meta.singular.toLowerCase()} name...`}
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                />
              </div>

              {mode === 'job_roles' && (
                <div className="field-group">
                  <label className="field-label">Display Label (optional)</label>
                  <input
                    className="input"
                    maxLength={50}
                    placeholder="Shown on vacancy cards (defaults to name)"
                    value={formLabel}
                    onChange={(e) => setFormLabel(e.target.value)}
                  />
                </div>
              )}

              <div className="field-group">
                <label className="field-label">Status</label>
                <select
                  className="select"
                  value={formStatus}
                  onChange={(e) => setFormStatus(e.target.value)}
                >
                  <option value="active" style={{ background: 'var(--surface)', color: 'var(--text)' }}>Active</option>
                  <option value="suspended" style={{ background: 'var(--surface)', color: 'var(--text)' }}>Suspended</option>
                  <option value="inactive" style={{ background: 'var(--surface)', color: 'var(--text)' }}>Inactive</option>
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                <button type="button" className="btn btn-outline" onClick={() => setFormModal(null)} disabled={submitting}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {formModal.mode === 'add' ? <Plus size={14} /> : <CheckCircle2 size={14} />}
                  {submitting ? 'Saving...' : formModal.mode === 'add' ? `Create ${meta.singular}` : 'Save Changes'}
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
