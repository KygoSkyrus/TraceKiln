import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Clock3, PlayCircle } from 'lucide-react';
import { executionsApi } from '../api/executions';
import { useApi } from '../hooks/useApi';
import { usePermissions } from '../hooks/usePermissions';
import PageHeader from '../components/layout/PageHeader';
import StatCard from '../components/common/StatCard';
import ProgressBar from '../components/common/ProgressBar';
import Pagination from '../components/common/Pagination';
import ErrorState from '../components/common/ErrorState';
import { PageLoader } from '../components/common/Loading';
import ExecutionTable from '../components/execution/ExecutionTable';
import { useState } from 'react';

export default function RunDetailPage() {
  const { runId } = useParams();
  const permissions = usePermissions();
  const [page, setPage] = useState(1);

  const { data, loading, error, refresh } = useApi(
    () =>
      executionsApi
        .list({ runId, page, limit: 50, sortBy: 'created_at', order: 'asc' })
        .then(async (list) => ({
          list,
          progress: await executionsApi.progress({ runId }),
        })),
    [runId, page]
  );

  const rows = useMemo(() => data?.list?.data || [], [data]);
  const progress = data?.progress;
  const meta = data?.list?.meta;
  const suiteName = rows[0]?.suite_name;
  const projectId = rows[0]?.project_id;

  const completion = progress?.completion || 0;
  const pending = progress?.pending || 0;
  const nextPending = useMemo(
    () => rows.filter((row) => row.status === 'pending').slice(0, 3),
    [rows]
  );

  if (loading && !data) return <PageLoader label="Loading run…" />;
  if (error) return <ErrorState error={error} onRetry={refresh} />;

  return (
    <div className="page">
      <PageHeader
        title={suiteName ? `${suiteName} run` : 'Suite run'}
        subtitle={`Run ${runId.slice(0, 8)} · ${progress?.total || 0} executions`}
        backTo="/executions"
        backLabel="All executions"
        actions={
          projectId ? (
            <Link className="btn btn-secondary" to={`/projects/${projectId}`}>
              Open project
            </Link>
          ) : null
        }
      />

      <div className="stat-grid">
        <StatCard
          label="Completion"
          value={`${completion}%`}
          hint={`${progress?.completed || 0} of ${progress?.total || 0} executed`}
          icon={CheckCircle2}
          tone="accent"
        />
        <StatCard
          label="Pending"
          value={pending}
          hint={pending === 0 ? 'Everything in this run is executed' : 'Executions still waiting'}
          icon={Clock3}
          tone={pending > 0 ? 'warning' : 'default'}
        />
        <StatCard label="Passed" value={progress?.passed || 0} hint="Successful executions" tone="pass" />
        <StatCard label="Failed" value={progress?.failed || 0} hint="Failures needing attention" tone="fail" />
      </div>

      <section className="card run-progress-card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Run progress</h2>
            <p className="card-subtitle">
              Blocked {progress?.blocked || 0} · Skipped {progress?.skipped || 0} · Pending {pending}
            </p>
          </div>
        </div>
        <ProgressBar value={completion} label="Executed" tone="accent" />
        {nextPending.length > 0 && permissions.canExecute ? (
          <div className="next-up">
            <span className="eyebrow">Next up</span>
            <div className="next-up-links">
              {nextPending.map((execution) => (
                <Link
                  key={execution.id}
                  className="next-up-link"
                  to={`/executions/${execution.id}`}
                >
                  <PlayCircle size={15} /> {execution.test_case_title}
                </Link>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Executions in this run</h2>
            <p className="card-subtitle">Every case shares this run id so progress is easy to follow.</p>
          </div>
        </div>
        <ExecutionTable
          rows={rows}
          emptyTitle="No executions in this run"
          emptyDescription="The run may have been removed."
        />
      </section>

      {meta && !loading ? <Pagination meta={meta} onPage={setPage} label="executions" /> : null}
    </div>
  );
}
