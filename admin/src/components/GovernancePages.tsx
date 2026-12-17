import { useState } from 'react';
import { Activity } from 'lucide-react';
import { Pagination } from './Pagination';

export function AuditsPage({ audits }: { audits: any[] }) {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const totalPages = Math.max(1, Math.ceil(audits.length / limit));
  const safePage = Math.min(page, totalPages);
  const pagedAudits = audits.slice((safePage - 1) * limit, safePage * limit);

  const renderChanges = (raw: any) => {
    try {
      const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (obj && typeof obj === 'object') {
        return (
          <div className="json-chips">
            {Object.entries(obj).slice(0, 5).map(([k, v]) => (
              <span key={k} className="json-chip">
                <strong>{k}:</strong> {String(v)}
              </span>
            ))}
          </div>
        );
      }
    } catch {
      // Fallback to raw display
    }
    return <code style={{ fontSize: 11.5 }}>{String(raw)}</code>;
  };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <section className="page-header-card">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="stepper-icon" style={{ width: 34, height: 34 }}><Activity size={16} /></span>
            <h1 className="page-header-title">Audit Trail</h1>
            <span className="badge badge-indigo">Latest {audits.length} events</span>
          </div>
          <p className="page-header-sub">Immutable record of verification, moderation, and configuration changes.</p>
        </div>
      </section>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead><tr><th>ID</th><th>Actor</th><th>Action</th><th>Details</th><th>Timestamp</th></tr></thead>
            <tbody>
              {pagedAudits.map((a) => (
                <tr key={a.id}>
                  <td>#{a.id}</td>
                  <td><strong>{a.user_name || `User #${a.user_id}`}</strong></td>
                  <td><span className="badge badge-indigo">{a.action}</span></td>
                  <td style={{ maxWidth: 420 }}>{renderChanges(a.changes)}</td>
                  <td>{a.created_at}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Pagination
          page={safePage}
          limit={limit}
          total={audits.length}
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
