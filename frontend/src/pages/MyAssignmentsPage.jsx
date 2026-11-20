import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ClipboardList, Clock3, Inbox } from 'lucide-react';
import { executionsApi } from '../api/executions';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../contexts/AuthContext';
import PageHeader from '../components/layout/PageHeader';
import Badge from '../components/common/Badge';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import StatCard from '../components/common/StatCard';
import SearchInput from '../components/common/SearchInput';
import { SkeletonRows } from '../components/common/Loading';
import { formatDateTime } from '../utils/formatters';

const TABS = [
  { key: 'pending', label: 'Pending' },
  { key: 'completed', label: 'Completed' },
  { key: 'all', label: 'All' },
];

export default function MyAssignmentsPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('pending');
  const [q, setQ] = useState('');

  const { data, loading, error, refresh } = useApi(
    () =>
      executionsApi.list({
        assignedTo: 'me',
        limit: 100,
        sortBy: 'created_at',
        order: 'desc',
      }),
    []
  );

  const rows = useMemo(() => data?.data || [], [data]);

  const pending = useMemo(() => rows.filter((row) => row.status === 'pending'), [rows]);
  const completed = useMemo(() => rows.filter((row) => row.status !== 'pending'), [rows]);
  const failed = useMemo(() => rows.filter((row) => row.status === 'fail'), [rows]);

  const visible = useMemo(() => {
    const base = tab === 'pending' ? pending : tab === 'completed' ? completed : rows;
    const needle = q.trim().toLowerCase();
    if (!needle) return base;
    return base.filter(
      (row) =>
        row.test_case_title?.toLowerCase().includes(needle) ||
        row.suite_name?.toLowerCase().includes(needle)
    );
  }, [tab, pending, completed, rows, q]);

  return (
    <div className="page">
      <PageHeader
        title="My assignments"
        subtitle={`Work assigned to ${user?.name}. Pending items are shown first.`}
        actions={
          <Link className="btn btn-secondary" to="/executions">
            All executions
          </Link>
        }
      />

      <div className="stat-grid">
        <StatCard label="Pending" value={pending.length} hint="Waiting for a result" icon={Clock3} tone="warning" />
        <StatCard label="Completed" value={completed.length} hint="Results recorded" icon={CheckCircle2} tone="pass" />
        <StatCard label="Failed" value={failed.length} hint="Consider raising defects" icon={ClipboardList} tone="fail" />
      </div>

      <div className="toolbar toolbar-wrap">
        <div className="segmented" role="tablist" aria-label="Assignment filter">
          {TABS.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={tab === item.key}
              className={`segmented-item ${tab === item.key ? 'active' : ''}`}
              onClick={() => setTab(item.key)}
            >
              {item.label}
              <span className="segmented-count">
                {item.key === 'pending' ? pending.length : item.key === 'completed' ? completed.length : rows.length}
              </span>
            </button>
          ))}
        </div>
        <SearchInput value={q} onChange={setQ} placeholder="Search assignments…" />
      </div>

      {loading ? <SkeletonRows rows={6} /> : null}
      {error ? <ErrorState error={error} onRetry={refresh} /> : null}

      {!loading && !error && visible.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={tab === 'pending' ? 'Nothing pending' : 'Nothing here yet'}
          description={
            tab === 'pending'
              ? 'You are all caught up. New assignments will appear here.'
              : 'Assignments appear once a lead assigns work to you or you start a suite run.'
          }
        />
      ) : null}

      {visible.length > 0 ? (
        <div className="assignment-list">
          {visible.map((execution) => (
            <article
              key={execution.id}
              className={`card assignment-card ${execution.status === 'pending' ? 'assignment-pending' : ''}`}
            >
              <div className="assignment-main">
                <div className="assignment-heading">
                  <Link className="table-link" to={`/executions/${execution.id}`}>
                    {execution.test_case_title}
                  </Link>
                  <Badge value={execution.status} dot />
                </div>
                <div className="assignment-meta">
                  <span>#{execution.id}</span>
                  <span>{execution.suite_name || 'Ad hoc'}</span>
                  <Badge value={execution.test_case_priority} />
                  <span>{execution.test_case_type}</span>
                  <span>Assigned {formatDateTime(execution.created_at)}</span>
                </div>
              </div>
              <div className="assignment-actions">
                {execution.status === 'fail' ? (
                  <span className="assignment-warning">Failed — raise a defect from the execution page.</span>
                ) : null}
                <Link
                  className={`btn ${execution.status === 'pending' ? 'btn-primary' : 'btn-secondary'} btn-sm`}
                  to={`/executions/${execution.id}`}
                >
                  {execution.status === 'pending' ? 'Execute' : 'View result'}
                </Link>
              </div>
            </article>
          ))}
        </div>
      ) : null}
    </div>
  );
}
