import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  page: number;
  limit: number;
  total: number;
  pageSizeOptions?: number[];
  onPageChange: (nextPage: number) => void;
  onLimitChange?: (nextLimit: number) => void;
}

export function Pagination({
  page,
  limit,
  total,
  pageSizeOptions = [15, 50, 100],
  onPageChange,
  onLimitChange,
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, limit)));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = total === 0 ? 0 : (safePage - 1) * limit + 1;
  const end = Math.min(total, safePage * limit);

  return (
    <div className="pagination-bar">
      <div className="toolbar-group" style={{ gap: 12 }}>
        <span>
          Showing <strong>{start.toLocaleString()}</strong>–<strong>{end.toLocaleString()}</strong> of{' '}
          <strong>{total.toLocaleString()}</strong> records
        </span>

        {onLimitChange && (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 12 }}>Per page:</span>
            <div className="pill-tabs" style={{ padding: 2 }}>
              {pageSizeOptions.map((size) => (
                <button
                  key={size}
                  type="button"
                  className={`pill-tab ${limit === size ? 'active' : ''}`}
                  style={{ padding: '4px 9px', fontSize: 12 }}
                  onClick={() => {
                    if (limit !== size) onLimitChange(size);
                  }}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="toolbar-group">
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
        >
          <ChevronLeft size={14} /> Previous
        </button>
        <span style={{ fontWeight: 600 }}>
          Page {safePage} / {totalPages.toLocaleString()}
        </span>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
        >
          Next <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}
