import { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export interface ConfirmState {
  title: string;
  badge: string;
  description: string;
  confirmLabel: string;
  tone: 'danger' | 'warn' | 'success';
  withReason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  initialReason?: string;
  onConfirm: (reason?: string) => Promise<void>;
}

export function ConfirmActionModal({
  state,
  busy,
  error,
  onClose,
  onRun,
}: {
  state: ConfirmState | null;
  busy: boolean;
  error: string;
  onClose: () => void;
  onRun: (reason?: string) => void;
}) {
  const [reason, setReason] = useState('');

  useEffect(() => {
    setReason(state?.initialReason || '');
  }, [state]);

  if (!state) return null;
  const badgeCls =
    state.tone === 'danger' ? 'badge-danger' : state.tone === 'warn' ? 'badge-pending' : 'badge-active';
  const btnCls =
    state.tone === 'danger' ? 'btn-danger' : state.tone === 'warn' ? 'btn-warn' : 'btn-success';

  return (
    <div className="modal-backdrop" style={{ zIndex: 75 }} onClick={() => !busy && onClose()}>
      <div className="modal-card" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className={`badge ${badgeCls}`} style={{ marginBottom: 6 }}>
              {state.badge}
            </span>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <AlertTriangle
                size={18}
                color={
                  state.tone === 'danger' ? 'var(--danger)' : state.tone === 'warn' ? 'var(--warn)' : 'var(--success)'
                }
              />
              {state.title}
            </h3>
          </div>
          <button className="btn btn-outline btn-sm" type="button" onClick={onClose} disabled={busy} aria-label="Close">
            <X size={15} />
          </button>
        </div>

        <p style={{ margin: '0 0 14px', fontSize: 13.5, lineHeight: 1.55, color: 'var(--muted)' }}>
          {state.description}
        </p>

        {state.withReason && (
          <div className="field-group" style={{ marginBottom: 14 }}>
            <label className="field-label">{state.reasonLabel || 'Reason (optional — logged to audit trail)'}</label>
            <textarea
              className="textarea"
              rows={2}
              placeholder={state.reasonPlaceholder || 'Enter moderation note or reason...'}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        )}

        {error && (
          <div className="alert-banner alert-error" style={{ marginBottom: 14 }}>
            <span>{error}</span>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className={`btn ${btnCls}`}
            onClick={() => onRun(state.withReason ? reason.trim() || undefined : undefined)}
            disabled={busy}
          >
            {busy ? 'Processing...' : state.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
