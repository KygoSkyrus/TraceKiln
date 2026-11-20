import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function Pagination({ meta, onPage, label = 'items' }) {
  if (!meta) return null;
  const { page = 1, limit = 20, total = 0, totalPages = 1 } = meta;
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  return (
    <div className="pagination">
      <span className="pagination-summary">
        {from}–{to} of {total} {label}
      </span>
      <div className="pagination-controls">
        <button
          type="button"
          className="icon-button"
          onClick={() => onPage(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft size={16} />
        </button>
        <span className="pagination-page">
          Page {page} of {Math.max(totalPages, 1)}
        </span>
        <button
          type="button"
          className="icon-button"
          onClick={() => onPage(page + 1)}
          disabled={page >= totalPages}
          aria-label="Next page"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
