import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, History } from 'lucide-react';
import { executionsApi } from '../../api/executions';
import { useApi } from '../../hooks/useApi';
import Badge from '../common/Badge';
import Button from '../common/Button';
import { SkeletonRows } from '../common/Loading';
import { formatDateTime } from '../../utils/formatters';

export default function ExecutionHistoryPanel({ executionId }) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [entries, setEntries] = useState([]);
  const { data, loading } = useApi(
    () => executionsApi.history(executionId, { page, limit: 10 }),
    [executionId, page],
    { enabled: open }
  );

  useEffect(() => {
    if (!open) {
      setEntries([]);
      setPage(1);
    }
  }, [open]);

  useEffect(() => {
    if (!data) return;
    setEntries((current) => {
      const seen = new Set(current.map((entry) => entry.id));
      const fresh = data.data.filter((entry) => !seen.has(entry.id));
      return [...current, ...fresh];
    });
  }, [data]);

  const meta = data?.meta;

  return (
    <section className="card">
      <button type="button" className="history-toggle" onClick={() => setOpen((current) => !current)}>
        <span className="history-toggle-label">
          <History size={17} />
          Execution history
        </span>
        {open ? <ChevronDown size={17} /> : <ChevronRight size={17} />}
      </button>

      {open ? (
        <div className="history-panel">
          {loading && entries.length === 0 ? <SkeletonRows rows={3} /> : null}
          {!loading && entries.length === 0 ? <p className="text-muted">No history entries yet.</p> : null}
          <ol className="timeline">
            {entries.map((entry) => (
              <li key={entry.id} className="timeline-item">
                <span className="timeline-dot" />
                <div className="timeline-content">
                  <div className="timeline-row">
                    <Badge value={entry.old_status || 'created'} />
                    <span className="timeline-arrow">→</span>
                    <Badge value={entry.new_status} />
                    <span className="timeline-time">{formatDateTime(entry.changed_at)}</span>
                  </div>
                  {entry.note ? <p>{entry.note}</p> : null}
                  <span className="table-subtext">by {entry.changed_by_name || 'system'}</span>
                </div>
              </li>
            ))}
          </ol>
          {meta && entries.length < meta.total ? (
            <Button variant="ghost" size="sm" onClick={() => setPage((current) => current + 1)} loading={loading}>
              Load more
            </Button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
