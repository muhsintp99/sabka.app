import { ChangeEvent, FormEvent, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Film,
  Globe2,
  Layers,
  MapPin,
  PauseCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { resolveBackendUrl, uploadReelMedia } from '../api';
import { ConfirmActionModal, ConfirmState } from './ConfirmActionModal';
import { Pagination } from './Pagination';

export interface AdminReelPayload {
  title: string;
  description?: string;
  videoUrl?: string;
  image?: string;
  locationName?: string;
  target?: string;
  type?: string;
  status?: string;
  priority?: number;
}

interface ReelsPageProps {
  reels: any[];
  onCreateReel: (payload: AdminReelPayload) => Promise<void>;
  onUpdateReel: (id: number, payload: AdminReelPayload) => Promise<void>;
  onToggleReelStatus: (id: number, nextStatus: 'active' | 'inactive') => Promise<void>;
  onDeleteReel: (id: number) => Promise<void>;
}

const EMPTY_FORM: AdminReelPayload = {
  title: '',
  description: '',
  videoUrl: '',
  image: '',
  locationName: 'Kerala, India',
  target: 'candidate',
  type: 'reel',
  status: 'active',
  priority: 1,
};

function isDirectVideoUrl(raw?: string | null): boolean {
  if (!raw) return false;
  return /\.(mp4|webm|mov|m4v|ogg)(?:\?.*)?$/i.test(String(raw).trim()) || String(raw).startsWith('data:video/');
}

export function ReelsPage({
  reels,
  onCreateReel,
  onUpdateReel,
  onToggleReelStatus,
  onDeleteReel,
}: ReelsPageProps) {
  const [searchQ, setSearchQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  const [formOpen, setFormOpen] = useState<'add' | 'edit' | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const [form, setForm] = useState<AdminReelPayload>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState('');

  const filtered = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return (reels || []).filter((item) => {
      const st = String(item.status || 'active').toLowerCase();
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      return (
        String(item.title || '').toLowerCase().includes(q) ||
        String(item.description || '').toLowerCase().includes(q) ||
        String(item.location_name || '').toLowerCase().includes(q) ||
        String(item.type || '').toLowerCase().includes(q)
      );
    });
  }, [reels, searchQ, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / limit));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * limit, safePage * limit);

  const activeCount = (reels || []).filter((r) => String(r.status || 'active').toLowerCase() === 'active').length;
  const videoCount = (reels || []).filter((r) => Boolean(r.video_id || r.url || r.type === 'reel')).length;
  const inactiveCount = Math.max(0, (reels || []).length - activeCount);

  function openAdd() {
    setForm(EMPTY_FORM);
    setEditId(null);
    setFormError('');
    setFormOpen('add');
  }

  function openEdit(item: any) {
    setForm({
      title: item.title || '',
      description: item.description || '',
      videoUrl: item.url || item.video_id || '',
      image: item.image || '',
      locationName: item.location_name || 'Kerala, India',
      target: item.target || 'candidate',
      type: item.type || 'reel',
      status: String(item.status || 'active').toLowerCase() === 'inactive' ? 'inactive' : 'active',
      priority: Number(item.priority ?? 1),
    });
    setEditId(item.id);
    setFormError('');
    setFormOpen('edit');
  }

  async function handleThumbUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setFormError('Image file must be under 10 MB.');
      return;
    }
    setFormError('');
    setUploadingImage(true);
    try {
      const res = await uploadReelMedia(file);
      setForm((prev) => ({ ...prev, image: res.url }));
    } catch (err: any) {
      setFormError(err?.message || 'Image upload failed.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  }

  async function handleVideoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 35 * 1024 * 1024) {
      setFormError('Video file must be under 35 MB.');
      return;
    }
    setFormError('');
    setUploadingVideo(true);
    try {
      const res = await uploadReelMedia(file);
      setForm((prev) => ({ ...prev, videoUrl: res.url, type: 'reel' }));
    } catch (err: any) {
      setFormError(err?.message || 'Video upload failed.');
    } finally {
      setUploadingVideo(false);
      e.target.value = '';
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    if (!form.title.trim()) {
      setFormError('Reel title is required.');
      return;
    }
    setSubmitting(true);
    try {
      if (formOpen === 'edit' && editId !== null) {
        await onUpdateReel(editId, form);
      } else {
        await onCreateReel(form);
      }
      setFormOpen(null);
    } catch (err: any) {
      setFormError(err?.message || 'Unable to save reel.');
    } finally {
      setSubmitting(false);
    }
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

  const formThumbPreview = resolveBackendUrl(form.image);
  const formVideoPreview = isDirectVideoUrl(form.videoUrl) ? resolveBackendUrl(form.videoUrl) : null;

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {/* Page Header Card (matching Taxonomies & Directory layout) */}
      <section className="page-header-card">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="stepper-icon" style={{ width: 34, height: 34 }}>
              <Film size={16} />
            </span>
            <h1 className="page-header-title">Website Reels &amp; Highlights</h1>
            <span className="badge badge-indigo">{(reels || []).length} total</span>
          </div>
          <p className="page-header-sub">
            Publish Instagram Reels, YouTube Shorts, MP4 videos, or image spotlights directly to the website home page slider.
          </p>
        </div>

        <div className="toolbar-group">
          <a
            href="http://localhost:4043/"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-outline"
          >
            <ExternalLink size={14} /> View on Website
          </a>
          <button type="button" className="btn btn-primary" onClick={openAdd}>
            <Plus size={15} /> Add New Reel
          </button>
        </div>
      </section>

      {/* Summary KPI Cards */}
      <section className="inspect-kpi-grid">
        <div className="inspect-kpi-card">
          <div className="stepper-icon">
            <Layers size={17} />
          </div>
          <div className="inspect-kpi-body">
            <div className="inspect-kpi-label">Total Reels &amp; Sliders</div>
            <div className="inspect-kpi-val">{(reels || []).length}</div>
            <div className="inspect-kpi-sub">Stored in advertisements feed</div>
          </div>
        </div>

        <div className="inspect-kpi-card">
          <div className="stepper-icon">
            <Globe2 size={17} />
          </div>
          <div className="inspect-kpi-body">
            <div className="inspect-kpi-label">Live on Website</div>
            <div className="inspect-kpi-val">{activeCount}</div>
            <div className="inspect-kpi-sub">Active items synced to web</div>
          </div>
        </div>

        <div className="inspect-kpi-card">
          <div className="stepper-icon">
            <Video size={17} />
          </div>
          <div className="inspect-kpi-body">
            <div className="inspect-kpi-label">Video &amp; Reel Links</div>
            <div className="inspect-kpi-val">{videoCount}</div>
            <div className="inspect-kpi-sub">Video URLs &amp; reel format</div>
          </div>
        </div>

        <div className="inspect-kpi-card">
          <div className="stepper-icon">
            <PauseCircle size={17} />
          </div>
          <div className="inspect-kpi-body">
            <div className="inspect-kpi-label">Hidden / Inactive</div>
            <div className="inspect-kpi-val">{inactiveCount}</div>
            <div className="inspect-kpi-sub">Paused from public carousel</div>
          </div>
        </div>
      </section>

      {/* Main Directory Card */}
      <section className="card list-table-card">
        <div className="list-toolbar">
          <div className="list-search-box">
            <Search size={15} className="list-search-icon" />
            <input
              className="list-search-input"
              placeholder="Search reel title, caption, or location..."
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
            {(['all', 'active', 'inactive'] as const).map((st) => (
              <button
                key={st}
                type="button"
                className={`btn btn-sm ${statusFilter === st ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => {
                  setStatusFilter(st);
                  setPage(1);
                }}
              >
                {st === 'all' ? 'All Status' : st === 'active' ? 'Active' : 'Inactive'}
              </button>
            ))}
          </div>
        </div>

        <div className="table-wrap directory-table-wrap">
          <table className="directory-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Reel / Title</th>
                <th>Type</th>
                <th>Target</th>
                <th>Location</th>
                <th>Status</th>
                <th className="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: 32, color: 'var(--muted)' }}>
                    No reels found matching your filter. Click <strong>Add New Reel</strong> to publish one.
                  </td>
                </tr>
              ) : (
                pageRows.map((item) => {
                  const thumb = resolveBackendUrl(item.image);
                  const isActive = String(item.status || 'active').toLowerCase() === 'active';
                  const rawLink = item.url || item.video_id;
                  const resolvedLink = resolveBackendUrl(rawLink);
                  const hasVideoFile = isDirectVideoUrl(rawLink);
                  return (
                    <tr key={item.id}>
                      <td>#{item.id}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <div
                            style={{
                              width: 40,
                              height: 52,
                              borderRadius: 8,
                              overflow: 'hidden',
                              background: 'var(--surface-alt)',
                              border: '1px solid var(--border)',
                              display: 'grid',
                              placeItems: 'center',
                              flexShrink: 0,
                            }}
                          >
                            {thumb ? (
                              <img
                                src={thumb}
                                alt={item.title}
                                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                                }}
                              />
                            ) : hasVideoFile && resolvedLink ? (
                              <video
                                src={resolvedLink}
                                muted
                                playsInline
                                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                              />
                            ) : (
                              <Film size={16} color="var(--muted)" />
                            )}
                          </div>
                          <div className="row-entity-meta">
                            <strong style={{ display: 'block', fontSize: 13.5 }}>{item.title}</strong>
                            {item.description && (
                              <div
                                className="row-entity-sub"
                                style={{ maxWidth: 290, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                              >
                                {item.description}
                              </div>
                            )}
                            {resolvedLink && (
                              <a
                                href={resolvedLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{ fontSize: 11.5, color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 3 }}
                              >
                                {hasVideoFile ? 'Uploaded Video' : 'Video / Reel Link'} <ExternalLink size={11} />
                              </a>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="badge badge-neutral">{item.type || 'reel'}</span>
                      </td>
                      <td style={{ textTransform: 'capitalize' }}>{item.target || 'candidate'}</td>
                      <td>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5 }}>
                          <MapPin size={12} color="var(--muted)" /> {item.location_name || 'India'}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${isActive ? 'badge-active' : 'badge-danger'}`}>
                          <span className="status-dot-sm" />
                          {isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="actions-col">
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            title="Edit Reel"
                            onClick={() => openEdit(item)}
                          >
                            <Pencil size={13} /> Edit
                          </button>
                          <button
                            type="button"
                            className={`btn btn-sm ${isActive ? 'btn-warn' : 'btn-success'}`}
                            title={isActive ? 'Set Inactive' : 'Set Active'}
                            onClick={() =>
                              setConfirmState({
                                badge: isActive ? 'Hide Reel' : 'Activate Reel',
                                title: isActive ? `Hide Reel #${item.id}?` : `Activate Reel #${item.id}?`,
                                description: isActive
                                  ? `"${item.title}" will be hidden from the website Reels slider.`
                                  : `"${item.title}" will appear live in the website Reels slider.`,
                                confirmLabel: isActive ? 'Hide Reel' : 'Activate',
                                tone: isActive ? 'warn' : 'success',
                                onConfirm: () => onToggleReelStatus(item.id, isActive ? 'inactive' : 'active'),
                              })
                            }
                          >
                            {isActive ? <PauseCircle size={13} /> : <CheckCircle2 size={13} />}
                            {isActive ? 'Hide' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            title="Delete Reel"
                            onClick={() =>
                              setConfirmState({
                                badge: 'Permanent Delete',
                                title: `Delete Reel #${item.id}?`,
                                description: `Permanently delete "${item.title}"? This action cannot be undone.`,
                                confirmLabel: 'Delete Reel',
                                tone: 'danger',
                                onConfirm: () => onDeleteReel(item.id),
                              })
                            }
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={safePage}
          total={filtered.length}
          limit={limit}
          onPageChange={setPage}
          onLimitChange={(next) => {
            setLimit(next);
            setPage(1);
          }}
        />
      </section>

      {/* Add / Edit Reel Modal */}
      {formOpen && (
        <div className="modal-backdrop" onClick={() => setFormOpen(null)}>
          <form className="modal-card" style={{ maxWidth: 560 }} onSubmit={handleSubmit} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="badge badge-indigo" style={{ marginBottom: 6 }}>
                  {formOpen === 'edit' ? `Update Reel #${editId}` : 'New Website Reel'}
                </span>
                <h3 style={{ margin: 0 }}>{formOpen === 'edit' ? `Edit Reel #${editId}` : 'Add Website Reel'}</h3>
              </div>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setFormOpen(null)} aria-label="Close modal">
                <X size={15} />
              </button>
            </div>

            <div style={{ display: 'grid', gap: 13 }}>
              {formError && <div className="alert-banner alert-error">{formError}</div>}

              <div className="field-group">
                <label className="field-label" htmlFor="reel-title">Reel Title *</label>
                <input
                  id="reel-title"
                  className="input"
                  placeholder="e.g. Mega Hiring Drive — Kochi"
                  value={form.title}
                  maxLength={100}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="reel-desc">Short Description / Caption</label>
                <textarea
                  id="reel-desc"
                  className="textarea"
                  rows={2}
                  placeholder="Summary shown on the reel card and modal..."
                  value={form.description || ''}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="reel-url">Video File Upload or Reel / YouTube URL</label>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <input
                    id="reel-url"
                    className="input"
                    style={{ flex: 1 }}
                    placeholder="Upload MP4/WebM video or paste Instagram/YouTube link"
                    value={form.videoUrl || ''}
                    onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
                  />
                  <label className="btn btn-outline btn-sm" style={{ cursor: uploadingVideo ? 'wait' : 'pointer', flexShrink: 0 }}>
                    <Upload size={13} /> {uploadingVideo ? 'Uploading...' : 'Upload Video'}
                    <input type="file" accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v" hidden disabled={uploadingVideo} onChange={handleVideoUpload} />
                  </label>
                </div>
                {formVideoPreview && (
                  <div style={{ marginTop: 6 }}>
                    <video
                      src={formVideoPreview}
                      controls
                      muted
                      playsInline
                      style={{ width: '100%', maxHeight: 160, borderRadius: 8, border: '1px solid var(--border)', background: '#000' }}
                    />
                  </div>
                )}
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="reel-img">Cover Image Upload or Image URL</label>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <input
                    id="reel-img"
                    className="input"
                    style={{ flex: 1 }}
                    placeholder="Upload JPG/PNG/WebP cover or paste image URL"
                    value={form.image || ''}
                    onChange={(e) => setForm({ ...form, image: e.target.value })}
                  />
                  <label className="btn btn-outline btn-sm" style={{ cursor: uploadingImage ? 'wait' : 'pointer', flexShrink: 0 }}>
                    <Upload size={13} /> {uploadingImage ? 'Uploading...' : 'Upload Image'}
                    <input type="file" accept="image/*" hidden disabled={uploadingImage} onChange={handleThumbUpload} />
                  </label>
                </div>
                {formThumbPreview && (
                  <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 10 }}>
                    <img
                      src={formThumbPreview}
                      alt="Preview"
                      style={{ width: 46, height: 64, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--border)' }}
                    />
                    <span style={{ fontSize: 12, color: 'var(--muted)' }}>Cover image uploaded &amp; ready</span>
                  </div>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div className="field-group">
                  <label className="field-label" htmlFor="reel-loc">Location</label>
                  <input
                    id="reel-loc"
                    className="input"
                    placeholder="Kerala, India"
                    value={form.locationName || ''}
                    onChange={(e) => setForm({ ...form, locationName: e.target.value })}
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="reel-target">Target Audience</label>
                  <select
                    id="reel-target"
                    className="select"
                    value={form.target || 'candidate'}
                    onChange={(e) => setForm({ ...form, target: e.target.value })}
                  >
                    <option value="candidate">Job Seekers</option>
                    <option value="employer">Employers</option>
                    <option value="all">Everyone</option>
                  </select>
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="reel-type">Format Type</label>
                  <select
                    id="reel-type"
                    className="select"
                    value={form.type || 'reel'}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                  >
                    <option value="reel">Reel</option>
                    <option value="slider">Slider</option>
                  </select>
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="reel-status">Visibility Status</label>
                  <select
                    id="reel-status"
                    className="select"
                    value={form.status || 'active'}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                  >
                    <option value="active">Active (Show on Website)</option>
                    <option value="inactive">Inactive (Hidden)</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
                <button type="button" className="btn btn-outline" onClick={() => setFormOpen(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Saving...' : formOpen === 'edit' ? 'Save Changes' : 'Publish Reel'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      <ConfirmActionModal
        state={confirmState}
        busy={confirmBusy}
        error={confirmError}
        onClose={() => {
          setConfirmState(null);
          setConfirmError('');
        }}
        onRun={runConfirmedAction}
      />
    </div>
  );
}
